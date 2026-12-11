// The host side of the SDK (sw-architecture.md 4.3, MG-19), shared by the app and the game preview: it
// answers the greeting of the SDK in a game's frame with a MessagePort, checks every request (the frame
// is untrusted), keeps the attempt the game is playing, retries what failed for the network and hands
// what is left to a `MinigameBackend`. The app's backend talks to the server, the preview's keeps a
// session in memory. Nothing here touches the DOM, so it runs in Node.js tests too.
import { runtime } from "./runtime.ts";
import { z } from "zod";
import { MINIGAME_LIMITS } from "../minigame.ts";
import {
  MINIGAME_CHANNEL,
  MINIGAME_CLOSING_MAX_MS,
  MINIGAME_CLOSING_WINDOW_MS,
  MINIGAME_METHODS,
  MINIGAME_PROTOCOL,
  MINIGAME_RETRY_DELAYS_MS,
  MinigameError,
} from "./protocol.ts";
import type { MinigameMethod, MinigameResponseMessage } from "./protocol.ts";
import { jsonBytes } from "./rules.ts";
import type {
  ZappalooAttempt,
  ZappalooFinishResult,
  ZappalooLeaderboard,
  ZappalooResult,
  ZappalooSession,
} from "./types.ts";

/** What the host needs from the platform behind it. A failure for the network throws `MinigameError("offline")`. */
export interface MinigameBackend {
  init(): Promise<ZappalooSession>;
  start(request: { variant?: string; resume: boolean }): Promise<ZappalooAttempt>;
  /** The attempt is the one the last `start()` gave; the host knows it, the game does not name it. */
  finish(request: { attemptId: string } & ZappalooResult): Promise<ZappalooFinishResult>;
  saveProgress(data: unknown): Promise<{ saved: boolean }>;
  getLeaderboard(request: {
    variant?: string;
    limit?: number;
  }): Promise<ZappalooLeaderboard | null>;
}

/** The part of the frame's window the host talks to. */
export interface HostFrameWindow {
  postMessage(message: unknown, targetOrigin: string, transfer: unknown[]): void;
}

/** The part of a MessagePort the host uses. */
export interface HostPort {
  postMessage(message: unknown): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  close(): void;
}

/** A `message` event of the app's window. */
export interface HostMessageEvent {
  source: unknown;
  data: unknown;
}

/** One line of the host's log: a request with its answer, an event sent to the game, or a notification from it. */
export type HostLogEntry =
  | {
      kind: "call";
      method: MinigameMethod;
      params: unknown;
      ok: boolean;
      /** The result, or the error with its code. */
      answer: unknown;
      durationMs: number;
      /** The retries the call needed because of the network. */
      retries: number;
    }
  | { kind: "event"; event: "pause" | "resume" | "closing" }
  | { kind: "notify"; notify: "exit" };

export interface MinigameHostOptions {
  backend: MinigameBackend;
  /** The frame's window right now; only messages from it are accepted. */
  frameWindow: () => HostFrameWindow | null;
  /** Listens to the `message` events of the app's window; returns the function that stops listening. */
  listen: (handler: (event: HostMessageEvent) => void) => () => void;
  /** Makes a pair of connected ports; the default is the global `MessageChannel`. */
  createChannel?: () => { port1: HostPort; port2: unknown };
  /** The game asked to close (`exit()`). */
  onExit?: () => void;
  /** The SDK in the frame greeted the host for the first time: the game has loaded. */
  onConnect?: () => void;
  onLog?: (entry: HostLogEntry) => void;
  /** Pauses before the retries of a request that failed for the network (default 1 s, 3 s, 5 s). */
  retryDelaysMs?: readonly number[];
  sleep?: (milliseconds: number) => Promise<void>;
  now?: () => number;
}

export interface MinigameHost {
  /** Tells the game the app is hidden (`pause`) or visible again (`resume`). */
  emit(event: "pause" | "resume"): void;
  /** Sends `closing` and waits for the game's last calls to be answered (2 s window, 5 s at most); then it is safe to remove the frame. */
  closing(): Promise<void>;
  /** Stops listening and closes the ports. */
  dispose(): void;
}

