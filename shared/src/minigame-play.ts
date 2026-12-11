// What a guest's app needs to start an active minigame (sw-architecture.md 4.2, 4.4; MG-01, MG-24): the name and
// description for the confirmation dialogue, the thumbnail, the address of the game's page for the frame and
// the orientation for the hint to turn the phone. Nothing of the admin's list (import, warnings, statistics).
import { z } from "zod";
import { minigameItemSchema } from "./minigame-admin.ts";

export const minigamePlayItemSchema = minigameItemSchema
  .pick({
    id: true,
    name: true,
    version: true,
    description: true,
    orientation: true,
    thumbnail: true,
  })
  /** The address of the game's page (served without sign-in, MG-18), the frame's `src`. */
  .extend({ entrypoint: z.string() });
export type MinigamePlayItem = z.infer<typeof minigamePlayItemSchema>;

/** `GET /api/minigames`: the active games of the event, for the confirmation dialogue and the labels. */
export const minigamePlayListSchema = z.object({ games: z.array(minigamePlayItemSchema) });
export type MinigamePlayList = z.infer<typeof minigamePlayListSchema>;

// --- The attempts API a guest's app calls for the SDK host (sw-architecture.md 4.4, MG-03, MG-06, MG-08). ---

/** `GET /api/minigames/:id/session`: what the game gets at `init` (MG-02). */
export const minigameSessionSchema = z.object({
  sdkVersion: z.literal(1),
  mode: z.enum(["play", "test", "preview"]),
  player: z.object({ name: z.string() }),
  game: z.object({ id: z.string(), version: z.string() }),
  stats: z.array(
    z.object({
      variant: z.string(),
      unlocked: z.boolean(),
      openAttempt: z.boolean(),
      attempts: z.number().int().nonnegative(),
      best: z.number().nullable(),
      completed: z.boolean(),
    }),
  ),
  progress: z.object({ data: z.unknown(), savedByVersion: z.string() }).nullable(),
  capabilities: z.object({ progress: z.boolean(), leaderboard: z.boolean() }),
});

/** `POST /api/minigames/:id/attempts`: a start, or with `resume` the continuation of the open attempt. */
export const minigameStartRequestSchema = z.strictObject({
  variant: z.string().max(40).optional(),
  resume: z.boolean().optional(),
});
export const minigameAttemptSchema = z.object({ attemptId: z.string(), resumed: z.boolean() });

/** `POST /api/minigames/:id/attempts/:attemptId/result`: the result of the attempt, once. */
export const minigameResultRequestSchema = z.strictObject({
  completed: z.boolean(),
  score: z.number().optional(),
  data: z.unknown().optional(),
});
export const minigameFinishSchema = z.object({
  best: z.number().nullable(),
  newBest: z.boolean(),
  completed: z.boolean(),
});

/** `PUT /api/minigames/:id/progress`: replaces the guest's saved progress of the game (4.5, MG-23). */
export const minigameProgressRequestSchema = z.strictObject({ data: z.unknown() });
export const minigameProgressSavedSchema = z.object({ saved: z.boolean() });
