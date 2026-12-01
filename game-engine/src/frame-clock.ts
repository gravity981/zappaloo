// The time each game step moves the game by (GAME-10, GAME-51, 6.2f.1f). Phaser's frame limit hands every step the
// time it has gathered and keeps the rest for the next one, so the rest is counted twice: at 50 fps on a 60 Hz screen
// the game ran a third too fast, with steps of 33, 30, 27, 23 and 20 ms where 33 and 17 ms had passed, and the figure
// walked too fast and unevenly. Without a limit, Phaser smooths the time over the last ten frames, so the figure moved
// by the average and not by the time since the last frame. So the game is moved by the time since its last step, from
// the frame timestamps. Free of Phaser, so that it can be tested.

/** A gap between two steps longer than this is no frame but a pause (the loop slept, the page was hidden). */
export const MAX_FRAME_GAP_MS = 250;

/** The time between the game's steps. */
export class FrameClock {
  #last: number | undefined;

  /**
   * The time the step at `time` (ms, the frame's timestamp) moves the game by: the time since the last step. For the
   * first step and after a pause, Phaser's own `fallback` (after a pause, Phaser resets it to one frame).
   */
  next(time: number, fallback: number): number {
    const last = this.#last;
    this.#last = time;
    if (last === undefined) return fallback;
    const gap = time - last;
    return gap >= 0 && gap <= MAX_FRAME_GAP_MS ? gap : fallback;
  }
}
