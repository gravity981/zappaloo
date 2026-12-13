// The discovery log of a guest (GAME-59, stories 7.3c and 7.4b - 7.4e), without the database: which quests and
// collectible sets are in the log, how far they are, and when each last changed.
import type { Discoveries, Discovery } from "@zappaloo/shared";
import { talkSince } from "./quests.ts";
import type { QuestDefinition, QuestFacts, QuestState } from "./quests.ts";

/** A quest as the log needs it: the rules' definition (with the hint of each stage) and its title. */
export interface DiscoveryQuest {
  definition: QuestDefinition;
  title: string;
  /** The start hint of the quest (QST-10), null or empty: none. */
  startHint?: string | null;
  /** The address of the quest's uploaded icon (QST-09), null without one. */
  icon: string | null;
}

/** A collectible set of the active world with all its items, as `<map>/<object>`. */
export interface DiscoverySet {
  id: string;
  /** The set's title: the admin's (MAP-40), else the package's label. */
  label: string;
  /** The admin's hint (MAP-41), null or empty: none. */
  hint?: string | null;
  /** False for a set left out of the discoveries (MAP-42); undefined is true. */
  shown?: boolean;
  items: string[];
  /** The address of the set's uploaded icon (MAP-39, not the package's), null without one. */
  icon: string | null;
}

const keyOf = (map: string, object: string): string => `${map}/${object}`;

const latest = (times: Date[]): Date | undefined =>
  times.length === 0 ? undefined : new Date(Math.max(...times.map((time) => time.getTime())));
const earliest = (times: Date[]): Date | undefined =>
  times.length === 0 ? undefined : new Date(Math.min(...times.map((time) => time.getTime())));

/**
 * Whether a quest is something to discover in the active world: it has a stage with a task whose object exists, and,
 * with a start, its start NPC exists. Any other quest (a draft, a quest whose objects are all gone, a quest whose start
 * NPC is gone) is not in the log and not counted as hidden.
 */
function discoverable(definition: QuestDefinition, facts: QuestFacts): boolean {
  if (definition.start !== null) {
    if (!facts.exists("talk", keyOf(definition.start.map, definition.start.object))) return false;
  }
  return definition.stages.some((stage) =>
    stage.tasks.some((task) => facts.exists(task.kind, keyOf(task.map, task.object))),
  );
}

/**
 * The times of the counting tasks the guest has done in the stages up to the current one (all of them when complete):
 * a task whose object is in the world, found, or talked to after the admin's last reset (QST-07). A stage that is
 * passed because all its objects are gone adds nothing.
 */
function doneTaskTimes(definition: QuestDefinition, state: QuestState, facts: QuestFacts): Date[] {
  const resetAt = facts.records.get(definition.id)?.resetAt ?? undefined;
  const upTo = state.complete ? definition.stages.length : state.stage;
  return definition.stages.slice(0, upTo).flatMap((stage) =>
    stage.tasks.flatMap((task) => {
      const key = keyOf(task.map, task.object);
      if (!facts.exists(task.kind, key)) return [];
      const at =
        task.kind === "collect" ? facts.finds.get(key) : talkSince(facts.talks.get(key), resetAt);
      return at === undefined ? [] : [at];
    }),
  );
}

/**
 * The tasks of the quest's current stage that are done and that count (QST-02), for the bar of the log (GAME-59) and
 * the toast of a set left out (GAME-60). A complete quest gives the counting tasks of its last stage with any, all
 * done. Null (no bar) for a quest with a start that is not started: its first stage stays secret until the start talk.
 */
export function questTasks(
  definition: QuestDefinition,
  state: QuestState,
  facts: QuestFacts,
): { done: number; total: number } | null {
  if (state.complete) {
    for (const stage of definition.stages.toReversed()) {
      const total = stage.tasks.filter((task) =>
        facts.exists(task.kind, keyOf(task.map, task.object)),
      ).length;
      if (total > 0) return { done: total, total };
    }
    return { done: 0, total: 0 };
  }
  if (!state.started) return null;
  return { done: state.done, total: state.total };
}

/**
 * The entry of a quest (GAME-59). The quest has progress once it is started if it has a start, once the guest has done
 * a counting task of it if it has none (QST-02: a find made before the quest existed counts; a stage passed because its
 * objects are gone is no progress of the guest). `changedAt` is the time of the guest's own last change: the
 * completion; else the moment the current stage became current (the start talk for the first stage of a quest with a
 * start); else, in the first stage of a quest without a start, its first task done. A moment that is no action of the
 * guest (the admin's reset) is replaced by the guest's latest task; a quest without any time of the guest counts as
 * without progress, so that its diamond is never newer than what the guest has read (GAME-58).
 */
