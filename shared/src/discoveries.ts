// The discovery log (GAME-59, story 7.3c): what a guest has discovered of the quests and collectible sets of the
// world, `GET /api/world/discoveries`.
import { z } from "zod";
import { ACHIEVEMENT_ICON } from "./achievements.ts";

/** The limits of the set settings (MAP-40, MAP-41): the title and the hint of a collectible set. */
export const SET_LIMITS = { title: 60, hint: 200 } as const;

/**
 * A quest in the log (GAME-59). With `progress` the entry shows the tasks of its current stage; without it (a quest
 * with a start not yet started, a quest without a start with no task done) it shows the start hint (QST-10).
 */
export const questDiscoverySchema = z.object({
  kind: z.literal("quest"),
  id: z.string(),
  title: z.string(),
  /**
   * The hint of the current stage (QST-08) while the quest has progress, the start hint (QST-10) while it has none;
   * null without one (empty) and for a complete quest.
   */
  hint: z.string().nullable(),
  /** The tasks of the current stage that are done; for a complete quest as many as `tasks`; 0 without progress. */
  tasksDone: z.number().int(),
  /**
   * The tasks of the current stage that count (their objects are in the world). Null for a quest with a start that
   * is not started yet: the log shows no bar, so that the size of its first stage stays secret until the start talk.
   * A quest without a start and without progress gives the tasks of its first stage ("0 von y").
   */
  tasks: z.number().int().nullable(),
  /** Whether the guest has made progress in the quest (started it, or did a task if it has no start); see GAME-59. */
  progress: z.boolean(),
  complete: z.boolean(),
  /** The address of the uploaded icon (QST-09, story 7.3g); null without one. */
  icon: z.string().nullable(),
  /**
   * When the entry last changed by the guest's own action (the start, the first task, a stage moving on, the
   * completion), ISO time; null without progress, so that the log never marks it new (GAME-58).
   */
  changedAt: z.iso.datetime().nullable(),
});

/** A collectible set in the log: the finds out of all items of the set in the active world package. */
export const setDiscoverySchema = z.object({
  kind: z.literal("set"),
  id: z.string(),
  /** The set's title: the admin's (MAP-40), else the label of the world package. */
  label: z.string(),
  /** The admin's hint (MAP-41); null without one and for a complete set. */
  hint: z.string().nullable(),
  found: z.number().int(),
  total: z.number().int(),
  /** Whether the guest has found an item of the set. */
  progress: z.boolean(),
  complete: z.boolean(),
  /** The address of the uploaded icon (MAP-39, story 7.3g); null without one. */
  icon: z.string().nullable(),
  /** When the entry last changed: the latest find of the set, ISO time; null without a find (GAME-58). */
  changedAt: z.iso.datetime().nullable(),
});

export const discoverySchema = z.discriminatedUnion("kind", [
  questDiscoverySchema,
  setDiscoverySchema,
]);
export type Discovery = z.infer<typeof discoverySchema>;

/**
 * `GET /api/world/discoveries`: every quest and set of the active world (not the drafts, the quests without a task
 * that can be done and the sets left out, MAP-42), in the order of the log (GAME-59): entries with progress (open
 * quests, open sets), then entries without progress (quests, sets), then the completed ones (quests, sets).
 */
export const discoveriesSchema = z.object({
  entries: z.array(discoverySchema),
  /** The newest change the guest has read, sent when they closed the log (GAME-58), ISO time; null if never. Entries changed after it are new. */
  readAt: z.iso.datetime().nullable(),
});
export type Discoveries = z.infer<typeof discoveriesSchema>;

/**
 * `PUT /api/admin/world/collectible-sets/:set` (MAP-40, MAP-41, MAP-42): the settings of a collectible set, kept by
 * the set's id. An empty title means the package's label, an empty hint none; `shown` false leaves the set out of the
 * discoveries.
 */
export const collectibleSetSettingsRequestSchema = z.strictObject({
  title: z.string().trim().max(SET_LIMITS.title),
  hint: z.string().trim().max(SET_LIMITS.hint),
  shown: z.boolean(),
});
export type CollectibleSetSettingsRequest = z.infer<typeof collectibleSetSettingsRequestSchema>;

/**
 * `PUT /api/world/discoveries/read` (GAME-58): the guest closed the log; `upTo` is the newest `changedAt` the guest has
 * seen in it. The server stores it (no later than its own clock) and never moves the stored time back.
 */
export const discoveriesReadRequestSchema = z.strictObject({ upTo: z.iso.datetime() });
export type DiscoveriesReadRequest = z.infer<typeof discoveriesReadRequestSchema>;

/**
 * `PUT /api/admin/world/quests/:id/icon` and `PUT /api/admin/world/collectible-sets/:set/icon` (QST-09, MAP-39): the
 * icon as Base64, a PNG up to 128 × 128 pixels and 100 KB like an achievement's icon (ACH-06).
 */
export const discoveryIconRequestSchema = z.strictObject({
  icon: z
    .string()
    .min(1)
    .max(Math.ceil((ACHIEVEMENT_ICON.bytes * 4) / 3) + 8),
});
export type DiscoveryIconRequest = z.infer<typeof discoveryIconRequestSchema>;
