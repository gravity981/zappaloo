// The admin's settings of the collectible sets (MAP-40, MAP-41, MAP-42, epic 7.4): a title, a hint for the discovery log
// and whether the set is in the discoveries, kept by the set's id (table `collectible_set_settings`).
import { eq } from "drizzle-orm";
import { collectibleSetSettings } from "../database/schema.ts";
import type { Database } from "../database/database.ts";

/** The settings of one set; a set without a row has the defaults. */
export interface CollectibleSetSettings {
  /** The admin's title; null is the package's label. */
  title: string | null;
  /** The hint for the discovery log; null is none. */
  hint: string | null;
  shown: boolean;
}

export const DEFAULT_SET_SETTINGS: CollectibleSetSettings = {
  title: null,
  hint: null,
  shown: true,
};

/** The settings of every set that has a row, by set id. */
export function collectibleSetSettingsOf(
  db: Pick<Database["db"], "select">,
  eventId: string,
): Map<string, CollectibleSetSettings> {
  return new Map(
    db
      .select()
      .from(collectibleSetSettings)
      .where(eq(collectibleSetSettings.eventId, eventId))
      .all()
      .map((row) => [row.setId, { title: row.title, hint: row.hint, shown: row.shown }]),
  );
}
