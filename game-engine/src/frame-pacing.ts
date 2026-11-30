// The frame rate of the game (GAME-51, 6.2f.1f). While the player stands, the game draws at most 30 frames per second,
// which saves the battery of a phone and keeps it cooler; while the player walks, taps, presses a key or watches an
// animation they started, it draws at the device's full rate. 30, not 15: at 15 the wandering guests, NPCs and birds
// move in visible jumps (decided 2026-11-30). Free of Phaser, so that the rule can be tested.

/** The frame rate while the player stands, in frames per second. */
export const IDLE_FPS = 30;
/** How long the full rate stays after the player's last step, tap or key, in milliseconds (the view settles). */
export const SETTLE_MS = 1000;

/** Decides the frame limit: none while the player acts, {@link IDLE_FPS} otherwise. */
export class FramePacer {
  #activeUntil = Number.NEGATIVE_INFINITY;

  /** The player acts at `now` (ms): full rate until `now + ms`, or longer if an earlier call asked for it. */
  keepActive(now: number, ms = SETTLE_MS): void {
    this.#activeUntil = Math.max(this.#activeUntil, now + ms);
  }

  /** The frame limit at `now`, as Phaser's `fps.limit`: 0 (none) while the player acts, else {@link IDLE_FPS}. */
  limit(now: number): number {
    return now < this.#activeUntil ? 0 : IDLE_FPS;
  }
}
