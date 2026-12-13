// The quest editor (sw-architecture.md 3.10, QST-01, QST-07): the admin creates, orders, edits and deletes the quests of
// the event in Erlebniswelt › Quests, sees how many guests completed each, and resets one quest of one guest. Quests
// name NPCs and collectibles by map id and object name, so they survive a new world package; a name the active world
// no longer has is marked, and stays when the quest is saved unchanged. Every change and its audit entry (ids only)
// run in one transaction.
import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { QUEST_LIMITS } from "@zappaloo/shared";
import type {
  QuestAdmin,
  QuestChoices,
  QuestGuests,
  QuestRequest,
  QuestsAdmin,
} from "@zappaloo/shared";
import {
  achievementUnlocks,
  achievements,
  dialogues,
  discoveryIcons,
  memberships,
  questProgress,
  questStageDialogues,
  questStages,
  questTasks,
  quests,
  users,
  worldCollectibleFinds,
  worldNpcTalks,
} from "../database/schema.ts";
import type { Database } from "../database/database.ts";
import type { Actor, EventService } from "../event/service.ts";
import { discoveryIconAddresses } from "./discovery-icons.ts";
import type { WorldService } from "./service.ts";

type Reader = Pick<Database["db"], "select">;

export class QuestError extends Error {
  readonly code:
    | "quest_not_found"
    | "user_not_found"
    | "quest_limit"
    | "quest_object_not_found"
    | "quest_collectible_taken"
    | "quest_dialogue_not_found"
    | "quest_invalid";

  constructor(code: QuestError["code"], message: string) {
    super(message);
    this.name = "QuestError";
    this.code = code;
  }
}

/** A quest as stored, with its stages, tasks and stage dialogues. */
interface StoredQuest {
  id: string;
  title: string;
  startHint: string | null;
  start: { map: string; object: string } | null;
  stages: {
    name: string | null;
    hint: string | null;
    tasks: { kind: "collect" | "talk"; map: string; object: string }[];
  }[];
  dialogues: { stage: number; map: string; object: string; dialogue: string | null }[];
}

/** One stage dialogue of a quest that shows a dialogue (for "Verwendet von" and the refused deletion, mock question 73). */
export interface QuestDialogueUse {
  quest: string;
  title: string;
  /** 0 "nicht begonnen", 1 … n a stage, n + 1 "abgeschlossen". */
  stage: number;
  stages: number;
  stageName: string | null;
  map: string;
  object: string;
}

const key = (map: string, object: string) => `${map}/${object}`;

/** The quests of the event in the admin's order, with stages, tasks and stage dialogues. */
function storedQuests(db: Reader, eventId: string): StoredQuest[] {
  const stages = db
    .select()
    .from(questStages)
    .where(eq(questStages.eventId, eventId))
    .orderBy(questStages.position)
    .all();
  const tasks = db
    .select()
    .from(questTasks)
    .where(eq(questTasks.eventId, eventId))
    .orderBy(questTasks.position)
    .all();
  const entries = db
    .select()
    .from(questStageDialogues)
    .where(eq(questStageDialogues.eventId, eventId))
    .all();
  return db
    .select()
    .from(quests)
    .where(eq(quests.eventId, eventId))
    .orderBy(quests.position)
    .all()
    .map((quest) => ({
      id: quest.id,
      title: quest.title,
      startHint: quest.startHint,
      start:
        quest.startMapId !== null && quest.startNpcName !== null
          ? { map: quest.startMapId, object: quest.startNpcName }
          : null,
      stages: stages
        .filter((stage) => stage.questId === quest.id)
        .map((stage) => ({
          name: stage.name,
          hint: stage.hint,
          tasks: tasks
            .filter((task) => task.questId === quest.id && task.stage === stage.position)
            .map((task) => ({ kind: task.kind, map: task.mapId, object: task.objectName })),
        })),
      dialogues: entries
        .filter((entry) => entry.questId === quest.id)
        .sort(
          (a, b) =>
            a.stage - b.stage || key(a.mapId, a.npcName).localeCompare(key(b.mapId, b.npcName)),
        )
        .map((entry) => ({
          stage: entry.stage,
          map: entry.mapId,
          object: entry.npcName,
          dialogue: entry.dialogueId,
        })),
    }));
}

/** The stage dialogues of the quests that show the dialogue `id`. */
export function questDialogueUses(db: Reader, eventId: string, id: string): QuestDialogueUse[] {
  return storedQuests(db, eventId).flatMap((quest) =>
    quest.dialogues
      .filter((entry) => entry.dialogue === id)
      .map((entry) => ({
        quest: quest.id,
        title: quest.title,
        stage: entry.stage,
        stages: quest.stages.length,
        stageName: quest.stages[entry.stage - 1]?.name ?? null,
        map: entry.map,
        object: entry.object,
      })),
  );
}

