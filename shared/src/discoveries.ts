// The discovery log (GAME-59, story 7.3c): what a guest has discovered of the quests and collectible sets of the
// world, `GET /api/world/discoveries`.
import { z } from "zod";
import { ACHIEVEMENT_ICON } from "./achievements.ts";

/** A quest in the log: its stages done out of all its stages, and the hint of the current stage (QST-08). */
export const questDiscoverySchema = z.object({
  kind: z.literal("quest"),
  id: z.string(),
  title: z.string(),
  /** The hint of the current stage; null without one and for a complete quest. */
  hint: z.string().nullable(),
  stagesDone: z.number().int(),
  stages: z.number().int(),
  complete: z.boolean(),
  /** The address of the uploaded icon (QST-09, story 7.3g); null without one. */
  icon: z.string().nullable(),
  /** When the entry last changed (the start, the first task, a stage moving on, the completion), ISO time. */
  changedAt: z.iso.datetime(),
});

/** A collectible set in the log: the finds out of all items of the set in the active world package. */
export const setDiscoverySchema = z.object({
  kind: z.literal("set"),
  id: z.string(),
  label: z.string(),
  found: z.number().int(),
  total: z.number().int(),
  complete: z.boolean(),
  /** The address of the uploaded icon (MAP-39, story 7.3g); null without one. */
  icon: z.string().nullable(),
  /** When the entry last changed: the latest find of the set, ISO time. */
  changedAt: z.iso.datetime(),
});

export const discoverySchema = z.discriminatedUnion("kind", [
  questDiscoverySchema,
  setDiscoverySchema,
]);
export type Discovery = z.infer<typeof discoverySchema>;

/**
 * `GET /api/world/discoveries`: the entries in the order of the log (open quests, open sets, completed quests,
 * completed sets) and the number of quests and sets that are not in the log yet (GAME-59).
 */
export const discoveriesSchema = z.object({
  entries: z.array(discoverySchema),
  hidden: z.number().int().min(0),
  /** The newest change the guest has read, sent when they closed the log (GAME-58), ISO time; null if never. Entries changed after it are new. */
  readAt: z.iso.datetime().nullable(),
});
export type Discoveries = z.infer<typeof discoveriesSchema>;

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
