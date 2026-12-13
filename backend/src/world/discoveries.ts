// The discovery log of a guest (GAME-59, story 7.3c), without the database: which quests and collectible sets are in
// the log, how far they are, and when each last changed.
import type { Discoveries, Discovery } from "@zappaloo/shared";
import { talkSince } from "./quests.ts";
import type { QuestDefinition, QuestFacts, QuestState } from "./quests.ts";

/** A quest as the log needs it: the rules' definition, its title and the hint of each stage (empty: none). */
export interface DiscoveryQuest {
  definition: QuestDefinition;
  title: string;
  hints: (string | null)[];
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
 * The entry of a quest, or undefined while it is not in the log (decision 5): a quest with a start once it is started,
 * a quest without one once a task of its first stage is done (QST-02: a find made before the quest existed counts). A
 * quest without a stage (a draft) is never in the log.
 */
function questEntry(
  quest: DiscoveryQuest,
  state: QuestState,
  facts: QuestFacts,
): Discovery | undefined {
  const { definition } = quest;
  if (definition.stages.length === 0) return undefined;
  const firstTaskDone = state.complete || state.stage >= 2 || (state.stage === 1 && state.done > 0);
  if (definition.start === null ? !firstTaskDone : !state.started) return undefined;

  let changedAt: Date | undefined;
  if (state.complete) {
    changedAt = state.completedAt;
  } else if (state.stage >= 2 || definition.start !== null) {
    // The moment the current stage became current: the start talk for the first stage of a quest with a start.
    changedAt = state.since;
  } else {
    // The first task of a quest without a start.
    changedAt = earliest(
      (definition.stages[0]?.tasks ?? []).flatMap((task) => {
        const key = keyOf(task.map, task.object);
        const at =
          task.kind === "collect"
            ? facts.finds.get(key)
            : talkSince(facts.talks.get(key), state.since);
        return at === undefined ? [] : [at];
      }),
    );
  }
  const stagesDone = state.complete ? state.stages : Math.max(state.stage - 1, 0);
  const hint = state.complete ? null : (quest.hints[state.stage - 1] ?? null);
  return {
    kind: "quest",
    id: definition.id,
    title: quest.title,
    hint: hint === null || hint === "" ? null : hint,
    stagesDone,
    stages: state.stages,
    complete: state.complete,
    icon: quest.icon,
    changedAt: (changedAt ?? new Date(0)).toISOString(),
  };
}

/** The entry of a set with at least one find; undefined before the first. */
function setEntry(set: DiscoverySet, facts: QuestFacts): Discovery | undefined {
  const times = set.items.flatMap((item) => {
    const at = facts.finds.get(item);
    return at === undefined ? [] : [at];
  });
  if (times.length === 0) return undefined;
  return {
    kind: "set",
    id: set.id,
    label: set.label,
    found: times.length,
    total: set.items.length,
    complete: times.length >= set.items.length,
    icon: set.icon,
    changedAt: (latest(times) ?? new Date(0)).toISOString(),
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
  const questEntries = quests.flatMap((quest, index): Discovery[] => {
    const state = states[index];
    const entry = state === undefined ? undefined : questEntry(quest, state, facts);
    return entry === undefined ? [] : [entry];
  });
  const setEntries = sets.flatMap((set): Discovery[] => {
    const entry = setEntry(set, facts);
    return entry === undefined ? [] : [entry];
  });
  const open = (entry: Discovery): boolean => !entry.complete;
  const discoverable =
    quests.filter((quest) => quest.definition.stages.length > 0).length + sets.length;
  return {
    entries: [
      ...questEntries.filter(open),
      ...setEntries.filter(open),
      ...questEntries.filter((entry) => !open(entry)),
      ...setEntries.filter((entry) => !open(entry)),
    ],
    hidden: discoverable - questEntries.length - setEntries.length,
  };
}
