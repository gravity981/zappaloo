// What a guest's app needs to start an active minigame (sw-architecture.md 4.2, 4.4; MG-01, MG-24): the name and
// description for the confirmation dialogue, the thumbnail, the address of the game's page for the frame and
// the orientation for the hint to turn the phone. Nothing of the admin's list (import, warnings, statistics).
import { z } from "zod";
import { unlockedAchievementSchema } from "./achievements.ts";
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
/**
 * The server's answer to a result: the SDK's answer and the achievements it unlocked (ACH-07, story 7.1c). The app
 * keeps `unlocked` for the card when the game closes and hands the game only the SDK's fields (MG-02).
 */
export const minigameFinishResponseSchema = minigameFinishSchema.extend({
  unlocked: z.array(unlockedAchievementSchema),
});

/** `PUT /api/minigames/:id/progress`: replaces the guest's saved progress of the game (4.5, MG-23). */
export const minigameProgressRequestSchema = z.strictObject({ data: z.unknown() });
export const minigameProgressSavedSchema = z.object({ saved: z.boolean() });

// --- Leaderboards (sw-architecture.md 4.6, MG-09, MG-10, MG-13, WEB-05; story 7.1b). ---

/** A leaderboard of one variant: the top entries and the player's own rank and best (the SDK's `ZappalooLeaderboard`). */
export const minigameLeaderboardSchema = z.object({
  entries: z.array(
    z.object({
      rank: z.number().int().positive(),
      name: z.string(),
      score: z.number(),
      me: z.boolean(),
    }),
  ),
  me: z.object({ rank: z.number().int().positive(), score: z.number() }).nullable(),
});
export type MinigameLeaderboard = z.infer<typeof minigameLeaderboardSchema>;

/** `GET /api/minigames/:id/leaderboard`: the query of the SDK's `getLeaderboard({ variant, limit })`. */
export const minigameLeaderboardQuerySchema = z.strictObject({
  variant: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

/** The answer: the leaderboard, or null for a game with `ranking` `none`. */
export const minigameLeaderboardResponseSchema = z.object({
  leaderboard: minigameLeaderboardSchema.nullable(),
});

/** One variant of a game on the page "Minispiele" (a game without variants has one, with the id ""). */
export const minigameRankingVariantSchema = z.object({
  id: z.string(),
  /** The variant's name; "" for a game without variants. */
  name: z.string(),
  /** The ids of the variants that must be completed before this one is unlocked. */
  requires: z.array(z.string()),
  unlocked: z.boolean(),
  /** The guest's attempts in the variant, finished or not. */
  attempts: z.number().int().nonnegative(),
  /** The guest's best score in the variant; null without a score. */
  best: z.number().nullable(),
  completed: z.boolean(),
  /** The members who completed the variant. */
  completions: z.number().int().nonnegative(),
  /** The top 10 and the guest's own row; null for a game with `ranking` `none`. */
  leaderboard: minigameLeaderboardSchema.nullable(),
});
export type MinigameRankingVariant = z.infer<typeof minigameRankingVariantSchema>;

/** `GET /api/minigames/rankings`: the active games with their leaderboards, for the page "Minispiele". */
export const minigameRankingsSchema = z.object({
  games: z.array(
    minigamePlayItemSchema.extend({
      scoring: minigameItemSchema.shape.scoring,
      variantLabel: z.string().nullable(),
      variants: z.array(minigameRankingVariantSchema),
    }),
  ),
});
export type MinigameRankings = z.infer<typeof minigameRankingsSchema>;
export type MinigameRankingGame = MinigameRankings["games"][number];

/**
 * `GET /api/world/leaderboard`: the leaderboard of the game world for the page "Minispiele" (GAME-61, story 7.3f).
 * The score is the number of completed quests and of complete collectible sets. No total and no names of quests or
 * sets, so that it reveals nothing that is still to be found. `available` is false while the world has neither.
 */
export const worldLeaderboardSchema = z.object({
  available: z.boolean(),
  leaderboard: minigameLeaderboardSchema,
});
export type WorldLeaderboard = z.infer<typeof worldLeaderboardSchema>;
