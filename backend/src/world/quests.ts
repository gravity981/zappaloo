// The rules of the quests (sw-architecture.md 3.10, QST-02, QST-06), without the database: which tasks a guest has done,
// the stage and the completion of each quest, and the collectibles a quest that is not started yet hides.

/** One task of a quest: pick up a collectible or talk to an NPC, named by map id and object name (MAP-15, MAP-21). */
export interface QuestTask {
  kind: "collect" | "talk";
  map: string;
  object: string;
  /**
   * "After the others": counts only when it is done while every task without the mark is done (QST-02). Only a talk can
   * carry it; the mark of a collectible is ignored, since a pickup cannot be repeated.
   */
  afterOthers: boolean;
}

/** A quest as the admin defined it. `start` is the NPC whose talk starts the quest, null for a quest that is active from the beginning. */
export interface QuestDefinition {
  id: string;
  start: { map: string; object: string } | null;
  tasks: QuestTask[];
}

/** The talks of one guest to one NPC: the time of the first and of the last (QST-03). */
export interface TalkTimes {
  first: Date;
  last: Date;
}

/** What the rules need to know about the world and the guest. Keys are `<map>/<object>`. */
export interface QuestFacts {
  /** Whether the active world has this collectible or NPC; a task whose object is gone is skipped. */
  exists(kind: QuestTask["kind"], key: string): boolean;
  /** The guest's finds with the time of the find. */
  finds: ReadonlyMap<string, Date>;
  /** The guest's talks. */
  talks: ReadonlyMap<string, TalkTimes>;
}

export interface QuestState {
  id: string;
  /** False only for a quest with a start the guest has not talked to yet. */
  started: boolean;
  /** The number of tasks done, the start talk included: 0 is "not started" for a quest with a start (decision 6, epic 6.4). */
  stage: number;
  /** The number of tasks that count (those whose object is in the world, the start talk included). */
  total: number;
  /** Every counting task is done; a quest without a counting task is never complete. */
  complete: boolean;
  /** The collectibles of the quest as `<map>/<object>`, hidden from the guest until it has started (QST-06). */
  hidden: string[];
}

const keyOf = (map: string, object: string): string => `${map}/${object}`;

/**
 * The state of one quest for one guest.
 *
 * - A task whose object is not in the world is skipped: it is neither done nor counted against the guest (decision of
 *   story 6.4a). The same holds for the start: a quest whose start NPC is gone is active from the beginning, so that
 *   its collectibles do not stay hidden for good.
 * - The start talk is the first task of a quest with a start. A talk counts only from the start on (the last talk is
 *   not earlier than the first talk to the start NPC); a find counts whenever it was made, but the stage stays 0
 *   until the quest has started.
 * - A task "after the others" is done when its own talk or find is not earlier than the moment the last task without
 *   the mark was done. For a talk, that moment is the first talk that counts; it is the last talk when the guest
 *   talked before and after the start, because the talk table keeps no more than the first and the last time.
 */
export function questState(quest: QuestDefinition, facts: QuestFacts): QuestState {
  const start =
    quest.start !== null && facts.exists("talk", keyOf(quest.start.map, quest.start.object))
      ? keyOf(quest.start.map, quest.start.object)
      : null;
  const startedAt = start === null ? undefined : facts.talks.get(start)?.first;
  const started = start === null || startedAt !== undefined;

  const tasks = quest.tasks
    .filter((task) => facts.exists(task.kind, keyOf(task.map, task.object)))
    .map((task) => (task.kind === "collect" ? { ...task, afterOthers: false } : task));
  const hidden =
    start !== null && !started
      ? quest.tasks
          .filter(
            (task) =>
              task.kind === "collect" && facts.exists("collect", keyOf(task.map, task.object)),
          )
          .map((task) => keyOf(task.map, task.object))
      : [];

  /** When the task was done and the last time that counts for it; undefined: not done. */
  const doneAt = (task: QuestTask): { since: Date; last: Date } | undefined => {
    const key = keyOf(task.map, task.object);
    if (task.kind === "collect") {
      const at = facts.finds.get(key);
      return at === undefined ? undefined : { since: at, last: at };
    }
    const talk = facts.talks.get(key);
    if (talk === undefined) return undefined;
    if (start === null) return { since: talk.first, last: talk.last };
    if (startedAt === undefined) return undefined;
    if (talk.first >= startedAt) return { since: talk.first, last: talk.last };
    return talk.last >= startedAt ? { since: talk.last, last: talk.last } : undefined;
  };

  // The moment every task without the mark was done, or undefined while one is open. The start talk is such a task.
  const plain = tasks.filter((task) => !task.afterOthers).map(doneAt);
  let others: Date | undefined = startedAt ?? new Date(0);
  for (const done of plain) {
    if (done === undefined) {
      others = undefined;
      break;
    }
    if (done.since > others) others = done.since;
  }

  // Stage 0 is "not started": finds made before the quest started do not move a quest with a start off it.
  let stage = 0;
  if (started) {
    stage = start === null ? 0 : 1;
    stage += plain.filter((done) => done !== undefined).length;
    for (const task of tasks.filter((candidate) => candidate.afterOthers)) {
      const done = doneAt(task);
      if (done !== undefined && others !== undefined && done.last >= others) stage += 1;
    }
  }
  const total = tasks.length + (start === null ? 0 : 1);
  return {
    id: quest.id,
    started,
    stage,
    total,
    complete: total > 0 && stage === total,
    hidden,
  };
}

/** The states of all quests of the guest, in the order of the quests. */
export function questStates(quests: readonly QuestDefinition[], facts: QuestFacts): QuestState[] {
  return quests.map((quest) => questState(quest, facts));
}

/** The collectibles that at least one quest the guest has not started hides, as `<map>/<object>`. */
export function hiddenCollectibles(states: readonly QuestState[]): string[] {
  return [...new Set(states.flatMap((state) => state.hidden))];
}
