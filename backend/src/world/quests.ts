// The rules of the quests (sw-architecture.md 3.10, QST-02, QST-06, QST-07), without the database: the current stage of
// each quest, the tasks of that stage the guest has done, the completion, and the collectibles of the stages that are
// not current yet, which the guest does not see.

/** One task of a quest: pick up a collectible or talk to an NPC, named by map id and object name (MAP-15, MAP-21). */
export interface QuestTask {
  kind: "collect" | "talk";
  map: string;
  object: string;
}

/** A stage of a quest: its tasks count in any order (QST-02). */
export interface QuestStage {
  tasks: QuestTask[];
}

/** A quest as the admin defined it. `start` is the NPC whose talk starts the quest, null for a quest that is active from the beginning. */
export interface QuestDefinition {
  id: string;
  start: { map: string; object: string } | null;
  stages: QuestStage[];
}

/** The talks of one guest to one NPC: the time of the first and of the last (QST-03). */
export interface TalkTimes {
  first: Date;
  last: Date;
}

/** What is stored of a quest for one guest (QST-02, QST-07): the completion and the time of the admin's last reset. */
export interface QuestRecord {
  completedAt: Date | null;
  resetAt: Date | null;
}

/** What the rules need to know about the world and the guest. Keys are `<map>/<object>`. */
export interface QuestFacts {
  /** Whether the active world has this collectible or NPC; a task whose object is gone is skipped. */
  exists(kind: QuestTask["kind"], key: string): boolean;
  /** The guest's finds with the time of the find. */
  finds: ReadonlyMap<string, Date>;
  /** The guest's talks. */
  talks: ReadonlyMap<string, TalkTimes>;
  /** What is stored of the guest's quests, by quest id. */
  records: ReadonlyMap<string, QuestRecord>;
}

export interface QuestState {
  id: string;
  /** False only for a quest with a start the guest has not talked to (since the last reset) yet. */
  started: boolean;
  /**
   * The guest's state in the quest, as the rows of the stage dialogues count it (QST-04): 0 is "not started" (a quest
   * with a start before its start talk, and a quest without a stage), 1 … n the current stage, n + 1 "complete".
   */
  stage: number;
  /** The number of stages of the quest. */
  stages: number;
  /** The tasks of the current stage that are done, and the number that count; 0 and 0 outside a stage. */
  done: number;
  total: number;
  complete: boolean;
  /** Whether the completion is stored (QST-02); a complete quest that is not stored yet is stored by the caller. */
  stored: boolean;
  /** When the quest was completed: the stored time, or the moment its last task was done. */
  completedAt: Date | undefined;
  /** The collectibles of the quest the guest does not see yet, as `<map>/<object>` (QST-06). */
  hidden: string[];
}

const keyOf = (map: string, object: string): string => `${map}/${object}`;

/** The later of two moments; undefined is "the beginning of time". */
const later = (a: Date | undefined, b: Date | undefined): Date | undefined =>
  a === undefined ? b : b === undefined || a >= b ? a : b;

/**
 * The moment a talk counts from `since` on (undefined: any talk counts): the first talk when it is not earlier, else
 * the last talk when that is not earlier. The talk table keeps only the first and the last time, so a talk between the
 * two is taken as the last one.
 */
function talkSince(talk: TalkTimes | undefined, since: Date | undefined): Date | undefined {
  if (talk === undefined) return undefined;
  if (since === undefined || talk.first >= since) return talk.first;
  return talk.last >= since ? talk.last : undefined;
}

/**
 * The state of one quest for one guest.
 *
 * - A stored completion stays (QST-02): the quest is complete and hides nothing, whatever the finds and talks say now.
 * - A task whose object is not in the world is skipped: it is neither done nor counted against the guest (decision of
 *   story 6.4a); a stage without a counting task is passed at once. A quest whose start NPC is gone is active from the
 *   beginning, so its items do not stay hidden for good. A quest without any counting task is never complete.
 * - The start talk is not a task. The first stage is current from the start talk on, or from the beginning in a quest
 *   without a start; each later stage from the moment the last task of the stage before was done.
 * - A find counts whenever it was made: a find earlier than its stage is done the moment the stage became current. A
 *   talk counts only from the moment its stage became current; in the first stage of a quest without a start, any talk.
 * - Talks before the admin's last reset of the quest count for nothing in it (QST-07); the reset deleted the finds.
 * - The collectibles of the stages after the current one are hidden, and those of every stage while a quest with a
 *   start is not started (QST-06).
 */
export function questState(quest: QuestDefinition, facts: QuestFacts): QuestState {
  const record = facts.records.get(quest.id);
  const resetAt = record?.resetAt ?? undefined;
  const stages = quest.stages.map((stage) =>
    stage.tasks.filter((task) => facts.exists(task.kind, keyOf(task.map, task.object))),
  );
  const collectiblesFrom = (index: number): string[] =>
    stages
      .slice(index)
      .flatMap((tasks) => tasks.filter((task) => task.kind === "collect"))
      .map((task) => keyOf(task.map, task.object));
  const base = { id: quest.id, stages: quest.stages.length, done: 0, total: 0 };

  if (record?.completedAt != null) {
    return {
      ...base,
      started: true,
      stage: quest.stages.length + 1,
      complete: true,
      stored: true,
      completedAt: record.completedAt,
      hidden: [],
    };
  }

  const start =
    quest.start !== null && facts.exists("talk", keyOf(quest.start.map, quest.start.object))
      ? keyOf(quest.start.map, quest.start.object)
      : null;
  const startedAt = start === null ? undefined : talkSince(facts.talks.get(start), resetAt);
  const started = start === null || startedAt !== undefined;
  const open = { ...base, started, complete: false, stored: false, completedAt: undefined };
  if (!started) return { ...open, stage: 0, hidden: collectiblesFrom(0) };
  if (stages.length === 0 || stages.every((tasks) => tasks.length === 0)) {
    // A draft (no stage) or a quest whose objects are all gone: nothing to do, nothing hidden that exists.
    return { ...open, stage: stages.length === 0 ? 0 : 1, hidden: [] };
  }

  // The moment the current stage became current; undefined is "from the beginning" (no start, no reset).
  let current = startedAt ?? resetAt;
  for (const [index, tasks] of stages.entries()) {
    const doneAt = tasks.map((task) => {
      const key = keyOf(task.map, task.object);
      if (task.kind === "collect") {
        const at = facts.finds.get(key);
        return at === undefined ? undefined : (later(at, current) ?? at);
      }
      return talkSince(facts.talks.get(key), current);
    });
    if (doneAt.some((at) => at === undefined)) {
      return {
        ...open,
        stage: index + 1,
        done: doneAt.filter((at) => at !== undefined).length,
        total: tasks.length,
        hidden: collectiblesFrom(index + 1),
      };
    }
    for (const at of doneAt) current = later(current, at);
  }
  return {
    ...base,
    started: true,
    stage: quest.stages.length + 1,
    complete: true,
    stored: false,
    completedAt: current ?? new Date(0),
    hidden: [],
  };
}

/** The states of all quests of the guest, in the order of the quests. */
export function questStates(quests: readonly QuestDefinition[], facts: QuestFacts): QuestState[] {
  return quests.map((quest) => questState(quest, facts));
}

/** The collectibles that at least one quest hides from the guest, as `<map>/<object>`. */
export function hiddenCollectibles(states: readonly QuestState[]): string[] {
  return [...new Set(states.flatMap((state) => state.hidden))];
}
