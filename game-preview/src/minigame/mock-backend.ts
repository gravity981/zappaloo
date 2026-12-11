// The game preview's mock host (MG-20, sw-architecture.md 4.3): a `MinigameBackend` that keeps what the
// platform will keep, in memory, for the session of the page: attempts per variant with their open attempt,
// the personal best and the completion, the saved progress and a made-up leaderboard. It answers by the
// rules the server will apply (shared/src/minigame-sdk/rules.ts), so a game that works here gets the same
// answers from the platform. Nothing is sent anywhere.
import { MinigameError, checkResult, checkVariant, variantIds } from "@zappaloo/shared";
import type {
  MinigameBackend,
  MinigameManifest,
  ZappalooAttempt,
  ZappalooFinishResult,
  ZappalooLeaderboard,
  ZappalooResult,
  ZappalooSession,
} from "@zappaloo/shared";

/** What the developer sets in the preview; read at every call, so a change applies at once (init reports capabilities once). */
export interface MockSettings {
  playerName: string;
  capabilities: { progress: boolean; leaderboard: boolean };
  /** Lock the variants whose `requires` are not completed in this session; off: every variant is open. */
  simulateLocks: boolean;
}

export const DEFAULT_MOCK_SETTINGS: MockSettings = {
  playerName: "Vorschau",
  capabilities: { progress: true, leaderboard: true },
  simulateLocks: false,
};

interface VariantState {
  attempts: number;
  best: number | null;
  completed: boolean;
  open: { id: string; startedAt: number } | null;
}

/** The other "guests" of the made-up leaderboards. */
const FAKE_NAMES = [
  "Anna",
  "Ben",
  "Clara",
  "David",
  "Eva",
  "Felix",
  "Greta",
  "Hannes",
  "Ida",
  "Jonas",
];

export class MockMinigameBackend implements MinigameBackend {
  #manifest: MinigameManifest;
  readonly #settings: () => MockSettings;
  readonly #now: () => number;
  #variants = new Map<string, VariantState>();
  #progress: { data: unknown; savedByVersion: string } | null = null;
  #attempts = 0;

  constructor(manifest: MinigameManifest, settings: () => MockSettings, now = () => Date.now()) {
    this.#manifest = manifest;
    this.#settings = settings;
    this.#now = now;
    this.reset();
  }

