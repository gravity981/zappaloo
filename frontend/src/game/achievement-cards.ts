// When the card "Erfolg freigeschaltet" appears (ACH-04, decided 2026-12-01): after the pickup animation of the find
// that unlocked the achievement, so that nothing cuts into it. Two things must have happened, in either order: the
// server has answered the find with the achievements it unlocked, and the game has told the end of the animation. The
// answer usually comes first; a find sent again later (offline) shows its card when the answer arrives.
import type { UnlockedAchievement } from "@zappaloo/shared";

export class AchievementCards {
  readonly #show: (achievements: UnlockedAchievement[]) => void;
  /** The finds whose answer unlocked something, waiting for the end of their animation. */
  readonly #unlocked = new Map<string, UnlockedAchievement[]>();
  /** The finds whose animation has ended, waiting for their answer. */
  readonly #ended = new Set<string>();

  constructor(show: (achievements: UnlockedAchievement[]) => void) {
    this.#show = show;
  }

  /** The server answered the find `key` (`<map>/<object>`) with what it unlocked. */
  answered(key: string, unlocked: readonly UnlockedAchievement[]): void {
    if (unlocked.length === 0) {
      this.#ended.delete(key);
      return;
    }
    if (this.#ended.delete(key)) this.#show([...unlocked]);
    else this.#unlocked.set(key, [...unlocked]);
  }

  /** The pickup animation of the find `key` is over. */
  animationEnded(key: string): void {
    const unlocked = this.#unlocked.get(key);
    if (unlocked === undefined) {
      this.#ended.add(key);
      return;
    }
    this.#unlocked.delete(key);
    this.#show(unlocked);
  }
}
