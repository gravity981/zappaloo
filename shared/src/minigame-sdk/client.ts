// The SDK as it runs in the game's frame (sw-architecture.md 4.3, MG-19): it greets its parent window,
// receives a MessagePort from the host and turns every method into a request over that port. It does
// not use the DOM, so it is built without Phaser, without Zod and without anything else (entry.ts is
// the only file that touches `window`), and a test can run it against the real host in Node.js.
import { runtime } from "./runtime.ts";
import {
  MINIGAME_CHANNEL,
  MINIGAME_HOST_TIMEOUT_MS,
  MINIGAME_PROTOCOL,
  MinigameError,
} from "./protocol.ts";
import type { MinigameMethod } from "./protocol.ts";
import type { ZappalooEvent, ZappalooSdk } from "./types.ts";

/** The part of a MessagePort the SDK uses. */
export interface SdkPort {
  postMessage(message: unknown): void;
  onmessage: ((event: { data: unknown }) => void) | null;
}

/** A `message` event of the frame's window, as far as the SDK looks at it. */
export interface SdkMessageEvent {
  source: unknown;
  data: unknown;
  ports: readonly SdkPort[];
}

/** What the SDK needs of its surroundings: the frame's window, injected so that a test can stand in. */
export interface SdkEnvironment {
  /** `window.parent`: where the greeting goes, and the only source a welcome is accepted from. */
  parent: { postMessage(message: unknown, targetOrigin: string): void };
  /** Listens to the `message` events of the frame's own window. */
  listen(handler: (event: SdkMessageEvent) => void): void;
}

const HELLO_REPEAT_MS = 500;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** Makes the SDK of this frame and greets the host. `entry.ts` calls it once and sets `window.zappaloo`. */
export function createZappalooSdk(environment: SdkEnvironment): ZappalooSdk {
  let port: SdkPort | undefined;
  let nextId = 1;
  const pending = new Map<
    number,
    { resolve: (value: never) => void; reject: (error: unknown) => void }
  >();
  const listeners: Record<ZappalooEvent, (() => void)[]> = { pause: [], resume: [], closing: [] };
  const waiting: (() => void)[] = [];

  const hello = (): void => {
    // The frame has no origin the host could name, so the greeting goes to "*": it holds nothing secret.
    environment.parent.postMessage(
      { channel: MINIGAME_CHANNEL, protocol: MINIGAME_PROTOCOL, type: "hello" },
      "*",
    );
  };

  const onPortMessage = (event: { data: unknown }): void => {
    const message = event.data;
    if (!isRecord(message) || message.protocol !== MINIGAME_PROTOCOL) return;
    if (typeof message.event === "string") {
      if (message.event === "pause" || message.event === "resume" || message.event === "closing") {
        for (const listener of listeners[message.event]) listener();
      }
      return;
    }
    if (typeof message.id !== "number") return;
    const request = pending.get(message.id);
    if (request === undefined) return;
    pending.delete(message.id);
    if (message.ok === true) {
      request.resolve(message.result as never);
    } else {
      const error = isRecord(message.error) ? message.error : {};
      const code = typeof error.code === "string" ? error.code : "internal";
      request.reject(
        new MinigameError(
          code as MinigameError["code"],
          typeof error.message === "string" ? error.message : undefined,
        ),
      );
    }
  };

  environment.listen((event) => {
    if (event.source !== environment.parent || !isRecord(event.data)) return;
    const data = event.data;
    if (
      data.channel !== MINIGAME_CHANNEL ||
      data.protocol !== MINIGAME_PROTOCOL ||
      data.type !== "welcome"
    ) {
      return;
    }
    const received = event.ports[0];
    if (received === undefined) return;
    port = received;
    port.onmessage = onPortMessage;
    for (const release of waiting.splice(0)) release();
  });
  hello();

  /** Resolves with the port once the host has answered; rejects with `no_host` after 10 s. */
  const connected = (): Promise<SdkPort> => {
    if (port !== undefined) return Promise.resolve(port);
    return new Promise<SdkPort>((resolve, reject) => {
      const repeat = runtime.setInterval(hello, HELLO_REPEAT_MS);
      const give = runtime.setTimeout(() => {
        runtime.clearInterval(repeat);
        const index = waiting.indexOf(release);
        if (index !== -1) waiting.splice(index, 1);
        reject(new MinigameError("no_host", "No platform answered the SDK within 10 seconds"));
      }, MINIGAME_HOST_TIMEOUT_MS);
      const release = (): void => {
        runtime.clearInterval(repeat);
        runtime.clearTimeout(give);
        if (port !== undefined) resolve(port);
      };
      waiting.push(release);
    });
  };

  const request = async <Result>(method: MinigameMethod, params?: unknown): Promise<Result> => {
    const channel = await connected();
    const id = nextId++;
    return new Promise<Result>((resolve, reject) => {
      pending.set(id, { resolve, reject });
      channel.postMessage({ protocol: MINIGAME_PROTOCOL, id, method, params });
    });
  };

  return {
    init: () => request("init"),
    start: (options) => request("start", options ?? {}),
    finish: (result) => request("finish", result),
    saveProgress: (data) => request("saveProgress", { data }),
    getLeaderboard: (options) => request("getLeaderboard", options ?? {}),
    exit: () => {
      port?.postMessage({ protocol: MINIGAME_PROTOCOL, notify: "exit" });
    },
    on: (event, listener) => {
      listeners[event].push(listener);
    },
  };
}
