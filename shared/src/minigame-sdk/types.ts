// The public types of the platform SDK, version 1 (sw-architecture.md 4.3, MG-16, MG-19). This file is
// the source of `zappaloo-minigame-sdk.v1.d.ts`, which every release attaches: the generator
// (scripts/minigame-sdk) strips the `export` keywords and appends the global declarations, so the file
// must stay free of imports and of anything but types. The client (client.ts) is checked against
// `ZappalooSdk`, so the types and the code cannot disagree.

/** The code of a `ZappalooError` (the SDK document lists what each one means). */
export type ZappalooErrorCode =
  | "no_host"
  | "offline"
  | "not_started"
  | "invalid"
  | "implausible"
  | "locked"
  | "unavailable"
  | "internal";

/** The error every rejected SDK promise carries. */
export interface ZappalooError extends Error {
  readonly code: ZappalooErrorCode;
}

/** The events the platform sends to the game. */
export type ZappalooEvent = "pause" | "resume" | "closing";

/** What the guest's attempts of one variant add up to. */
export interface ZappalooVariantStats {
  /** The variant's id; a game without variants has one entry with the id "". */
  variant: string;
  /** False while a `requires` of the variant is not completed (always true in the modes test and preview). */
  unlocked: boolean;
  /** An attempt of this variant is open: `start({ variant, resume: true })` continues it. */
  openAttempt: boolean;
  /** The attempts started, finished or not. */
  attempts: number;
  /** The guest's best score in this variant, by the game's ranking; null without a score. */
  best: number | null;
  /** The guest has completed this variant at least once. */
  completed: boolean;
}

/** What `init()` tells the game. */
export interface ZappalooSession {
  sdkVersion: 1;
  /** `play`: stored; `test`: the admin's test play, nothing is stored; `preview`: the game preview's mock host. */
  mode: "play" | "test" | "preview";
  /** The guest's display name, as on their figure's name tag. */
  player: { name: string };
  game: { id: string; version: string };
  stats: ZappalooVariantStats[];
  /** The saved progress with the version of the game that saved it, or null (also while the capability is off). */
  progress: { data: unknown; savedByVersion: string } | null;
  /** What the platform offers; the game must work when one is false. */
  capabilities: { progress: boolean; leaderboard: boolean };
}

export interface ZappalooStartOptions {
  /** The variant to play; required when the manifest has variants, refused otherwise. */
  variant?: string;
  /** Continue the open attempt of the variant instead of abandoning it and starting a new one. */
  resume?: boolean;
}

export interface ZappalooAttempt {
  attemptId: string;
  /** True when the open attempt was continued. */
  resumed: boolean;
}

export interface ZappalooResult {
  /** The game's objective was reached. Required by `scoring.type` "completion" to be true. */
  completed: boolean;
  /** The score as the manifest's `scoring` declares; leave it out for the type "completion". */
  score?: number;
  /** Game-specific data, at most 4 KB of JSON. */
  data?: unknown;
}

export interface ZappalooFinishResult {
  /** The guest's best score in the variant after this result; null without a score. */
  best: number | null;
  newBest: boolean;
  /** The variant is completed (now or earlier). */
  completed: boolean;
}

export interface ZappalooLeaderboard {
  entries: { rank: number; name: string; score: number; me: boolean }[];
  /** The guest's own rank and best score, also when they are not among the entries. */
  me: { rank: number; score: number } | null;
}

/** The platform SDK, available as `zappaloo` once `/minigame-sdk/1/sdk.js` has loaded. */
export interface ZappalooSdk {
  /** Call once when the game has loaded. Rejects with `no_host` when no platform answers within 10 s. */
  init(): Promise<ZappalooSession>;
  /** Starts an attempt of a variant, or with `resume` continues the open one. */
  start(options?: ZappalooStartOptions): Promise<ZappalooAttempt>;
  /** Ends the attempt the last `start()` gave, with its result. */
  finish(result: ZappalooResult): Promise<ZappalooFinishResult>;
  /** Replaces the guest's saved progress of this game (at most 64 KB of JSON). */
  saveProgress(data: unknown): Promise<{ saved: boolean }>;
  /** The leaderboard of a variant (at most 50 entries, default 10), or null where there is none. */
  getLeaderboard(options?: {
    variant?: string;
    limit?: number;
  }): Promise<ZappalooLeaderboard | null>;
  /** Asks the platform to close the game. */
  exit(): void;
  /** `pause` when the app is hidden, `resume` when it is back, `closing` shortly before the frame is removed. */
  on(event: ZappalooEvent, listener: () => void): void;
}
