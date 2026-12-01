// Achievements (sw-architecture.md 3.9, ACH-01 – ACH-05): rewards a guest unlocks by doing something on the platform.
// The first trigger is a complete collectible set of the active world (ACH-03); later features add their own. An
// unlock is stored per user account with its time (ACH-02). Only the guest sees their own achievements.
import { z } from "zod";

/** The longest title, text and hint the admin can give a set's achievement (ACH-05, UX mock `admin-world`). */
export const ACHIEVEMENT_LIMITS = { title: 40, text: 200, hint: 120 } as const;

/** The id of the achievement of a collectible set: one per set of the active world (ACH-03). */
export function setAchievementId(setId: string): string {
  return `collectibles:${setId}`;
}

/** One achievement as the guest sees it (ACH-01): `unlockedAt` is null while it is locked. */
export const achievementSchema = z.object({
  id: z.string(),
  title: z.string(),
  /** The admin's text, shown under the title once it is unlocked; null without one. */
  text: z.string().nullable(),
  /** The admin's hint, shown while it is locked; null without one (there is no standard hint). */
  hint: z.string().nullable(),
  /** The address of its picture (the set's icon from the package); null when the package has none. */
  picture: z.string().nullable(),
  unlockedAt: z.string().nullable(),
});
export type Achievement = z.infer<typeof achievementSchema>;

/**
 * `GET /api/achievements`: the achievements of the event for the signed-in user, the unlocked ones first (in the
 * order they were unlocked), then the locked ones in the order of the package's sets.
 */
export const achievementsResponseSchema = z.object({ achievements: z.array(achievementSchema) });
export type AchievementsResponse = z.infer<typeof achievementsResponseSchema>;

/** What the card "Erfolg freigeschaltet" shows (ACH-04): the title and the picture, not the text. */
export const unlockedAchievementSchema = achievementSchema.pick({
  id: true,
  title: true,
  picture: true,
});
export type UnlockedAchievement = z.infer<typeof unlockedAchievementSchema>;

/** `POST /api/world/collectibles/<map>/<object>`: the achievements this find unlocked, usually none. */
export const collectResponseSchema = z.object({ unlocked: z.array(unlockedAchievementSchema) });
export type CollectResponse = z.infer<typeof collectResponseSchema>;

/** The admin's texts of a set's achievement (ACH-05); null where the default applies. */
export const achievementTextsSchema = z.object({
  title: z.string().nullable(),
  text: z.string().nullable(),
  hint: z.string().nullable(),
});
export type AchievementTexts = z.infer<typeof achievementTextsSchema>;

/** An empty or blank text is no text: the default applies (the set's label as title, no text, no hint). */
const textField = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((value) => (value === null || value === "" ? null : value));

/** `PUT /api/admin/world/collectibles/<set>/achievement`: all three texts at once. */
export const achievementTextsRequestSchema = z.strictObject({
  title: textField(ACHIEVEMENT_LIMITS.title),
  text: textField(ACHIEVEMENT_LIMITS.text),
  hint: textField(ACHIEVEMENT_LIMITS.hint),
});
export type AchievementTextsRequest = z.input<typeof achievementTextsRequestSchema>;
