// Quests (sw-architecture.md 3.10, QST-01, QST-07): the admin's quest editor in Erlebniswelt › Quests. A quest has a
// title, an optional start (a talk to an NPC), stages in order with their tasks, and per state of the guest the entry
// an NPC shows: a dialogue, or null for "normal action" (the NPC's action of the Objekte tab).
import { z } from "zod";

/** The limits of the editor (decided 2026-12-02, mock question 72) and the longest title and stage name. */
export const QUEST_LIMITS = {
  quests: 20,
  stages: 10,
  tasks: 20,
  /** The NPCs with stage dialogues of one quest (the columns of the table «Dialoge je Stufe»). */
  npcs: 20,
  title: 60,
  stageName: 40,
  /** The hint of a stage for guests (QST-08). */
  hint: 200,
  /** The start hint of a quest for guests (QST-10). */
  startHint: 200,
} as const;

const objectName = z.string().min(1).max(60);

/** An NPC or a collectible of a map, by map id and object name (MAP-15). */
export const questObjectSchema = z.strictObject({ map: objectName, object: objectName });
export type QuestObject = z.infer<typeof questObjectSchema>;

export const questTaskSchema = z.strictObject({
  kind: z.enum(["collect", "talk"]),
  map: objectName,
  object: objectName,
});
export type QuestTask = z.infer<typeof questTaskSchema>;

export const questStageSchema = z.strictObject({
  /** Only the admin sees it; empty is "Stufe n". */
  name: z.string().trim().max(QUEST_LIMITS.stageName),
  /** For guests, in the discovery log while the stage is current (QST-08); plain text, empty or missing is none. */
  hint: z.string().trim().max(QUEST_LIMITS.hint).default(""),
  tasks: z.array(questTaskSchema).min(1).max(QUEST_LIMITS.tasks),
});
export type QuestStageInput = z.infer<typeof questStageSchema>;

/**
 * The entry of one NPC at one state of the guest (QST-04): `stage` 0 is "nicht begonnen" (only with a start), 1 … n the
 * stages and n + 1 "abgeschlossen"; `dialogue` null is "normal action". A state without an entry keeps the one before.
 */
export const questDialogueSchema = z.strictObject({
  stage: z
    .number()
    .int()
    .min(0)
    .max(QUEST_LIMITS.stages + 1),
  map: objectName,
  object: objectName,
  dialogue: z.string().min(1).max(60).nullable(),
});
export type QuestDialogue = z.infer<typeof questDialogueSchema>;

/** `POST /api/admin/world/quests` and `PUT /api/admin/world/quests/:id`: the whole quest. */
export const questRequestSchema = z.strictObject({
  title: z.string().trim().min(1).max(QUEST_LIMITS.title),
  /** For guests, in the discovery log while the quest has no progress (QST-10); plain text, empty or missing is none. */
  startHint: z.string().trim().max(QUEST_LIMITS.startHint).default(""),
  start: questObjectSchema.nullable(),
  stages: z.array(questStageSchema).max(QUEST_LIMITS.stages),
  dialogues: z.array(questDialogueSchema).max(QUEST_LIMITS.npcs * (QUEST_LIMITS.stages + 2)),
});
export type QuestRequest = z.infer<typeof questRequestSchema>;

/** `PUT /api/admin/world/quests/order`: every quest id in the new order. */
export const questOrderRequestSchema = z.strictObject({
  ids: z.array(z.string().max(60)).max(QUEST_LIMITS.quests),
});

/** A task as the editor shows it: `missing` when the active world has no such object (it is skipped, QST-02). */
export const questTaskAdminSchema = z.object({
  kind: z.enum(["collect", "talk"]),
  map: z.string(),
  object: z.string(),
  missing: z.boolean(),
});

export const questAdminSchema = z.object({
  id: z.string(),
  title: z.string(),
  /** The start hint for guests (QST-10); null is none. */
  startHint: z.string().nullable(),
  start: z.object({ map: z.string(), object: z.string(), missing: z.boolean() }).nullable(),
  stages: z.array(
    z.object({
      name: z.string().nullable(),
      hint: z.string().nullable(),
      tasks: z.array(questTaskAdminSchema),
    }),
  ),
  dialogues: z.array(
    z.object({
      stage: z.number().int(),
      map: z.string(),
      object: z.string(),
      dialogue: z.string().nullable(),
    }),
  ),
  /** Whether the start or a task names an object the active world does not have. */
  missing: z.boolean(),
  /** The address of the quest's icon in the discovery log (QST-09); null without one. */
  icon: z.string().nullable(),
  /** How many guests completed the quest (decided 2026-12-02, mock question 74). */
  completed: z.number().int(),
});
export type QuestAdmin = z.infer<typeof questAdminSchema>;

/** The objects of the active world a quest can name: NPCs and collectibles, by map. */
export const questChoicesSchema = z.object({
  maps: z.array(
    z.object({
      id: z.string(),
      name: z.string().nullable(),
      npcs: z.array(
        z.object({
          name: z.string(),
          label: z.string().nullable(),
          /** Whether the NPC's normal action (the admin's assignment or the preset) is a dialogue (Q4). */
          dialogue: z.boolean(),
        }),
      ),
      collectibles: z.array(
        z.object({
          name: z.string(),
          set: z.string(),
          /** The set's title (MAP-40): the admin's, else the package's label. */
          setLabel: z.string(),
        }),
      ),
    }),
  ),
  /** The dialogues an NPC can show at a stage, by id with the figure's name. */
  dialogues: z.array(z.object({ id: z.string(), npcName: z.string() })),
});
export type QuestChoices = z.infer<typeof questChoicesSchema>;

/** `GET /api/admin/world/quests`: the quests in the admin's order, and what they can name. */
export const questsAdminSchema = z.object({
  quests: z.array(questAdminSchema),
  choices: questChoicesSchema,
});
export type QuestsAdmin = z.infer<typeof questsAdminSchema>;

/** The answer of creating a quest: its id, and the list as `GET` gives it. */
export const questCreatedSchema = questsAdminSchema.extend({ id: z.string() });

/**
 * `GET /api/admin/world/quests/:id/guests` (QST-07): the guests with progress in the quest (a find of its items, a talk
 * to its NPCs since the last reset, or the completion), by name. `stage` counts as in the stage dialogues: 0 "nicht
 * begonnen", 1 … n the current stage with the tasks done of it, n + 1 "abgeschlossen".
 */
export const questGuestsSchema = z.object({
  guests: z.array(
    z.object({
      userId: z.number().int(),
      displayName: z.string(),
      stage: z.number().int(),
      done: z.number().int(),
      total: z.number().int(),
      complete: z.boolean(),
    }),
  ),
});
export type QuestGuests = z.infer<typeof questGuestsSchema>;
