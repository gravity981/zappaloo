// The discovery log of a guest (GAME-59, story 7.3c), without the database: which quests and collectible sets are in
// the log, how far they are, and when each last changed.
import type { Discoveries, Discovery } from "@zappaloo/shared";
import { talkSince } from "./quests.ts";
import type { QuestDefinition, QuestFacts, QuestState } from "./quests.ts";

/** A quest as the log needs it: the rules' definition (with the hint of each stage) and its title. */
export interface DiscoveryQuest {
  definition: QuestDefinition;
  title: string;
  /** The address of the quest's uploaded icon (QST-09), null without one. */
  icon: string | null;
}

/** A collectible set of the active world with all its items, as `<map>/<object>`. */
export interface DiscoverySet {
  id: string;
  label: string;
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
 * The entry of a quest, or undefined while it is not in the log (decision 5): a quest with a start once it is started,
 * a quest without one once the guest has done a counting task of it (QST-02: a find made before the quest existed
 * counts; a stage passed because its objects are gone is no progress of the guest). `changedAt` is the time of the
 * guest's own last change: the completion; else the moment the current stage became current (the start talk for the
 * first stage of a quest with a start); else, in the first stage of a quest without a start, its first task done. A
 * moment that is no action of the guest (the admin's reset) is replaced by the guest's latest task; an entry without
 * any time of the guest is not shown, so that it is never newer than what the guest has read (GAME-58).
 */
function questEntry(
  quest: DiscoveryQuest,
  state: QuestState,
  facts: QuestFacts,
): Discovery | undefined {
  const { definition } = quest;
  const record = facts.records.get(definition.id);
  const done = doneTaskTimes(definition, state, facts);
  const progressed =
    state.stored || (record?.stage != null && record.stageAt != null) || done.length > 0;
  if (definition.start === null ? !progressed : !state.started) return undefined;

  const resetAt = record?.resetAt ?? undefined;
  const byGuest = (at: Date | undefined): Date | undefined =>
    at === undefined || at.getTime() === resetAt?.getTime() ? undefined : at;
  let changedAt: Date | undefined;
  if (state.complete) {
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
  changedAt ??= latest(done);
  if (changedAt === undefined || changedAt.getTime() <= 0) return undefined;

  const stagesDone = state.complete ? state.stages : Math.max(state.stage - 1, 0);
  const hint = state.complete ? null : (definition.stages[state.stage - 1]?.hint ?? null);
  return {
    kind: "quest",
    id: definition.id,
    title: quest.title,
    hint: hint === null || hint === "" ? null : hint,
    stagesDone,
    stages: state.stages,
    complete: state.complete,
    icon: quest.icon,
    changedAt: changedAt.toISOString(),
  };
}

/** The entry of a set with at least one find; undefined before the first. `changedAt` is its latest find. */
function setEntry(set: DiscoverySet, facts: QuestFacts): Discovery | undefined {
  const times = set.items.flatMap((item) => {
    const at = facts.finds.get(item);
    return at === undefined ? [] : [at];
  });
  const changedAt = latest(times);
  if (changedAt === undefined) return undefined;
  return {
    kind: "set",
    id: set.id,
    label: set.label,
    found: times.length,
    total: set.items.length,
    complete: times.length >= set.items.length,
    icon: set.icon,
    changedAt: changedAt.toISOString(),
  };
}

/**
 * The log of one guest (GAME-59): open quests in the admin's order, open sets in the order of the world, then the
 * completed quests and the completed sets; and how many quests and sets are not in the log yet (decision 12). `states`
 * are the quests' states in the order of `quests`.
 */
export function discoveries(
  quests: readonly DiscoveryQuest[],
  states: readonly QuestState[],
  sets: readonly DiscoverySet[],
  facts: QuestFacts,
): Omit<Discoveries, "readAt"> {
  let counted = 0;
  const questEntries = quests.flatMap((quest, index): Discovery[] => {
    if (!discoverable(quest.definition, facts)) return [];
    counted += 1;
    const state = states[index];
    const entry = state === undefined ? undefined : questEntry(quest, state, facts);
    return entry === undefined ? [] : [entry];
  });
  const setEntries = sets.flatMap((set): Discovery[] => {
    const entry = setEntry(set, facts);
    return entry === undefined ? [] : [entry];
  });
  const open = (entry: Discovery): boolean => !entry.complete;
  return {
    entries: [
      ...questEntries.filter(open),
      ...setEntries.filter(open),
      ...questEntries.filter((entry) => !open(entry)),
      ...setEntries.filter((entry) => !open(entry)),
    ],
    hidden: counted + sets.length - questEntries.length - setEntries.length,
  };
}
