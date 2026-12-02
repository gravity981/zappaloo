import { describe, expect, it } from "vitest";
import {
  hiddenCollectibles,
  questState,
  type QuestDefinition,
  type QuestFacts,
  type TalkTimes,
} from "./quests.ts";

const at = (minute: number) => new Date(Date.UTC(2026, 11, 2, 12, minute));
const talk = (first: number, last = first): TalkTimes => ({ first: at(first), last: at(last) });

/** Facts of a world that has these objects; `finds` and `talks` are the guest's. */
function facts(
  input: {
    collect?: string[];
    talk?: string[];
    finds?: Record<string, number>;
    talks?: Record<string, TalkTimes>;
  } = {},
): QuestFacts {
  const objects = {
    collect: new Set(input.collect ?? ["garten/ring-1", "garten/ring-2"]),
    talk: new Set(input.talk ?? ["kirche/groom", "garten/gardener", "garten/cook"]),
  };
  return {
    exists: (kind, key) => objects[kind].has(key),
    finds: new Map(Object.entries(input.finds ?? {}).map(([key, minute]) => [key, at(minute)])),
    talks: new Map(Object.entries(input.talks ?? {})),
  };
}

/** The groom's quest of decision 6: his talk starts it, two rings, then back to him. */
const groomQuest: QuestDefinition = {
  id: "rings",
  start: { map: "kirche", object: "groom" },
  tasks: [
    { kind: "collect", map: "garten", object: "ring-1", afterOthers: false },
    { kind: "collect", map: "garten", object: "ring-2", afterOthers: false },
    { kind: "talk", map: "kirche", object: "groom", afterOthers: true },
  ],
};

/** "Talk to all the special NPCs": no start, no order. */
const talkQuest: QuestDefinition = {
  id: "special",
  start: null,
  tasks: [
    { kind: "talk", map: "garten", object: "gardener", afterOthers: false },
    { kind: "talk", map: "garten", object: "cook", afterOthers: false },
  ],
};

