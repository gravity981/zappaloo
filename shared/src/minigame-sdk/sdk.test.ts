import { runtime } from "./runtime.ts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createZappalooSdk } from "./client.ts";
import type { SdkMessageEvent, SdkPort } from "./client.ts";
import { createMinigameHost } from "./host.ts";
import type {
  HostFrameWindow,
  HostLogEntry,
  HostMessageEvent,
  MinigameBackend,
  MinigameHost,
} from "./host.ts";
import { MINIGAME_CHANNEL, MINIGAME_PROTOCOL, MinigameError } from "./protocol.ts";
import type { ZappalooSdk, ZappalooSession } from "./types.ts";

const SESSION: ZappalooSession = {
  sdkVersion: 1,
  mode: "preview",
  player: { name: "Anna" },
  game: { id: "test-game", version: "1.0.0" },
  stats: [
    { variant: "", unlocked: true, openAttempt: false, attempts: 0, best: null, completed: false },
  ],
  progress: null,
  capabilities: { progress: false, leaderboard: false },
};

function fakeBackend(overrides: Partial<MinigameBackend> = {}): MinigameBackend {
  return {
    init: () => Promise.resolve(SESSION),
    start: () => Promise.resolve({ attemptId: "attempt-1", resumed: false }),
    finish: () => Promise.resolve({ best: 5, newBest: true, completed: true }),
    saveProgress: () => Promise.resolve({ saved: false }),
    getLeaderboard: () => Promise.resolve(null),
    ...overrides,
  };
}

interface Rig {
  sdk: ZappalooSdk;
  host: MinigameHost;
  log: HostLogEntry[];
  exits: number;
  sleeps: number[];
  /** A greeting from a window that is not the frame. */
  stranger(): void;
  frame: HostFrameWindow;
}

const rigs: MinigameHost[] = [];
afterEach(() => {
  for (const host of rigs.splice(0)) host.dispose();
  vi.useRealTimers();
});

/** The app's window and the game's frame wired to each other, with a real MessageChannel between them. */
function rig(backend: MinigameBackend, options: { instantSleep?: boolean } = {}): Rig {
  const appListeners: ((event: HostMessageEvent) => void)[] = [];
  const frameListeners: ((event: SdkMessageEvent) => void)[] = [];
  const parent = {
    postMessage: (message: unknown) => {
      for (const listener of appListeners) listener({ source: frame, data: message });
    },
  };
  const frame: HostFrameWindow = {
    postMessage: (message, _origin, transfer) => {
      const ports = transfer as (SdkPort & { unref(): void })[];
      for (const port of ports) port.unref();
      for (const listener of frameListeners) listener({ source: parent, data: message, ports });
    },
  };
  const state = { log: [] as HostLogEntry[], exits: 0, sleeps: [] as number[] };
  const host = createMinigameHost({
    backend,
    frameWindow: () => frame,
    listen: (handler) => {
      appListeners.push(handler);
      return () => appListeners.splice(appListeners.indexOf(handler), 1);
    },
    onLog: (entry) => state.log.push(entry),
    onExit: () => {
      state.exits++;
    },
    // The retries pause for seconds: the tests skip the pause and note it. The closing tests use the clock.
    ...(options.instantSleep === false
      ? {}
      : {
          sleep: (milliseconds: number) => {
            state.sleeps.push(milliseconds);
            return Promise.resolve();
          },
        }),
  });
  rigs.push(host);
  const sdk = createZappalooSdk({
    parent,
    listen: (handler) => frameListeners.push(handler),
  });
  return {
    sdk,
    host,
    frame,
    log: state.log,
    sleeps: state.sleeps,
    get exits() {
      return state.exits;
    },
    stranger: () => {
      for (const listener of appListeners) {
        listener({
          source: {},
          data: { channel: "zappaloo-minigame", protocol: 1, type: "hello" },
        });
      }
    },
  };
}