  /** Forgets the session: attempts, results and progress. */
  reset(): void {
    this.#variants = new Map(
      variantIds(this.#manifest).map((id) => [
        id,
        { attempts: 0, best: null, completed: false, open: null },
      ]),
    );
    this.#progress = null;
  }

  /**
   * A new version of the same game (the watched package changed): the session stays, variants the new version has
   * keep their state, new ones start empty and dropped ones are forgotten.
   */
  setManifest(manifest: MinigameManifest): void {
    this.#manifest = manifest;
    this.#variants = new Map(
      variantIds(manifest).map((id) => [
        id,
        this.#variants.get(id) ?? { attempts: 0, best: null, completed: false, open: null },
      ]),
    );
  }

  /** The state of a variant, for the page to show (a variant a new version dropped is not there). */
  state(variant: string): Readonly<VariantState> | undefined {
    return this.#variants.get(variant);
  }

  #unlocked(variant: string): boolean {
    if (!this.#settings().simulateLocks) return true;
    const requires = this.#manifest.variants?.find((entry) => entry.id === variant)?.requires ?? [];
    return requires.every((id) => this.#variants.get(id)?.completed === true);
  }

  #leaderboardEnabled(): boolean {
    return this.#settings().capabilities.leaderboard && this.#manifest.scoring.ranking !== "none";
  }

  init(): Promise<ZappalooSession> {
    const settings = this.#settings();
    return Promise.resolve({
      sdkVersion: 1,
      mode: "preview",
      player: { name: settings.playerName },
      game: { id: this.#manifest.id, version: this.#manifest.version },
      stats: [...this.#variants].map(([variant, state]) => ({
        variant,
        unlocked: this.#unlocked(variant),
        openAttempt: state.open !== null,
        attempts: state.attempts,
        best: state.best,
        completed: state.completed,
      })),
      progress: settings.capabilities.progress ? this.#progress : null,
      capabilities: {
        progress: settings.capabilities.progress,
        leaderboard: this.#leaderboardEnabled(),
      },
    });
  }

  start(request: { variant?: string; resume: boolean }): Promise<ZappalooAttempt> {
    const failure = checkVariant(this.#manifest, request.variant);
    if (failure !== null) return Promise.reject(new MinigameError(failure.code, failure.message));
    const variant = request.variant ?? "";
    if (!this.#unlocked(variant)) {
      return Promise.reject(new MinigameError("locked", `The variant ${variant} is locked`));
    }
    const state = this.#variants.get(variant);
    if (state === undefined) return Promise.reject(new MinigameError("internal"));
    if (request.resume && state.open !== null) {
      return Promise.resolve({ attemptId: state.open.id, resumed: true });
    }
    // A start without resume closes the open attempt as abandoned: it stays counted as played.
    const id = `preview-${String(++this.#attempts)}`;
    state.open = { id, startedAt: this.#now() };
    state.attempts++;
    return Promise.resolve({ attemptId: id, resumed: false });
  }

  finish(request: { attemptId: string } & ZappalooResult): Promise<ZappalooFinishResult> {
    const entry = [...this.#variants].find(([, state]) => state.open?.id === request.attemptId);
    if (entry === undefined) {
      return Promise.reject(new MinigameError("not_started", "That attempt is not open"));
    }
    const [variant, state] = entry;
    const startedAt = state.open?.startedAt ?? this.#now();
    const failure = checkResult(this.#manifest, variant, request, this.#now() - startedAt);
    if (failure?.code === "implausible") state.open = null;
    if (failure !== null) return Promise.reject(new MinigameError(failure.code, failure.message));
    state.open = null;
    let newBest = false;
    if (request.score !== undefined) {
      const better =
        state.best === null ||
        (this.#manifest.scoring.ranking === "ascending"
          ? request.score < state.best
          : request.score > state.best);
      if (better) {
        state.best = request.score;
        newBest = true;
      }
    }
    if (request.completed) state.completed = true;
    return Promise.resolve({ best: state.best, newBest, completed: state.completed });
  }

  saveProgress(data: unknown): Promise<{ saved: boolean }> {
    if (!this.#settings().capabilities.progress) return Promise.resolve({ saved: false });
    this.#progress = { data, savedByVersion: this.#manifest.version };
    return Promise.resolve({ saved: true });
  }

  getLeaderboard(request: {
    variant?: string;
    limit?: number;
  }): Promise<ZappalooLeaderboard | null> {
    if (!this.#leaderboardEnabled()) return Promise.resolve(null);
    const failure = checkVariant(this.#manifest, request.variant);
    if (failure !== null) return Promise.reject(new MinigameError(failure.code, failure.message));
    const variant = request.variant ?? "";
    const descending = this.#manifest.scoring.ranking === "descending";
    // Made-up guests with scores spread over the plausible range, the same on every call.
    const bounds = {
      ...this.#manifest.plausibility,
      ...this.#manifest.variants?.find((entry) => entry.id === variant)?.plausibility,
    };
    const low = bounds.minScore ?? 100;
    const high = bounds.maxScore ?? low + 9000;
    const others = FAKE_NAMES.map((name, index) => ({
      name,
      score: Math.round(low + ((high - low) * (index + 1)) / (FAKE_NAMES.length + 1)),
      me: false,
    }));
    const best = this.#variants.get(variant)?.best ?? null;
    const all =
      best === null
        ? others
        : [...others, { name: this.#settings().playerName, score: best, me: true }];
    all.sort((a, b) => (descending ? b.score - a.score : a.score - b.score) || (a.me ? 1 : -1));
    const ranked = all.map((entry, index) => ({ rank: index + 1, ...entry }));
    const mine = ranked.find((entry) => entry.me);
    return Promise.resolve({
      entries: ranked.slice(0, request.limit ?? 10),
      me: mine === undefined ? null : { rank: mine.rank, score: mine.score },
    });
  }
}