export class QuestService {
  readonly #database: Database;
  readonly #event: EventService;
  readonly #world: WorldService;
  readonly #now: () => Date;

  constructor(
    database: Database,
    event: EventService,
    world: WorldService,
    now: () => Date = () => new Date(),
  ) {
    this.#database = database;
    this.#event = event;
    this.#world = world;
    this.#now = now;
  }

  /** The NPCs and collectibles of the active world by `<map>/<object>`; empty without a world. */
  #existing(): { talk: Set<string>; collect: Set<string> } {
    const maps = this.#world.activeObjects() ?? [];
    return {
      talk: new Set(maps.flatMap((map) => map.npcs.map((npc) => key(map.id, npc.name)))),
      collect: new Set(
        maps.flatMap((map) => map.collectibles.map((item) => key(map.id, item.name))),
      ),
    };
  }

  #choices(): QuestChoices {
    const setLabels = new Map(this.#world.collectibleSets().map((set) => [set.id, set.label]));
    // An NPC's normal action is the admin's assignment or the preset (MAP-15); a dialogue there shows at any stage.
    const dialogueNpcs = new Set(
      this.#world
        .objects()
        .maps.flatMap((map) =>
          map.npcs
            .filter((npc) => (npc.override ?? npc.preset)?.kind === "dialog")
            .map((npc) => key(map.id, npc.name)),
        ),
    );
    return {
      maps: (this.#world.activeObjects() ?? []).map((map) => ({
        id: map.id,
        name: map.name ?? null,
        npcs: map.npcs.map((npc) => ({
          name: npc.name,
          label: npc.label ?? null,
          dialogue: dialogueNpcs.has(key(map.id, npc.name)),
        })),
        collectibles: map.collectibles.map((item) => ({
          name: item.name,
          set: item.set,
          setLabel: setLabels.get(item.set) ?? item.set,
        })),
      })),
      dialogues: this.#database.db
        .select({ id: dialogues.id, npcName: dialogues.npcName })
        .from(dialogues)
        .where(eq(dialogues.eventId, this.#event.eventId))
        .all()
        .sort((a, b) => a.id.localeCompare(b.id)),
    };
  }

  /** The quests in the admin's order with the marks of missing objects and their completion counts (QST-01). */
  list(): QuestsAdmin {
    const existing = this.#existing();
    const completed = new Map<string, number>();
    for (const row of this.#database.db
      .select({ quest: questProgress.questId })
      .from(questProgress)
      .where(
        and(eq(questProgress.eventId, this.#event.eventId), isNotNull(questProgress.completedAt)),
      )
      .all()) {
      completed.set(row.quest, (completed.get(row.quest) ?? 0) + 1);
    }
    const icons = discoveryIconAddresses(this.#database.db, this.#event.eventId, "quest");
    const quests = storedQuests(this.#database.db, this.#event.eventId).map((quest): QuestAdmin => {
      const start =
        quest.start === null
          ? null
          : {
              ...quest.start,
              missing: !existing.talk.has(key(quest.start.map, quest.start.object)),
            };
      const stages = quest.stages.map((stage) => ({
        name: stage.name,
        hint: stage.hint,
        tasks: stage.tasks.map((task) => ({
          ...task,
          missing: !existing[task.kind].has(key(task.map, task.object)),
        })),
      }));
      return {
        id: quest.id,
        title: quest.title,
        startHint: quest.startHint,
        start,
        stages,
        dialogues: quest.dialogues,
        missing:
          start?.missing === true ||
          stages.some((stage) => stage.tasks.some((task) => task.missing)),
        icon: icons.get(quest.id) ?? null,
        completed: completed.get(quest.id) ?? 0,
      };
    });
    return { quests, choices: this.#choices() };
  }

  #require(id: string, db: Reader = this.#database.db): StoredQuest {
    const quest = storedQuests(db, this.#event.eventId).find((candidate) => candidate.id === id);
    if (quest === undefined) throw new QuestError("quest_not_found", "there is no such quest");
    return quest;
  }

  /**
   * Checks a quest before it is stored: every object it names is in the active world and of the right kind, or the
   * stored quest already named it (a task whose object a new package dropped stays); a collectible is in one stage of
   * one quest at most; a task is not twice in a stage; the stage dialogues name a state of the quest and dialogues
   * that exist, once per state and NPC.
   */
  #check(input: QuestRequest, stored: StoredQuest | undefined, db: Reader): void {
    const existing = this.#existing();
    const kept = new Set<string>();
    if (stored !== undefined) {
      if (stored.start !== null) kept.add(`talk:${key(stored.start.map, stored.start.object)}`);
      for (const task of stored.stages.flatMap((stage) => stage.tasks)) {
        kept.add(`${task.kind}:${key(task.map, task.object)}`);
      }
      for (const entry of stored.dialogues) kept.add(`talk:${key(entry.map, entry.object)}`);
    }
    const known = (kind: "talk" | "collect", map: string, object: string) => {
      if (!existing[kind].has(key(map, object)) && !kept.has(`${kind}:${key(map, object)}`)) {
        const what = kind === "talk" ? "NPC" : "collectible";
        throw new QuestError("quest_object_not_found", `the map ${map} has no ${what} ${object}`);
      }
    };
    if (input.start !== null) known("talk", input.start.map, input.start.object);

    const others = new Set(
      storedQuests(db, this.#event.eventId)
        .filter((quest) => quest.id !== stored?.id)
        .flatMap((quest) => quest.stages.flatMap((stage) => stage.tasks))
        .filter((task) => task.kind === "collect")
        .map((task) => key(task.map, task.object)),
    );
    const collectibles = new Set<string>();
    for (const stage of input.stages) {
      const seen = new Set<string>();
      for (const task of stage.tasks) {
        known(task.kind, task.map, task.object);
        const id = `${task.kind}:${key(task.map, task.object)}`;
        if (seen.has(id)) throw new QuestError("quest_invalid", "a stage names a task twice");
        seen.add(id);
        if (task.kind !== "collect") continue;
        if (
          others.has(key(task.map, task.object)) ||
          collectibles.has(key(task.map, task.object))
        ) {
          throw new QuestError(
            "quest_collectible_taken",
            `the collectible ${key(task.map, task.object)} is already in a quest`,
          );
        }
        collectibles.add(key(task.map, task.object));
      }
    }

    const ids = new Set(
      db
        .select({ id: dialogues.id })
        .from(dialogues)
        .where(eq(dialogues.eventId, this.#event.eventId))
        .all()
        .map((row) => row.id),
    );
    const cells = new Set<string>();
    const npcs = new Set<string>();
    const first = input.start === null ? 1 : 0;
    for (const entry of input.dialogues) {
      if (
        input.stages.length === 0 ||
        entry.stage < first ||
        entry.stage > input.stages.length + 1
      ) {
        throw new QuestError("quest_invalid", `the quest has no state ${String(entry.stage)}`);
      }
      known("talk", entry.map, entry.object);
      const cell = `${String(entry.stage)}:${key(entry.map, entry.object)}`;
      if (cells.has(cell)) throw new QuestError("quest_invalid", "a state names an NPC twice");
      cells.add(cell);
      npcs.add(key(entry.map, entry.object));
      if (entry.dialogue !== null && !ids.has(entry.dialogue)) {
        throw new QuestError("quest_dialogue_not_found", `there is no dialogue ${entry.dialogue}`);
      }
    }
    if (npcs.size > QUEST_LIMITS.npcs) {
      throw new QuestError(
        "quest_limit",
        `a quest has dialogues for ${String(QUEST_LIMITS.npcs)} NPCs at most`,
      );
    }
  }

  /** Writes the stages, tasks and stage dialogues of a quest, replacing what it had. */
  #writeParts(
    tx: Pick<Database["db"], "insert" | "delete">,
    id: string,
    input: QuestRequest,
  ): void {
    const eventId = this.#event.eventId;
    // The tasks go with their stages (foreign key, on delete cascade).
    tx.delete(questStages)
      .where(and(eq(questStages.eventId, eventId), eq(questStages.questId, id)))
      .run();
    tx.delete(questStageDialogues)
      .where(and(eq(questStageDialogues.eventId, eventId), eq(questStageDialogues.questId, id)))
      .run();
    for (const [index, stage] of input.stages.entries()) {
      const position = index + 1;
      tx.insert(questStages)
        .values({
          eventId,
          questId: id,
          position,
          name: stage.name === "" ? null : stage.name,
          hint: stage.hint === "" ? null : stage.hint,
        })
        .run();
      for (const [order, task] of stage.tasks.entries()) {
        tx.insert(questTasks)
          .values({
            eventId,
            questId: id,
            stage: position,
            position: order,
            kind: task.kind,
            mapId: task.map,
            objectName: task.object,
          })
          .run();
      }
    }
    for (const entry of input.dialogues) {
      tx.insert(questStageDialogues)
        .values({
          eventId,
          questId: id,
          stage: entry.stage,
          mapId: entry.map,
          npcName: entry.object,
          dialogueId: entry.dialogue,
        })
        .run();
    }
  }

  /** Creates a quest at the end of the list (at most 20, mock question 72); answers its id. */
  create(input: QuestRequest, actor: Actor): string {
    const eventId = this.#event.eventId;
    const id = randomUUID();
    this.#database.db.transaction((tx) => {
      const count = tx
        .select({ id: quests.id, position: quests.position })
        .from(quests)
        .where(eq(quests.eventId, eventId))
        .all();
      if (count.length >= QUEST_LIMITS.quests) {
        throw new QuestError(
          "quest_limit",
          `an event has ${String(QUEST_LIMITS.quests)} quests at most`,
        );
      }
      this.#check(input, undefined, tx);
      tx.insert(quests)
        .values({
          eventId,
          id,
          // After the last one: deleting a quest leaves gaps, so the count would not be a free place (Q3).
          position: count.reduce((next, row) => Math.max(next, row.position + 1), 0),
          title: input.title,
          startHint: input.startHint === "" ? null : input.startHint,
          startMapId: input.start?.map ?? null,
          startNpcName: input.start?.object ?? null,
          updatedAt: this.#now(),
        })
        .run();
      this.#writeParts(tx, id, input);
      this.#event.audit(actor, "quest.create", { quest: id }, tx);
    });
    return id;
  }

  /** Replaces a quest's title, start, stages and stage dialogues. The guests' finds, talks and completions stay. */
  update(id: string, input: QuestRequest, actor: Actor): void {
    const eventId = this.#event.eventId;
    this.#database.db.transaction((tx) => {
      const stored = this.#require(id, tx);
      this.#check(input, stored, tx);
      tx.update(quests)
        .set({
          title: input.title,
          startHint: input.startHint === "" ? null : input.startHint,
          startMapId: input.start?.map ?? null,
          startNpcName: input.start?.object ?? null,
          updatedAt: this.#now(),
        })
        .where(and(eq(quests.eventId, eventId), eq(quests.id, id)))
        .run();
      this.#writeParts(tx, id, input);
      this.#event.audit(actor, "quest.update", { quest: id }, tx);
    });
  }

  /** Deletes a quest with its stages and the guests' stored progress of it; finds and talks stay. */
  delete(id: string, actor: Actor): void {
    const eventId = this.#event.eventId;
    this.#database.db.transaction((tx) => {
      this.#require(id, tx);
      tx.delete(quests)
        .where(and(eq(quests.eventId, eventId), eq(quests.id, id)))
        .run();
      // The quest's icon goes with it (QST-09).
      tx.delete(discoveryIcons)
        .where(
          and(
            eq(discoveryIcons.eventId, eventId),
            eq(discoveryIcons.kind, "quest"),
            eq(discoveryIcons.targetId, id),
          ),
        )
        .run();
      this.#event.audit(actor, "quest.delete", { quest: id }, tx);
    });
  }

  /** Puts the quests in the given order; `ids` names every quest once (QST-04: the order decides between quests). */
  order(ids: readonly string[], actor: Actor): void {
    const eventId = this.#event.eventId;
    this.#database.db.transaction((tx) => {
      const stored = tx
        .select({ id: quests.id })
        .from(quests)
        .where(eq(quests.eventId, eventId))
        .all();
      const all = new Set(stored.map((row) => row.id));
      if (
        ids.length !== all.size ||
        new Set(ids).size !== ids.length ||
        ids.some((id) => !all.has(id))
      ) {
        throw new QuestError("quest_invalid", "the order must name every quest once");
      }
      for (const [position, id] of ids.entries()) {
        tx.update(quests)
          .set({ position })
          .where(and(eq(quests.eventId, eventId), eq(quests.id, id)))
          .run();
      }
      this.#event.audit(actor, "quest.order", { quests: [...ids] }, tx);
    });
  }

  /**
   * The guests with progress in the quest (QST-07): a find of its collectibles, a talk to its start NPC or the NPC of a
   * task since the last reset, or a stored completion. The completed first, then by stage, then by name.
   */
  guests(id: string): QuestGuests {
    const quest = this.#require(id);
    const eventId = this.#event.eventId;
    const db = this.#database.db;
    const tasks = quest.stages.flatMap((stage) => stage.tasks);
    const items = new Set(
      tasks.filter((t) => t.kind === "collect").map((t) => key(t.map, t.object)),
    );
    const npcs = new Set(tasks.filter((t) => t.kind === "talk").map((t) => key(t.map, t.object)));
    if (quest.start !== null) npcs.add(key(quest.start.map, quest.start.object));
    const records = new Map(
      db
        .select()
        .from(questProgress)
        .where(and(eq(questProgress.eventId, eventId), eq(questProgress.questId, id)))
        .all()
        .map((row) => [row.userId, row]),
    );
    const candidates = new Set<number>();
    for (const row of records.values()) if (row.completedAt !== null) candidates.add(row.userId);
    for (const row of db
      .select()
      .from(worldCollectibleFinds)
      .where(eq(worldCollectibleFinds.eventId, eventId))
      .all()) {
      if (items.has(key(row.mapId, row.objectName))) candidates.add(row.userId);
    }
    for (const row of db
      .select()
      .from(worldNpcTalks)
      .where(eq(worldNpcTalks.eventId, eventId))
      .all()) {
      const resetAt = records.get(row.userId)?.resetAt;
      // A talk counts after the reset only, like after a stage became current (decision 16).
      if (npcs.has(key(row.mapId, row.npcName)) && (resetAt == null || row.lastTalkAt > resetAt)) {
        candidates.add(row.userId);
      }
    }
    if (candidates.size === 0) return { guests: [] };
    const names = new Map(
      db
        .select({ id: users.id, displayName: users.displayName })
        .from(users)
        .where(inArray(users.id, [...candidates]))
        .all()
        .map((row) => [row.id, row.displayName]),
    );
    const guests = [...candidates]
      .filter((userId) => names.has(userId))
      .map((userId) => {
        const state = this.#world.questStatesOf(userId).find((candidate) => candidate.id === id);
        // Without an active world only the stored completion is known.
        const complete = state?.complete ?? records.get(userId)?.completedAt != null;
        return {
          userId,
          displayName: names.get(userId) ?? "",
          stage: state?.stage ?? (complete ? quest.stages.length + 1 : 0),
          done: state?.done ?? 0,
          total: state?.total ?? 0,
          complete,
        };
      })
      .sort(
        (a, b) =>
          Number(b.complete) - Number(a.complete) ||
          b.stage - a.stage ||
          a.displayName.localeCompare(b.displayName),
      );
    return { guests };
  }

  /**
   * Resets the quest for one guest (QST-07): deletes the guest's finds of the quest's collectibles, the stored stage and
   * the stored completion, and stores the time of the reset, before which talks no longer count for this quest. Talks stay, so
   * other quests keep them. The audit entry names the account id and the quest id only.
   */
  reset(id: string, userId: number, actor: Actor): void {
    const eventId = this.#event.eventId;
    this.#database.db.transaction((tx) => {
      const quest = this.#require(id, tx);
      const member = tx
        .select({ userId: memberships.userId })
        .from(memberships)
        .where(and(eq(memberships.eventId, eventId), eq(memberships.userId, userId)))
        .get();
      if (member === undefined) throw new QuestError("user_not_found", "there is no such guest");
      for (const task of quest.stages.flatMap((stage) => stage.tasks)) {
        if (task.kind !== "collect") continue;
        tx.delete(worldCollectibleFinds)
          .where(
            and(
              eq(worldCollectibleFinds.eventId, eventId),
              eq(worldCollectibleFinds.userId, userId),
              eq(worldCollectibleFinds.mapId, task.map),
              eq(worldCollectibleFinds.objectName, task.object),
            ),
          )
          .run();
      }
      const resetAt = this.#now();
      tx.insert(questProgress)
        .values({
          eventId,
          userId,
          questId: id,
          completedAt: null,
          resetAt,
          stage: null,
          stageAt: null,
        })
        .onConflictDoUpdate({
          target: [questProgress.eventId, questProgress.userId, questProgress.questId],
          set: { completedAt: null, resetAt, stage: null, stageAt: null },
        })
        .run();
      // The achievement linked to the quest's completion is locked again (QST-07, ACH-06); the achievement of a set
      // whose items were deleted above stays unlocked (decision 18).
      const linked = tx
        .select({ id: achievements.id })
        .from(achievements)
        .where(
          and(
            eq(achievements.eventId, eventId),
            eq(achievements.triggerKind, "quest"),
            eq(achievements.triggerTarget, id),
          ),
        )
        .get();
      if (linked !== undefined) {
        tx.delete(achievementUnlocks)
          .where(
            and(
              eq(achievementUnlocks.eventId, eventId),
              eq(achievementUnlocks.userId, userId),
              eq(achievementUnlocks.achievementId, linked.id),
            ),
          )
          .run();
      }
      this.#event.audit(actor, "quest.reset", { user: userId, quest: id }, tx);
    });
  }
}