function questEntry(quest: DiscoveryQuest, state: QuestState, facts: QuestFacts): Discovery {
  const { definition } = quest;
  const record = facts.records.get(definition.id);
  const done = doneTaskTimes(definition, state, facts);
  const progressed =
    state.stored || (record?.stage != null && record.stageAt != null) || done.length > 0;

  const resetAt = record?.resetAt ?? undefined;
  const byGuest = (at: Date | undefined): Date | undefined =>
    at === undefined || at.getTime() === resetAt?.getTime() ? undefined : at;
  const guestStarted = definition.start === null ? progressed : state.started;
  let changedAt: Date | undefined;
  if (!guestStarted) {
    changedAt = undefined;
  } else if (state.complete) {
    changedAt = state.completedAt;
  } else if (state.stage >= 2 || definition.start !== null) {
    changedAt = byGuest(state.since);
  } else {
    // The first task of a quest without a start.
    changedAt = earliest(
      (definition.stages[0]?.tasks ?? []).flatMap((task) => {
        const key = keyOf(task.map, task.object);
        if (!facts.exists(task.kind, key)) return [];
        const at =
          task.kind === "collect"
            ? facts.finds.get(key)
            : talkSince(facts.talks.get(key), state.since);
        return at === undefined ? [] : [at];
      }),
    );
  }
  if (guestStarted) changedAt ??= latest(done);
  const hasProgress = guestStarted && changedAt !== undefined && changedAt.getTime() > 0;

  const tasks = questTasks(definition, state, facts);
  const stageHint = definition.stages[state.stage - 1]?.hint ?? null;
  const hint = state.complete ? null : hasProgress ? stageHint : (quest.startHint ?? null);
  return {
    kind: "quest",
    id: definition.id,
    title: quest.title,
    hint: hint === null || hint === "" ? null : hint,
    tasksDone: tasks?.done ?? 0,
    tasks: tasks?.total ?? null,
    progress: hasProgress,
    complete: state.complete,
    icon: quest.icon,
    changedAt: hasProgress && changedAt !== undefined ? changedAt.toISOString() : null,
  };
}

/** The entry of a set; without a find it has no progress and no `changedAt`, which is its latest find otherwise. */
function setEntry(set: DiscoverySet, facts: QuestFacts): Discovery {
  const times = set.items.flatMap((item) => {
    const at = facts.finds.get(item);
    return at === undefined ? [] : [at];
  });
  const changedAt = latest(times);
  const complete = times.length >= set.items.length;
  const hint = complete ? null : (set.hint ?? null);
  return {
    kind: "set",
    id: set.id,
    label: set.label,
    hint: hint === null || hint === "" ? null : hint,
    found: times.length,
    total: set.items.length,
    progress: changedAt !== undefined,
    complete,
    icon: set.icon,
    changedAt: changedAt?.toISOString() ?? null,
  };
}

/**
 * The log of one guest (GAME-59): every quest that can be done (not the drafts, not those whose objects are gone, not
 * a quest with a start whose start NPC is gone) and every set that is shown (MAP-42), in three groups: with progress,
 * without progress, completed; in each the quests in the admin's order, then the sets in the order of the world.
 * `states` are the quests' states in the order of `quests`.
 */
export function discoveries(
  quests: readonly DiscoveryQuest[],
  states: readonly QuestState[],
  sets: readonly DiscoverySet[],
  facts: QuestFacts,
): Omit<Discoveries, "readAt"> {
  const questEntries = quests.flatMap((quest, index): Discovery[] => {
    const state = states[index];
    if (state === undefined || !discoverable(quest.definition, facts)) return [];
    return [questEntry(quest, state, facts)];
  });
  const setEntries = sets
    .filter((set) => set.shown !== false)
    .map((set): Discovery => setEntry(set, facts));
  const all = [...questEntries, ...setEntries];
  const group = (wanted: (entry: Discovery) => boolean): Discovery[] => all.filter(wanted);
  return {
    entries: [
      ...group((entry) => !entry.complete && entry.progress),
      ...group((entry) => !entry.complete && !entry.progress),
      ...group((entry) => entry.complete),
    ],
  };
}
