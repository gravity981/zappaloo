// The rules of the achievements of collectible sets (sw-architecture.md 3.9, ACH-01, ACH-03), without the database:
// which sets a guest has completed, and the order the profile lists the achievements in.
import { setAchievementId } from "@zappaloo/shared";
import type { Achievement, AchievementTexts } from "@zappaloo/shared";

/** A collectible set of the active world: its label and icon from `collectibles.json` and the keys of its items. */
export interface CollectibleSetInfo {
  id: string;
  label: string;
  /** The path of the icon in the package, null when the set is not in `collectibles.json`. */
  icon: string | null;
  /** The items of the set, as `<map>/<object>`. */
  items: string[];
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
 * The achievements of the sets as the guest sees them (ACH-01): the admin's title or the set's label, the admin's text
 * and hint (none by default), the set's icon. The unlocked ones come first, in the order they were unlocked, then the
 * locked ones in the order of the sets. An unlock of a set that the world no longer has is not listed.
 */
export function listAchievements(
  sets: readonly CollectibleSetInfo[],
  texts: ReadonlyMap<string, AchievementTexts>,
  unlocked: ReadonlyMap<string, Date>,
  pictureOf: (icon: string) => string,
): Achievement[] {
  const all = sets.map((set, order) => {
    const id = setAchievementId(set.id);
    const own = texts.get(id);
    const at = unlocked.get(id);
    return {
      order,
      at,
      achievement: {
        id,
        title: own?.title ?? set.label,
        text: own?.text ?? null,
        hint: own?.hint ?? null,
        picture: set.icon === null ? null : pictureOf(set.icon),
        unlockedAt: at === undefined ? null : at.toISOString(),
      },
    };
  });
  return all
    .sort((a, b) => {
      if (a.at !== undefined && b.at !== undefined)
        return a.at.getTime() - b.at.getTime() || a.order - b.order;
      if (a.at !== undefined) return -1;
      if (b.at !== undefined) return 1;
      return a.order - b.order;
    })
    .map((entry) => entry.achievement);
}
