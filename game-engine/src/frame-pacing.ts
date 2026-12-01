// The frame rate of the game (GAME-51, 6.2f.1f). The game draws at most 50 frames per second, and at most 20 while the
// player stands, which saves the battery of a phone and keeps it cooler; while the player walks, taps, presses a key
// or watches an animation they started, it draws at the 50. Decided by the project owner (2026-11-30): first 30 while
// standing and no cap otherwise, then 20 and 50, as the phone still got warm.
// Free of Phaser, so that the rule can be tested.

/** The most frames per second, while the player acts. */
export const FULL_FPS = 50;
/** The frame rate while the player stands, in frames per second. */
export const IDLE_FPS = 20;
/** How long the full rate stays after the player's last step, tap or key, in milliseconds (the view settles). */
export const SETTLE_MS = 1000;

/** Decides the frame limit: {@link FULL_FPS} while the player acts, {@link IDLE_FPS} otherwise. */
export class FramePacer {
  #activeUntil = Number.NEGATIVE_INFINITY;

  /** The player acts at `now` (ms): full rate until `now + ms`, or longer if an earlier call asked for it. */
  keepActive(now: number, ms = SETTLE_MS): void {
    this.#activeUntil = Math.max(this.#activeUntil, now + ms);
  }

  /** The frame limit at `now`, as Phaser's `fps.limit`: {@link FULL_FPS} while the player acts, else {@link IDLE_FPS}. */
  limit(now: number): number {
    return now < this.#activeUntil ? FULL_FPS : IDLE_FPS;
  }
}
