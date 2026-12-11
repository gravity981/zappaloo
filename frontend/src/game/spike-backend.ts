// SPIKE (story 7d): a host backend that answers from memory so the overlay can be tried on a phone before the
// minigame API exists. It is replaced by the server-backed backend and the `test` mode's backend in this story.
import type {
  MinigameBackend,
  ZappalooAttempt,
  ZappalooFinishResult,
  ZappalooSession,
} from "@zappaloo/shared";

export class SpikeBackend implements MinigameBackend {
  readonly #name: string;
  readonly #game: { id: string; version: string };
  #count = 0;
  #best: number | null = null;

  constructor(name: string, game: { id: string; version: string }) {
    this.#name = name;
    this.#game = game;
  }

  init(): Promise<ZappalooSession> {
    return Promise.resolve({
      sdkVersion: 1,
      mode: "test",
      player: { name: this.#name },
      game: this.#game,
      stats: [],
      progress: null,
      capabilities: { progress: false, leaderboard: false },
    });
  }

  start(): Promise<ZappalooAttempt> {
    this.#count += 1;
    return Promise.resolve({ attemptId: `spike-${String(this.#count)}`, resumed: false });
  }

  finish(request: { completed: boolean; score?: number }): Promise<ZappalooFinishResult> {
    const score = request.score ?? null;
    const newBest = score !== null && (this.#best === null || score > this.#best);
    if (newBest) this.#best = score;
    return Promise.resolve({ best: this.#best, newBest, completed: request.completed });
  }

  saveProgress(): Promise<{ saved: boolean }> {
    return Promise.resolve({ saved: false });
  }

  getLeaderboard(): Promise<null> {
    return Promise.resolve(null);
  }
}