describe("the SDK and the host (MG-19)", () => {
  it("[MG-19] a game plays one attempt: init, start, finish", async () => {
    const calls: string[] = [];
    const { sdk } = rig(
      fakeBackend({
        start: (request) => {
          calls.push(`start ${JSON.stringify(request)}`);
          return Promise.resolve({ attemptId: "a-7", resumed: false });
        },
        finish: (request) => {
          calls.push(`finish ${JSON.stringify(request)}`);
          return Promise.resolve({ best: 900, newBest: true, completed: true });
        },
      }),
    );
    expect((await sdk.init()).player.name).toBe("Anna");
    expect(await sdk.start({ variant: "leicht" })).toEqual({ attemptId: "a-7", resumed: false });
    expect(await sdk.finish({ completed: true, score: 900, data: { moves: 3 } })).toEqual({
      best: 900,
      newBest: true,
      completed: true,
    });
    expect(calls).toEqual([
      'start {"variant":"leicht","resume":false}',
      'finish {"attemptId":"a-7","completed":true,"score":900,"data":{"moves":3}}',
    ]);
  });

  it("[MG-19] the host keeps the attempt: finish needs a start and works once per attempt", async () => {
    const { sdk } = rig(fakeBackend());
    await expect(sdk.finish({ completed: true })).rejects.toMatchObject({ code: "not_started" });
    await sdk.start();
    await sdk.finish({ completed: true });
    await expect(sdk.finish({ completed: true })).rejects.toMatchObject({ code: "not_started" });
  });

  it("[MG-19] answers invalid to a request that does not match, without asking the backend", async () => {
    const started = vi.fn(() => Promise.resolve({ attemptId: "x", resumed: false }));
    const backend = fakeBackend({ start: started });
    const { sdk } = rig(backend);
    await expect(sdk.start({ variant: 7 as unknown as string })).rejects.toMatchObject({
      code: "invalid",
    });
    await expect(sdk.getLeaderboard({ limit: 51 })).rejects.toMatchObject({ code: "invalid" });
    await expect(sdk.saveProgress("x".repeat(70_000))).rejects.toMatchObject({ code: "invalid" });
    await expect(sdk.finish({ completed: "yes" as unknown as boolean })).rejects.toMatchObject({
      code: "invalid",
    });
    expect(started).not.toHaveBeenCalled();
  });

  it("[MG-19] passes the error codes of the backend on and hides an unexpected failure as internal", async () => {
    const failing = vi.spyOn(runtime.console, "error").mockImplementation(() => undefined);
    let next: Error = new MinigameError("locked", "Level 2 is locked");
    const { sdk } = rig(fakeBackend({ start: () => Promise.reject(next) }));
    await expect(sdk.start({ variant: "level-2" })).rejects.toMatchObject({
      code: "locked",
      message: "Level 2 is locked",
    });
    next = new TypeError("secret detail");
    const error = (await sdk.start().catch((caught: unknown) => caught)) as MinigameError;
    expect(error.code).toBe("internal");
    expect(error.message).not.toContain("secret");
    failing.mockRestore();
  });

  it("[MG-19] retries a request that failed for the network three times, then answers offline", async () => {
    let failures = 2;
    const { sdk, sleeps, log } = rig(
      fakeBackend({
        init: () =>
          failures-- > 0 ? Promise.reject(new MinigameError("offline")) : Promise.resolve(SESSION),
      }),
    );
    await expect(sdk.init()).resolves.toMatchObject({ mode: "preview" });
    expect(sleeps).toEqual([1000, 3000]);
    expect(log[0]).toMatchObject({ kind: "call", method: "init", ok: true, retries: 2 });

    sleeps.length = 0;
    failures = 99;
    await expect(sdk.init()).rejects.toMatchObject({ code: "offline" });
    expect(sleeps).toEqual([1000, 3000, 5000]);
  });

  it("[MG-19] finish may be called again with the same result after offline, and implausible closes the attempt", async () => {
    let online = false;
    let verdict: MinigameError | null = null;
    const seen: string[] = [];
    const { sdk } = rig(
      fakeBackend({
        finish: (request) => {
          seen.push(request.attemptId);
          if (!online) return Promise.reject(new MinigameError("offline"));
          if (verdict !== null) return Promise.reject(verdict);
          return Promise.resolve({ best: 1, newBest: false, completed: true });
        },
      }),
    );
    await sdk.start();
    await expect(sdk.finish({ completed: true, score: 1 })).rejects.toMatchObject({
      code: "offline",
    });
    online = true;
    await expect(sdk.finish({ completed: true, score: 1 })).resolves.toMatchObject({ best: 1 });
    expect(seen).toEqual(["attempt-1", "attempt-1", "attempt-1", "attempt-1", "attempt-1"]);

    verdict = new MinigameError("implausible");
    await sdk.start();
    await expect(sdk.finish({ completed: true, score: 1 })).rejects.toMatchObject({
      code: "implausible",
    });
    await expect(sdk.finish({ completed: true, score: 1 })).rejects.toMatchObject({
      code: "not_started",
    });
  });

  it("[MG-19] logs every call with its answer, an event and the exit", async () => {
    const { sdk, host, log } = rig(fakeBackend());
    await sdk.init();
    await sdk.finish({ completed: true }).catch(() => undefined);
    host.emit("pause");
    expect(log.map((entry) => entry.kind)).toEqual(["call", "call", "event"]);
    expect(log[1]).toMatchObject({ method: "finish", ok: false, answer: { code: "not_started" } });
  });

  it("[MG-19] delivers pause, resume and closing to the listeners of the game", async () => {
    const { sdk, host } = rig(fakeBackend(), { instantSleep: false });
    const heard: string[] = [];
    for (const event of ["pause", "resume", "closing"] as const)
      sdk.on(event, () => heard.push(event));
    await sdk.init();
    host.emit("pause");
    host.emit("resume");
    vi.useFakeTimers();
    const closing = host.closing();
    await vi.advanceTimersByTimeAsync(2100);
    await closing;
    vi.useRealTimers();
    await new Promise((resolve) => {
      runtime.setTimeout(() => {
        resolve(undefined);
      }, 20);
    });
    expect(heard).toEqual(["pause", "resume", "closing"]);
  });

  it("[MG-19] closing waits 2 s for the last calls and no longer than 5 s while one is still being answered", async () => {
    let release: () => void = () => undefined;
    const { sdk, host } = rig(
      fakeBackend({
        saveProgress: () =>
          new Promise((resolve) => {
            release = () => {
              resolve({ saved: true });
            };
          }),
      }),
      { instantSleep: false },
    );
    await sdk.init();
    vi.useFakeTimers();
    let done = false;
    const closing = host.closing().then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(1500);
    void sdk.saveProgress({ stage: 2 });
    await vi.advanceTimersByTimeAsync(400);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    // 2.9 s: the window is over, but the call is still being answered.
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(2200);
    // 5.1 s: the maximum.
    await closing;
    expect(done).toBe(true);
    release();
  });

  it("[MG-19] a game that makes no more calls is released after the 2 s window", async () => {
    const { sdk, host } = rig(fakeBackend(), { instantSleep: false });
    await sdk.init();
    vi.useFakeTimers();
    let done = false;
    void host.closing().then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(1900);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(done).toBe(true);
  });

  it("[MG-24][MG-19] a game that never greeted (still loading) is closed at once, without the 2 s window", async () => {
    // A host whose frame has not greeted yet has no port and so no last calls to wait for.
    const host = createMinigameHost({
      backend: fakeBackend(),
      frameWindow: () => null,
      listen: () => () => undefined,
    });
    vi.useFakeTimers();
    let done = false;
    void host.closing().then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(true);
  });

  it("[MG-19] exit() reaches the host", async () => {
    const test = rig(fakeBackend());
    await test.sdk.init();
    test.sdk.exit();
    await vi.waitFor(() => {
      expect(test.exits).toBe(1);
    });
    expect(test.log.at(-1)).toEqual({ kind: "notify", notify: "exit" });
  });

  it("[MG-19][MG-04] the host answers only its own frame", () => {
    const test = rig(fakeBackend());
    const welcomes = vi.spyOn(test.frame, "postMessage");
    test.stranger();
    expect(welcomes).not.toHaveBeenCalled();
  });

  it("[MG-19] init rejects with no_host when no platform answers within 10 s", async () => {
    vi.useFakeTimers();
    const posted: unknown[] = [];
    const sdk = createZappalooSdk({
      parent: { postMessage: (message) => posted.push(message) },
      listen: () => undefined,
    });
    const result = sdk.init().catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(10_001);
    expect(await result).toMatchObject({ code: "no_host" });
    // The greeting is repeated while the SDK waits.
    expect(posted.length).toBeGreaterThan(10);
  });

  it("[MG-19] an SDK that loads before the host listens is greeted again and connects", async () => {
    vi.useFakeTimers();
    // The host is attached after the SDK has sent its first greeting.
    const appListeners: ((event: HostMessageEvent) => void)[] = [];
    const frameListeners: ((event: SdkMessageEvent) => void)[] = [];
    const parent = {
      postMessage: (message: unknown) => {
        for (const listener of appListeners) listener({ source: frame, data: message });
      },
    };
    const frame: HostFrameWindow = {
      postMessage: (message, _origin, transfer) => {
        const ports = transfer as (SdkPort & { unref(): void })[];
        for (const port of ports) port.unref();
        for (const listener of frameListeners) listener({ source: parent, data: message, ports });
      },
    };
    const sdk = createZappalooSdk({ parent, listen: (handler) => frameListeners.push(handler) });
    const session = sdk.init();
    await vi.advanceTimersByTimeAsync(1200);
    const host = createMinigameHost({
      backend: fakeBackend(),
      frameWindow: () => frame,
      listen: (handler) => {
        appListeners.push(handler);
        return () => undefined;
      },
    });
    rigs.push(host);
    await vi.advanceTimersByTimeAsync(600);
    vi.useRealTimers();
    await expect(session).resolves.toMatchObject({ player: { name: "Anna" } });
  });
});

