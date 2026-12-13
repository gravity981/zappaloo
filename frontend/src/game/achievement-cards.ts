// When the card "Erfolg freigeschaltet" appears (ACH-04, decided 2026-12-01, changed 2026-12-13): after the pickup
// animation of the find that unlocked the achievement, so that nothing cuts into it, and once the toast of the pickup
// is closed (GAME-60). Three things must have happened, in any order: the server has answered the find with the
// achievements it unlocked (and whether its toast shows), the game has told the end of the animation, and the toast is
// closed (at once for a find without a toast). The answer usually comes first; a find sent again later (offline) shows
// its card when the answer arrives.
import type { UnlockedAchievement } from "@zappaloo/shared";

export class AchievementCards {
  readonly #show: (achievements: UnlockedAchievement[]) => void;
  /** The finds whose answer unlocked something, waiting for the end of their animation and the close of their toast. */
  readonly #unlocked = new Map<string, UnlockedAchievement[]>();
  /** The finds whose animation has ended, waiting for their answer. */
  readonly #ended = new Set<string>();
  /** The finds whose toast is open. */
  readonly #toasts = new Set<string>();

  constructor(show: (achievements: UnlockedAchievement[]) => void) {
    this.#show = show;
  }

  /** The server answered the find `key` (`<map>/<object>`) with what it unlocked; `toast`: its toast shows now. */
  answered(key: string, unlocked: readonly UnlockedAchievement[], toast = false): void {
    if (toast) this.#toasts.add(key);
    if (unlocked.length === 0) {
      this.#ended.delete(key);
      return;
    }
    this.#unlocked.set(key, [...unlocked]);
    this.#release(key);
  }

  /** The pickup animation of the find `key` is over. */
  animationEnded(key: string): void {
    this.#ended.add(key);
    this.#release(key);
  }

  /** The toast of the find `key` is closed. */
  toastClosed(key: string): void {
    this.#toasts.delete(key);
    this.#release(key);
  }

  #release(key: string): void {
    const unlocked = this.#unlocked.get(key);
    if (unlocked === undefined || !this.#ended.has(key) || this.#toasts.has(key)) return;
    this.#unlocked.delete(key);
    this.#ended.delete(key);
    this.#show(unlocked);
  }
}