describe("the stage and completion of a quest (QST-02)", () => {
  it("[QST-02] tasks count in any order, and the quest is complete when all are done", () => {
    const state = (talks: Record<string, TalkTimes>) => questState(talkQuest, facts({ talks }));
    expect(state({})).toMatchObject({ stage: 0, total: 2, complete: false });
    expect(state({ "garten/cook": talk(1) })).toMatchObject({ stage: 1, complete: false });
    expect(state({ "garten/gardener": talk(1), "garten/cook": talk(2) })).toMatchObject({
      stage: 2,
      complete: true,
    });
  });

  it("[QST-02] a quest without a start counts talks and finds made before it existed", () => {
    // The guest talked at minute 1; the quest is created later, and the talk still counts.
    const quest: QuestDefinition = {
      id: "mixed",
      start: null,
      tasks: [
        { kind: "talk", map: "garten", object: "cook", afterOthers: false },
        { kind: "collect", map: "garten", object: "ring-1", afterOthers: false },
      ],
    };
    const state = questState(
      quest,
      facts({ talks: { "garten/cook": talk(1) }, finds: { "garten/ring-1": 0 } }),
    );
    expect(state).toMatchObject({ started: true, stage: 2, complete: true });
  });

  it("[QST-02] in a quest with a start a talk counts only from the start on, a find whenever it was made", () => {
    const quest: QuestDefinition = {
      id: "later",
      start: { map: "kirche", object: "groom" },
      tasks: [
        { kind: "talk", map: "garten", object: "cook", afterOthers: false },
        { kind: "collect", map: "garten", object: "ring-1", afterOthers: false },
      ],
    };
    // Talked to the cook (minute 1) and found a ring (minute 0) before the start talk (minute 5).
    const before = facts({
      talks: { "garten/cook": talk(1), "kirche/groom": talk(5) },
      finds: { "garten/ring-1": 0 },
    });
    expect(questState(quest, before)).toMatchObject({ stage: 2, total: 3, complete: false });
    // Talking to the cook again after the start counts.
    const again = facts({
      talks: { "garten/cook": talk(1, 7), "kirche/groom": talk(5) },
      finds: { "garten/ring-1": 0 },
    });
    expect(questState(quest, again)).toMatchObject({ stage: 3, complete: true });
  });

  it("[QST-02] a find made before the start does not move a quest off its stage 0", () => {
    const state = questState(groomQuest, facts({ finds: { "garten/ring-1": 0 } }));
    expect(state).toMatchObject({ started: false, stage: 0, complete: false });
  });

  it("[QST-02] a task marked 'after the others' counts only when done while the others are done", () => {
    const groom = (rings: Record<string, number>, groomTalk: TalkTimes) =>
      questState(groomQuest, facts({ finds: rings, talks: { "kirche/groom": groomTalk } }));
    const both = { "garten/ring-1": 10, "garten/ring-2": 12 };
    // Started at minute 5, no ring yet: stage 1 ("started").
    expect(groom({}, talk(5))).toMatchObject({ started: true, stage: 1 });
    expect(groom({ "garten/ring-1": 10 }, talk(5))).toMatchObject({ stage: 2 });
    // Both rings but no talk after them: stage 3, not complete.
    expect(groom(both, talk(5))).toMatchObject({ stage: 3, total: 4, complete: false });
    // A talk before the second ring does not bring the rings back; one after does.
    expect(groom(both, talk(5, 11))).toMatchObject({ stage: 3, complete: false });
    expect(groom(both, talk(5, 13))).toMatchObject({ stage: 4, complete: true });
  });

  it("[QST-02] the mark 'after the others' is ignored on a collectible, which counts whenever it was found", () => {
    const quest: QuestDefinition = {
      id: "marked",
      start: null,
      tasks: [
        { kind: "talk", map: "garten", object: "cook", afterOthers: false },
        { kind: "collect", map: "garten", object: "ring-1", afterOthers: true },
      ],
    };
    // The ring was found before the talk, which a mark on it would have refused for good.
    const state = questState(
      quest,
      facts({ talks: { "garten/cook": talk(5) }, finds: { "garten/ring-1": 1 } }),
    );
    expect(state).toMatchObject({ stage: 2, complete: true });
  });

  it("[QST-02] whether ring 1 or ring 2 is found first gives the same stage", () => {
    const one = questState(
      groomQuest,
      facts({ talks: { "kirche/groom": talk(5) }, finds: { "garten/ring-1": 8 } }),
    );
    const two = questState(
      groomQuest,
      facts({ talks: { "kirche/groom": talk(5) }, finds: { "garten/ring-2": 8 } }),
    );
    expect(one.stage).toBe(two.stage);
  });

  it("[QST-02] a task whose object is not in the world is skipped, not counted against the guest", () => {
    const world = facts({
      talk: ["garten/gardener"],
      talks: { "garten/gardener": talk(1) },
    });
    // The cook is gone: the quest is complete with the gardener alone.
    expect(questState(talkQuest, world)).toMatchObject({ stage: 1, total: 1, complete: true });
  });

  it("[QST-02] a quest without a counting task is never complete", () => {
    const empty = facts({ talk: [], collect: [] });
    expect(questState(talkQuest, empty)).toMatchObject({ total: 0, complete: false });
    expect(questState({ id: "none", start: null, tasks: [] }, facts())).toMatchObject({
      total: 0,
      complete: false,
    });
  });
});

describe("the collectibles of a quest that is not started (QST-06)", () => {
  it("[QST-06] hides the items of a quest with a start until the start talk is stored", () => {
    expect(questState(groomQuest, facts()).hidden).toEqual(["garten/ring-1", "garten/ring-2"]);
    const started = facts({ talks: { "kirche/groom": talk(5) } });
    expect(questState(groomQuest, started).hidden).toEqual([]);
  });

  it("[QST-06] hides nothing for a quest without a start, and nothing for a start that is gone", () => {
    expect(questState(talkQuest, facts()).hidden).toEqual([]);
    // The groom is not in the world: the quest is active from the beginning, the rings are not hidden for good.
    const state = questState(groomQuest, facts({ talk: ["garten/gardener"] }));
    expect(state).toMatchObject({ started: true, hidden: [] });
  });

  it("[QST-06] lists an item once even when two quests hide it", () => {
    const states = [questState(groomQuest, facts()), questState(groomQuest, facts())];
    expect(hiddenCollectibles(states)).toEqual(["garten/ring-1", "garten/ring-2"]);
  });
});