describe("greetings that cross the welcomes (MG-19)", () => {
  it("[MG-19] answers a request on the port it came on, also when a later greeting got a port of its own", async () => {
    const appListeners: ((event: HostMessageEvent) => void)[] = [];
    const welcomed: { port: SdkPort & { close(): void; unref(): void } }[] = [];
    const frame: HostFrameWindow = {
      postMessage: (_message, _origin, transfer) => {
        const [port] = transfer as (SdkPort & { close(): void; unref(): void })[];
        if (port !== undefined) welcomed.push({ port });
      },
    };
    let connects = 0;
    const host = createMinigameHost({
      backend: fakeBackend(),
      frameWindow: () => frame,
      listen: (handler) => {
        appListeners.push(handler);
        return () => appListeners.splice(appListeners.indexOf(handler), 1);
      },
      onConnect: () => {
        connects++;
      },
    });
    rigs.push(host);
    // A busy page delivers two greetings of the SDK at once: two welcomes, two ports.
    const hello = { channel: MINIGAME_CHANNEL, protocol: MINIGAME_PROTOCOL, type: "hello" };
    for (let index = 0; index < 2; index++) {
      for (const listener of appListeners) listener({ source: frame, data: hello });
    }
    expect(welcomed).toHaveLength(2);
    expect(connects).toBe(1);
    // The game took the first welcome and asks on its port before it saw the second one.
    const first = welcomed[0]?.port;
    if (first === undefined) throw new Error("no port");
    const answer = new Promise<unknown>((resolve) => {
      first.onmessage = (event) => {
        resolve(event.data);
      };
    });
    first.postMessage({ protocol: MINIGAME_PROTOCOL, id: 1, method: "init" });
    await expect(answer).resolves.toMatchObject({ id: 1, ok: true, result: { mode: "preview" } });
    for (const { port } of welcomed) port.close();
  });
});
