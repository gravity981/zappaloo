// The admin page "Minispiele" (sw-architecture.md 4.7, MG-17, MG-21): what `GET /api/admin/minigames` lists,
// the answer to a refused package and the switch. The package format itself is in minigame.ts.
import { z } from "zod";
import { minigameScoringSchema } from "./minigame.ts";

/** One finding of a package: an error refuses it, a warning is stored with the import (MG-15). */
export const minigameFindingSchema = z.object({
  file: z.string(),
  code: z.string(),
  severity: z.enum(["error", "warning"]),
  detail: z.string(),
});
export type MinigameFindingInfo = z.infer<typeof minigameFindingSchema>;

/** A refused import: the error and every finding of the package. */
export const minigameRefusalSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
  findings: z.array(minigameFindingSchema),
});
export type MinigameRefusal = z.infer<typeof minigameRefusalSchema>;

/** A clickable object or an NPC of the active world that names the game (MG-17). */
export const minigameUsageSchema = z.object({
  map: z.string(),
  object: z.string(),
  kind: z.enum(["object", "npc"]),
  /** The Tiled label, when the object has one. */
  label: z.string().optional(),
});
export type MinigameUsage = z.infer<typeof minigameUsageSchema>;

/** The statistics of a game: empty until the results exist (story 7d). */
export const minigameStatsSchema = z.object({
  /** Guests who played at least one attempt. */
  players: z.number().int().nonnegative(),
  attempts: z.number().int().nonnegative(),
  /** Per variant (`""` for a game without variants): the guests who completed it. */
  completions: z.array(z.object({ variant: z.string(), guests: z.number().int().nonnegative() })),
  /** The people with attempts or saved progress in the game, by name: whom the admin can reset (MG-26). */
  people: z.array(
    z.object({
      id: z.number().int(),
      name: z.string(),
      /** The username, which tells apart people with the same name; `null` without one (a guest-list entry). */
      username: z.string().nullable(),
    }),
  ),
});
export type MinigameStats = z.infer<typeof minigameStatsSchema>;

/** An imported game as the admin's list shows it. */
export const minigameItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  version: z.string(),
  description: z.string(),
  author: z.string(),
  engine: z.object({ name: z.string(), version: z.string() }),
  scoring: minigameScoringSchema,
  variantLabel: z.string().nullable(),
  variants: z.array(z.object({ id: z.string(), name: z.string(), requires: z.array(z.string()) })),
  orientation: z.enum(["landscape", "portrait", "any"]),
  credits: z.string().nullable(),
  /** The address of the thumbnail (served without sign-in, MG-18), or null when the game has none. */
  thumbnail: z.string().nullable(),
  /** The address of the game's page (served without sign-in, MG-18); the admin's test opens it also while the game is off. */
  entrypoint: z.string(),
  /** The "Aktiv" switch (MG-21). */
  active: z.boolean(),
  importId: z.string(),
  /** ISO date-time of the import. */
  importedAt: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  /** The warnings of the import. */
  warnings: z.array(minigameFindingSchema),
  stats: minigameStatsSchema,
  /** The objects and NPCs of the active world that name the game, by their effective action. */
  usedBy: z.array(minigameUsageSchema),
});
export type MinigameItem = z.infer<typeof minigameItemSchema>;

/** `GET /api/admin/minigames`, and the answer to an import, a switch and a removal. */
export const minigamesStatusSchema = z.object({ games: z.array(minigameItemSchema) });
export type MinigamesStatus = z.infer<typeof minigamesStatusSchema>;

/** The answer to an import: the list, and what the package did. */
export const minigameImportResultSchema = minigamesStatusSchema.extend({
  /** The id of the imported game. */
  id: z.string(),
  /** True when a known id was replaced, false for a new game. */
  replaced: z.boolean(),
});
export type MinigameImportResult = z.infer<typeof minigameImportResultSchema>;

/** `PUT /api/admin/minigames/:id/active` (MG-21). */
export const minigameActiveRequestSchema = z.strictObject({ active: z.boolean() });
