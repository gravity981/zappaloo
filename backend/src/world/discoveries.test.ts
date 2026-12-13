// The discovery log without the database (GAME-58, GAME-59, story 7.3c): which entries the log has, how many are hidden,
// and when each changed, from fixed facts.
import { describe, expect, it } from "vitest";
import type { Discovery } from "@zappaloo/shared";
import { discoveries } from "./discoveries.ts";
import type { DiscoveryQuest, DiscoverySet } from "./discoveries.ts";
import { questStates } from "./quests.ts";
import type { QuestDefinition, QuestFacts, QuestRecord, TalkTimes } from "./quests.ts";

const at = (minute: number): Date => new Date(Date.UTC(2026, 11, 13, 12, minute));
const iso = (minute: number): string => at(minute).toISOString();

const WORLD = {
  collect: new Set(["garten/ring-1", "garten/ring-2", "garten/ring-3"]),
  talk: new Set(["kirche/kuester", "garten/gaertner"]),
};

function facts(
  options: {
    finds?: Record<string, number>;
    talks?: Record<string, [number, number]>;
    records?: Record<string, QuestRecord>;
  } = {},
): QuestFacts {
  return {
    exists: (kind, key) => WORLD[kind].has(key),
    finds: new Map(Object.entries(options.finds ?? {}).map(([key, minute]) => [key, at(minute)])),
    talks: new Map(
      Object.entries(options.talks ?? {}).map(([key, [first, last]]): [string, TalkTimes] => [
        key,
        { first: at(first), last: at(last) },
      ]),
    ),
    records: new Map(Object.entries(options.records ?? {})),
  };
}

const collect = (object: string) => ({ kind: "collect" as const, map: "garten", object });
const talk = (map: string, object: string) => ({ kind: "talk" as const, map, object });

/** A quest with a start (the sexton): stage 1 ring-1, stage 2 the gardener. */
const started: QuestDefinition = {
  id: "started",
  start: { map: "kirche", object: "kuester" },
  stages: [
    { hint: "Suche den Ring", tasks: [collect("ring-1")] },
    { hint: "", tasks: [talk("garten", "gaertner")] },
  ],
};
/** A quest without a start: stage 1 ring-2 and the gardener, stage 2 ring-3. */
const open: QuestDefinition = {
  id: "open",
  start: null,
  stages: [
    { hint: "Im Garten", tasks: [collect("ring-2"), talk("garten", "gaertner")] },
    { hint: null, tasks: [collect("ring-3")] },
  ],
};
const set: DiscoverySet = {
  id: "ringe",
  label: "Ringe",
  items: ["garten/ring-1", "garten/ring-2", "garten/ring-3"],
  icon: null,
};

const quest = (definition: QuestDefinition): DiscoveryQuest => ({
  definition,
  title: definition.id,
  icon: null,
});

function log(definitions: QuestDefinition[], given: QuestFacts, sets: DiscoverySet[] = []) {
  return discoveries(definitions.map(quest), questStates(definitions, given), sets, given);
}

const entry = (entries: Discovery[], id: string): Discovery | undefined =>
  entries.find((candidate) => candidate.id === id);
const changed = (entries: Discovery[], id: string): number =>
  new Date(entry(entries, id)?.changedAt ?? 0).getTime();

