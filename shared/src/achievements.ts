// Achievements (sw-architecture.md 3.9, ACH-01 – ACH-06): rewards a guest unlocks by doing something on the platform.
// The first trigger is a complete collectible set of the active world (ACH-03); later features add their own. An
// unlock is stored per user account with its time (ACH-02). Only the guest sees their own achievements.
import { z } from "zod";

/** The longest title, text and hint the admin can give an achievement (ACH-06, UX mock `admin-achievements`). */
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

/** The picture of an achievement (ACH-06, decided 2026-12-02): a PNG up to 128 × 128 pixels, kept as uploaded. */
export const ACHIEVEMENT_ICON = { side: 128, bytes: 100 * 1024 } as const;

/** The most achievements an event can have. */
export const ACHIEVEMENT_MAX = 100;

/** The kinds of trigger (ACH-06): a complete collectible set or a completed quest; later features add theirs. */
export const achievementTriggerKindSchema = z.enum(["collectibles", "quest"]);
export type AchievementTriggerKind = z.infer<typeof achievementTriggerKindSchema>;

/** What unlocks an achievement (ACH-06): `target` is the id of the set (`collectibles`) or of the quest (`quest`). */
export const achievementTriggerSchema = z.strictObject({
  kind: achievementTriggerKindSchema,
  target: z.string().trim().min(1).max(60),
});
export type AchievementTrigger = z.infer<typeof achievementTriggerSchema>;

/** An empty or blank text is no text (ACH-06). */
const textField = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((value) => (value === null || value === "" ? null : value));

/**
 * `POST /api/admin/achievements` and `PUT /api/admin/achievements/<id>` (ACH-06). `icon` is the PNG as Base64: required
 * when an achievement is created and when it has none yet, otherwise the picture stays when it is left out.
 */
export const achievementRequestSchema = z.strictObject({
  title: z.string().trim().min(1).max(ACHIEVEMENT_LIMITS.title),
  text: textField(ACHIEVEMENT_LIMITS.text),
  hint: textField(ACHIEVEMENT_LIMITS.hint),
  /** Null: no trigger, the achievement is never unlocked and guests do not see it (ACH-06, changed story 6.5f). */
  trigger: achievementTriggerSchema.nullable(),
  icon: z
    .string()
    .max(Math.ceil((ACHIEVEMENT_ICON.bytes * 4) / 3) + 8)
    .optional(),
});
export type AchievementRequest = z.input<typeof achievementRequestSchema>;

/** `PUT /api/admin/achievements/order`: every achievement id in the new order. */
export const achievementOrderRequestSchema = z.strictObject({
  ids: z.array(z.string().max(80)).max(ACHIEVEMENT_MAX),
});

/** One achievement as the editor shows it. */
export const achievementAdminSchema = z.object({
  id: z.string(),
  title: z.string(),
  text: z.string().nullable(),
  hint: z.string().nullable(),
  /** The address of the picture; null while it has none (a set without an icon in the package, story 6.4d.1). */
  picture: z.string().nullable(),
  /** Null without a trigger (ACH-06, story 6.5f). */
  trigger: achievementTriggerSchema.nullable(),
  /** The trigger's name for the list: the set's label, or its id when the active world has no such set; null without a trigger. */
  triggerLabel: z.string().nullable(),
  /** True when the trigger points to nothing (the active world has no such set): guests do not see the achievement. */
  missing: z.boolean(),
  /** How many guests have unlocked it. */
  unlocked: z.number().int().nonnegative(),
});
export type AchievementAdmin = z.infer<typeof achievementAdminSchema>;

/** A trigger the platform offers for the editor's list; `takenBy` is the title of the achievement that has it. */
export const achievementTriggerChoiceSchema = z.object({
  kind: achievementTriggerKindSchema,
  target: z.string(),
  label: z.string(),
  takenBy: z.object({ id: z.string(), title: z.string() }).nullable(),
});
export type AchievementTriggerChoice = z.infer<typeof achievementTriggerChoiceSchema>;

/** `GET /api/admin/achievements`: the achievements in the admin's order and the triggers on offer. */
export const achievementsAdminSchema = z.object({
  achievements: z.array(achievementAdminSchema),
  triggers: z.array(achievementTriggerChoiceSchema),
});
export type AchievementsAdmin = z.infer<typeof achievementsAdminSchema>;

/** The answer of the creation: the list and the id of the new achievement. */
export const achievementCreatedSchema = achievementsAdminSchema.extend({ id: z.string() });