const variantSchema = z.string().max(40);
const requestSchemas = {
  init: z.object({}).optional(),
  start: z.object({ variant: variantSchema.optional(), resume: z.boolean().optional() }),
  finish: z.object({
    completed: z.boolean(),
    score: z.number().optional(),
    data: z.unknown().optional(),
  }),
  saveProgress: z.object({ data: z.unknown() }),
  getLeaderboard: z.object({
    variant: variantSchema.optional(),
    limit: z.number().int().min(1).max(50).optional(),
  }),
} satisfies Record<MinigameMethod, z.ZodType>;

const envelopeSchema = z.object({
  protocol: z.literal(MINIGAME_PROTOCOL),
  id: z.number().int().nonnegative(),
  method: z.enum(MINIGAME_METHODS),
  params: z.unknown().optional(),
});

const defaultSleep = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => runtime.setTimeout(resolve, milliseconds));

/** Starts the host for one game frame. Attach it before the frame loads, so that no greeting is missed. */
export function createMinigameHost(options: MinigameHostOptions): MinigameHost {
  const { backend } = options;
  const retryDelays = options.retryDelaysMs ?? MINIGAME_RETRY_DELAYS_MS;
  const sleep = options.sleep ?? defaultSleep;
  const now = options.now ?? (() => Date.now());
  // Every greeting gets a port of its own, and none is closed before the end: a request is answered on the
  // port it came on, so a game whose repeated greetings crossed the welcomes (a busy phone) loses no request.
  const ports: HostPort[] = [];
  /** The port the game spoke on last, or the newest one: where the events go. */
  let port: HostPort | undefined;
  let attemptId: string | undefined;
  let busy = 0;

  const log = (entry: HostLogEntry): void => options.onLog?.(entry);

  /** Runs a backend call; a failure for the network is retried after each of the delays, then it is `offline`. */
  const withRetries = async <Result>(
    call: () => Promise<Result>,
  ): Promise<{ result: Result; retries: number }> => {
    for (let retries = 0; ; retries++) {
      try {
        return { result: await call(), retries };
      } catch (error) {
        const delay = retryDelays[retries];
        if (!(error instanceof MinigameError) || error.code !== "offline" || delay === undefined) {
          throw error;
        }
        await sleep(delay);
      }
    }
  };

  const perform = async (method: MinigameMethod, params: unknown): Promise<unknown> => {
    switch (method) {
      case "init":
        return backend.init();
      case "start": {
        const { variant, resume } = params as z.infer<typeof requestSchemas.start>;
        // A new start ends the attempt before it on the server; until it is answered, there is none to finish.
        attemptId = undefined;
        const started = await backend.start({
          ...(variant === undefined ? {} : { variant }),
          resume: resume === true,
        });
        attemptId = started.attemptId;
        return started;
      }
      case "finish": {
        const result = params as z.infer<typeof requestSchemas.finish>;
        if (attemptId === undefined) {
          throw new MinigameError("not_started", "finish() needs an attempt: call start() first");
        }
        const open = attemptId;
        try {
          const finished = await backend.finish({
            attemptId: open,
            completed: result.completed,
            ...(result.score === undefined ? {} : { score: result.score }),
            ...(result.data === undefined ? {} : { data: result.data }),
          });
          attemptId = undefined;
          return finished;
        } catch (error) {
          // An implausible result closes the attempt without a result (4.4); after `offline` it stays open, so
          // the game may call finish again with the same result: it is idempotent per attempt.
          if (error instanceof MinigameError && error.code === "implausible") attemptId = undefined;
          throw error;
        }
      }
      case "saveProgress": {
        const { data } = params as z.infer<typeof requestSchemas.saveProgress>;
        const bytes = jsonBytes(data);
        if (bytes === null || bytes > MINIGAME_LIMITS.progressBytes) {
          throw new MinigameError(
            "invalid",
            `The progress is not JSON or is larger than ${String(MINIGAME_LIMITS.progressBytes)} bytes`,
          );
        }
        return backend.saveProgress(data);
      }
      case "getLeaderboard": {
        const { variant, limit } = params as z.infer<typeof requestSchemas.getLeaderboard>;
        return backend.getLeaderboard({
          ...(variant === undefined ? {} : { variant }),
          ...(limit === undefined ? {} : { limit }),
        });
      }
    }
  };

  const handleRequest = async (from: HostPort, data: unknown): Promise<void> => {
    const answer = (message: MinigameResponseMessage): void => {
      from.postMessage(message);
    };
    const envelope = envelopeSchema.safeParse(data);
    if (!envelope.success) {
      const id = z.object({ id: z.number().int().nonnegative() }).safeParse(data);
      if (id.success) {
        answer({
          protocol: MINIGAME_PROTOCOL,
          id: id.data.id,
          ok: false,
          error: { code: "invalid", message: "Not a request of protocol 1" },
        });
      }
      return;
    }
    const { id, method } = envelope.data;
    const started = now();
    busy++;
    let retries = 0;
    try {
      const parsed = requestSchemas[method].safeParse(envelope.data.params);
      if (!parsed.success) {
        throw new MinigameError("invalid", `The arguments of ${method}() are not valid`);
      }
      const done = await withRetries(() => perform(method, parsed.data));
      retries = done.retries;
      answer({ protocol: MINIGAME_PROTOCOL, id, ok: true, result: done.result });
      log({
        kind: "call",
        method,
        params: envelope.data.params ?? null,
        ok: true,
        answer: done.result,
        durationMs: now() - started,
        retries,
      });
    } catch (error) {
      const failure =
        error instanceof MinigameError
          ? error
          : new MinigameError("internal", "The platform failed");
      if (!(error instanceof MinigameError)) runtime.console.error("Minigame host", error);
      answer({
        protocol: MINIGAME_PROTOCOL,
        id,
        ok: false,
        error: { code: failure.code, message: failure.message },
      });
      log({
        kind: "call",
        method,
        params: envelope.data.params ?? null,
        ok: false,
        answer: { code: failure.code, message: failure.message },
        durationMs: now() - started,
        retries: failure.code === "offline" ? retryDelays.length : retries,
      });
    } finally {
      busy--;
    }
  };

  const onPortMessage = (from: HostPort, event: { data: unknown }): void => {
    port = from;
    const data = event.data;
    if (
      typeof data === "object" &&
      data !== null &&
      "notify" in data &&
      data.notify === "exit" &&
      "protocol" in data &&
      data.protocol === MINIGAME_PROTOCOL
    ) {
      log({ kind: "notify", notify: "exit" });
      options.onExit?.();
      return;
    }
    void handleRequest(from, data);
  };

  const stopListening = options.listen((event) => {
    const frame = options.frameWindow();
    if (frame === null || event.source !== frame) return;
    const data = event.data;
    if (
      typeof data !== "object" ||
      data === null ||
      !("channel" in data) ||
      data.channel !== MINIGAME_CHANNEL ||
      !("type" in data) ||
      data.type !== "hello" ||
      !("protocol" in data) ||
      data.protocol !== MINIGAME_PROTOCOL
    ) {
      return;
    }
    const channel =
      options.createChannel?.() ??
      (new runtime.MessageChannel() as { port1: HostPort; port2: unknown });
    const next = channel.port1;
    next.onmessage = (event) => {
      onPortMessage(next, event);
    };
    if (ports.length === 0) options.onConnect?.();
    ports.push(next);
    port = next;
    // The frame has no origin the host could name: "*" is safe because the message goes to the frame's own window.
    frame.postMessage(
      { channel: MINIGAME_CHANNEL, protocol: MINIGAME_PROTOCOL, type: "welcome" },
      "*",
      [channel.port2],
    );
  });

  const send = (event: "pause" | "resume" | "closing"): void => {
    log({ kind: "event", event });
    port?.postMessage({ protocol: MINIGAME_PROTOCOL, event });
  };

  return {
    emit: send,
    closing: async () => {
      // A game that has not greeted yet (still loading) has no last calls to wait for: closing is at once (MG-24).
      if (port === undefined) return;
      const startedAt = now();
      send("closing");
      // The game's last calls (a final saveProgress) come after the event: wait out the window, then for
      // the calls still being answered, but never longer than the maximum.
      for (;;) {
        const waited = now() - startedAt;
        if (waited >= MINIGAME_CLOSING_MAX_MS) return;
        if (waited >= MINIGAME_CLOSING_WINDOW_MS && busy === 0) return;
        await sleep(Math.min(50, MINIGAME_CLOSING_MAX_MS - waited));
      }
    },
    dispose: () => {
      stopListening();
      for (const open of ports.splice(0)) open.close();
      port = undefined;
    },
  };
}