describe("when an entry of the log changed (GAME-58, GAME-59)", () => {
  it("[GAME-58][GAME-59] a quest with a start changed at the start talk, while its first stage is current", () => {
    const { entries } = log([started], facts({ talks: { "kirche/kuester": [5, 5] } }));
    expect(entry(entries, "started")).toMatchObject({
      stagesDone: 0,
      hint: "Suche den Ring",
      changedAt: iso(5),
    });
  });

  it("[GAME-58][GAME-59] a stage moving on is a change: the moment the new stage became current, later than the start", () => {
    const given = facts({ talks: { "kirche/kuester": [5, 5] }, finds: { "garten/ring-1": 9 } });
    const { entries } = log([started], given);
    expect(entry(entries, "started")).toMatchObject({ stagesDone: 1, changedAt: iso(9) });
    // Strictly later than the start talk, which an older log showed.
    expect(changed(entries, "started")).toBeGreaterThan(at(5).getTime());
  });

  it("[GAME-58][GAME-59] the completion is a change: the moment of the last task, later than the stage before", () => {
    const given = facts({
      talks: { "kirche/kuester": [5, 5], "garten/gaertner": [12, 12] },
      finds: { "garten/ring-1": 9 },
    });
    const { entries } = log([started], given);
    expect(entry(entries, "started")).toMatchObject({ complete: true, changedAt: iso(12) });
    expect(changed(entries, "started")).toBeGreaterThan(at(9).getTime());
  });

  it("[GAME-58][GAME-59] a quest without a start keeps the time of its first task while further tasks of the stage are done", () => {
    const three: QuestDefinition = {
      id: "three",
      start: null,
      stages: [
        { hint: "", tasks: [collect("ring-2"), collect("ring-3"), talk("garten", "gaertner")] },
      ],
    };
    const first = log([three], facts({ finds: { "garten/ring-2": 3 } })).entries;
    expect(entry(first, "three")).toMatchObject({ stagesDone: 0, changedAt: iso(3) });
    // A second task of the same stage is no change.
    const second = log(
      [three],
      facts({ finds: { "garten/ring-2": 3, "garten/ring-3": 6 } }),
    ).entries;
    expect(entry(second, "three")).toMatchObject({ stagesDone: 0, changedAt: iso(3) });
    // The stage moving on is: the moment of its last task.
    const done = log(
      [open],
      facts({ finds: { "garten/ring-2": 3 }, talks: { "garten/gaertner": [6, 6] } }),
    ).entries;
    expect(entry(done, "open")).toMatchObject({ stagesDone: 1, changedAt: iso(6) });
    expect(changed(done, "open")).toBeGreaterThan(changed(first, "three"));
  });

  it("[GAME-58][GAME-59] a set changed at its latest find, strictly later than the find before", () => {
    const one = log([], facts({ finds: { "garten/ring-1": 4 } }), [set]).entries;
    const two = log([], facts({ finds: { "garten/ring-1": 4, "garten/ring-3": 8 } }), [
      set,
    ]).entries;
    expect(entry(one, "ringe")).toMatchObject({ found: 1, total: 3, changedAt: iso(4) });
    expect(entry(two, "ringe")).toMatchObject({ found: 2, changedAt: iso(8) });
    expect(changed(two, "ringe")).toBeGreaterThan(changed(one, "ringe"));
  });

  it("[GAME-58][GAME-59] the admin's reset does not move changedAt forward to the time of the reset", () => {
    // A find made before the reset counts (a find counts whenever it was made); the stage after it became current at
    // the reset, which is no action of the guest: the entry keeps the time of the guest's find.
    const twoStages: QuestDefinition = {
      id: "two",
      start: null,
      stages: [
        { hint: "", tasks: [collect("ring-2")] },
        { hint: "", tasks: [collect("ring-3")] },
      ],
    };
    const given = facts({
      finds: { "garten/ring-2": 2 },
      records: { two: { completedAt: null, resetAt: at(15) } },
    });
    const { entries } = log([twoStages], given);
    expect(entry(entries, "two")).toMatchObject({ stagesDone: 1, changedAt: iso(2) });
    expect(changed(entries, "two")).toBeLessThan(at(15).getTime());
  });
});

describe("what is in the log and what is hidden (GAME-59)", () => {
  it("[GAME-59] a quest whose objects are all gone is not in the log and not counted as hidden", () => {
    const gone: QuestDefinition = {
      id: "gone",
      start: null,
      stages: [{ hint: "", tasks: [collect("weg-1")] }],
    };
    const result = log([gone, open], facts({ finds: { "garten/weg-1": 1 } }));
    expect(result.entries).toEqual([]);
    expect(result.hidden).toBe(1);
  });

  it("[GAME-59] a quest with a start whose start NPC is gone is not in the log and not counted", () => {
    const noStart: QuestDefinition = {
      ...started,
      id: "lost",
      start: { map: "kirche", object: "weg" },
    };
    const result = log([noStart], facts({ finds: { "garten/ring-1": 2 } }));
    expect(result.entries).toEqual([]);
    expect(result.hidden).toBe(0);
  });

  it("[GAME-59] a first stage passed because its objects are gone is no progress: the quest stays hidden until a real task is done", () => {
    const passed: QuestDefinition = {
      id: "passed",
      start: null,
      stages: [
        { hint: "", tasks: [collect("weg-1")] },
        { hint: "Der Ring", tasks: [collect("ring-1"), collect("ring-3")] },
      ],
    };
    const before = log([passed], facts());
    expect(before.entries).toEqual([]);
    expect(before.hidden).toBe(1);
    const after = log([passed], facts({ finds: { "garten/ring-1": 7 } }));
    expect(entry(after.entries, "passed")).toMatchObject({
      stagesDone: 1,
      hint: "Der Ring",
      changedAt: iso(7),
    });
    expect(after.hidden).toBe(0);
  });

  it("[GAME-59] an entry without any time of the guest is not shown, never with the time 1970", () => {
    // A quest whose first counting task is a talk, done only before the reset: no progress, no entry.
    const given = facts({
      talks: { "garten/gaertner": [1, 1] },
      records: { open: { completedAt: null, resetAt: at(15) } },
    });
    const result = log([open], given);
    expect(result.entries).toEqual([]);
    expect(result.hidden).toBe(1);
  });

  it("[GAME-59] a draft quest is not in the log and not counted as hidden; the hint comes from the stage of the definition", () => {
    const draft: QuestDefinition = { id: "draft", start: null, stages: [] };
    const result = log([draft, open], facts({ finds: { "garten/ring-2": 3 } }), [set]);
    expect(result.entries.map((candidate) => candidate.id)).toEqual(["open", "ringe"]);
    expect(entry(result.entries, "open")).toMatchObject({ hint: "Im Garten" });
    expect(result.hidden).toBe(0);
  });
});
