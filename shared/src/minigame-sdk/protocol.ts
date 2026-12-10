// The versioned message protocol between the SDK script in the game's frame and the host in the app
// (sw-architecture.md 4.3, MG-19). Games use the methods of the SDK, never these messages; the SDK
// document describes them for the people who build a host or debug a game.
//
//   frame → parent   { channel, protocol, type: "hello" }                 on load, until answered
//   parent → frame   { channel, protocol, type: "welcome" } + a MessagePort
//   frame → port     { protocol, id, method, params }                     a request
//   port → frame     { protocol, id, ok: true, result } | { protocol, id, ok: false, error: { code, message } }
//   port → frame     { protocol, event }                                  pause, resume, closing
//   frame → port     { protocol, notify: "exit" }
import type { ZappalooErrorCode, ZappalooEvent } from "./types.ts";

/** The version of this protocol; every message carries it. */
export const MINIGAME_PROTOCOL = 1;
/** Marks the greeting messages, so a host ignores other `postMessage` traffic. */
export const MINIGAME_CHANNEL = "zappaloo-minigame";

/** How long `init` waits for a host before it rejects with `no_host`, in milliseconds (4.3). */
export const MINIGAME_HOST_TIMEOUT_MS = 10_000;
/** The pauses before the host's retries of a request that failed for the network: three retries within about 10 s. */
export const MINIGAME_RETRY_DELAYS_MS = [1_000, 3_000, 5_000] as const;
/** After `closing` the host waits for the game's calls of the next 2 s to be answered, at most 5 s (4.2). */
export const MINIGAME_CLOSING_WINDOW_MS = 2_000;
export const MINIGAME_CLOSING_MAX_MS = 5_000;

export const MINIGAME_ERROR_CODES = [
  "no_host",
  "offline",
  "not_started",
  "invalid",
  "implausible",
  "locked",
  "unavailable",
  "internal",
] as const satisfies readonly ZappalooErrorCode[];

export const MINIGAME_EVENTS = [
  "pause",
  "resume",
  "closing",
] as const satisfies readonly ZappalooEvent[];

/** The requests a game can make, in the order of the SDK document. */
export const MINIGAME_METHODS = [
  "init",
  "start",
  "finish",
  "saveProgress",
  "getLeaderboard",
] as const;
export type MinigameMethod = (typeof MINIGAME_METHODS)[number];

export interface MinigameRequestMessage {
  protocol: typeof MINIGAME_PROTOCOL;
  id: number;
  method: MinigameMethod;
  params?: unknown;
}

export type MinigameResponseMessage =
  | { protocol: typeof MINIGAME_PROTOCOL; id: number; ok: true; result: unknown }
  | {
      protocol: typeof MINIGAME_PROTOCOL;
      id: number;
      ok: false;
      error: { code: ZappalooErrorCode; message: string };
    };

/** An error with one of the SDK's codes; the promises of the SDK reject with it, and a backend throws it. */
export class MinigameError extends Error {
  readonly code: ZappalooErrorCode;

  constructor(code: ZappalooErrorCode, message?: string) {
    super(message ?? code);
    this.name = "ZappalooError";
    this.code = code;
  }
}
