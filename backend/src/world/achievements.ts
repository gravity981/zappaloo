// The rules of the achievements (sw-architecture.md 3.9, ACH-01, ACH-03), without the database: which achievements a
// guest's finds and completed quests unlock, and the order the profile lists them in. A trigger is a complete
// collectible set (ACH-03), a completed quest (QST-05) or a minigame completed (ACH-07).
import { parseGuestsTarget } from "@zappaloo/shared";
import type { Achievement, AchievementTriggerKind } from "@zappaloo/shared";

/** A collectible set of the active world: its label and icon from `collectibles.json` and the keys of its items. */
export interface CollectibleSetInfo {
  id: string;
  label: string;
  /** The path of the icon in the package, null when the set is not in `collectibles.json`. */
  icon: string | null;
  /** The items of the set, as `<map>/<object>`. */
  items: string[];
}

/** An achievement as the database keeps it, without the picture itself (ACH-06). */
export interface AchievementInfo {
  id: string;
  /** The admin's order. */
  position: number;
  title: string;
  text: string | null;
  hint: string | null;
  /** Changes with the picture (its address carries it), null without one. */
  iconVersion: number | null;
  /**
   * What unlocks it: a complete set (`collectibles`) or a completed quest (`quest`), by the id `target`, or a minigame
   * target (`minigame`, ACH-07), or a number of guests met (`guests`, ACH-08).
   */
  trigger: { kind: AchievementTriggerKind; target: string } | null;
}

/** The sets whose every item is among the found ones (ACH-03). A set without items is never complete. */
export function completeSets(
  sets: readonly CollectibleSetInfo[],
  found: ReadonlySet<string>,
): string[] {
  return sets
    .filter((set) => set.items.length > 0 && set.items.every((item) => found.has(item)))
    .map((set) => set.id);
}

/**
 * The achievements a guest's finds unlock (ACH-03): those linked to a complete set. A set without an achievement
 * unlocks nothing.
 */
export function unlockedByFinds(
  achievements: readonly AchievementInfo[],
  sets: readonly CollectibleSetInfo[],
  found: ReadonlySet<string>,
): AchievementInfo[] {
  const complete = new Set(completeSets(sets, found));
  return achievements.filter(
    (item) => item.trigger?.kind === "collectibles" && complete.has(item.trigger.target),
  );
}

/** The achievements linked to a quest the guest has completed (QST-05). */
export function unlockedByQuests(
  achievements: readonly AchievementInfo[],
  completed: ReadonlySet<string>,
): AchievementInfo[] {
  return achievements.filter(
    (item) => item.trigger?.kind === "quest" && completed.has(item.trigger.target),
  );
}

/**
 * The achievements as the guest sees them (ACH-01): the unlocked ones first, in the order they were unlocked, then the
 * locked ones in the admin's order. One whose trigger points to nothing (a set the world no longer has, a deleted
 * quest, a removed minigame or a dropped variant) or has no trigger is left out; a number of guests met always counts; a switched-off minigame still counts
 * (ACH-07).
 */
export function listAchievements(
  achievements: readonly AchievementInfo[],
  sets: readonly CollectibleSetInfo[],
  unlocked: ReadonlyMap<string, Date>,
  pictureOf: (achievement: AchievementInfo) => string | null,
  quests: ReadonlySet<string> = new Set(),
  minigameExists: (target: string) => boolean = () => false,
): Achievement[] {
  const present = new Set(sets.map((set) => set.id));
  return achievements
    .filter((item) =>
      item.trigger === null
        ? false
        : item.trigger.kind === "quest"
          ? quests.has(item.trigger.target)
          : item.trigger.kind === "minigame"
            ? minigameExists(item.trigger.target)
            : item.trigger.kind === "guests"
              ? parseGuestsTarget(item.trigger.target) !== undefined
              : present.has(item.trigger.target),
    )
    .map((item) => ({ item, at: unlocked.get(item.id) }))
    .sort((a, b) => {
      if (a.at !== undefined && b.at !== undefined) {
        return a.at.getTime() - b.at.getTime() || a.item.position - b.item.position;
      }
      if (a.at !== undefined) return -1;
      if (b.at !== undefined) return 1;
      return a.item.position - b.item.position;
    })
    .map(({ item, at }) => ({
      id: item.id,
      title: item.title,
      text: item.text,
      hint: item.hint,
      picture: pictureOf(item),
      unlockedAt: at === undefined ? null : at.toISOString(),
    }));
}
