import { describe, expect, it } from "vitest";
import {
  hiddenCollectibles,
  npcDialogues,
  questState,
  questStates,
  type QuestDefinition,
  type QuestFacts,
  type QuestRecord,
  type TalkTimes,
} from "./quests.ts";

const at = (minute: number) => new Date(Date.UTC(2026, 11, 2, 12, minute));
const talk = (first: number, last = first): TalkTimes => ({ first: at(first), last: at(last) });

/** Facts of a world that has these objects; `finds`, `talks` and `records` are the guest's. */
function facts(
  input: {
    collect?: string[];
    talk?: string[];
    finds?: Record<string, number>;
    talks?: Record<string, TalkTimes>;
    records?: Record<
      string,
      { completed?: number; reset?: number; stage?: number; stageAt?: number }
    >;
  } = {},
): QuestFacts {
  const objects = {
    collect: new Set(input.collect ?? ["garten/ring-1", "garten/ring-2", "garten/ring-3"]),
    talk: new Set(input.talk ?? ["kirche/groom", "garten/gardener", "garten/cook"]),
  };
  return {
    exists: (kind, key) => objects[kind].has(key),
    finds: new Map(Object.entries(input.finds ?? {}).map(([key, minute]) => [key, at(minute)])),
    talks: new Map(Object.entries(input.talks ?? {})),
    records: new Map(
      Object.entries(input.records ?? {}).map(([id, record]): [string, QuestRecord] => [
        id,
        {
          completedAt: record.completed === undefined ? null : at(record.completed),
          resetAt: record.reset === undefined ? null : at(record.reset),
          stage: record.stage ?? null,
          stageAt: record.stageAt === undefined ? null : at(record.stageAt),
        },
      ]),
    ),
  };
}

const ring = (object: string) => ({ kind: "collect" as const, map: "garten", object });
const talkTo = (map: string, object: string) => ({ kind: "talk" as const, map, object });

/** The groom's quest of decision 6: his talk starts it, stage 1 the two rings, stage 2 back to him. */
const groomQuest: QuestDefinition = {
  id: "rings",
  start: { map: "kirche", object: "groom" },
  stages: [{ tasks: [ring("ring-1"), ring("ring-2")] }, { tasks: [talkTo("kirche", "groom")] }],
};

/** "Talk to all the special NPCs": no start, one stage. */
const talkQuest: QuestDefinition = {
  id: "special",
  start: null,
  stages: [{ tasks: [talkTo("garten", "gardener"), talkTo("garten", "cook")] }],
};

describe("the stages and completion of a quest (QST-02)", () => {
  it("[QST-02] the tasks of a stage count in any order, and the quest is complete when its last stage is done", () => {
    const state = (talks: Record<string, TalkTimes>) => questState(talkQuest, facts({ talks }));
    expect(state({})).toMatchObject({ stage: 1, done: 0, total: 2, complete: false });
    expect(state({ "garten/cook": talk(1) })).toMatchObject({ stage: 1, done: 1, total: 2 });
    expect(state({ "garten/gardener": talk(1), "garten/cook": talk(2) })).toMatchObject({
      stage: 2,
      stages: 1,
      complete: true,
      stored: false,
      completedAt: at(2),
    });
  });

  it("[QST-02] the next stage becomes current when every task of the stage before is done", () => {
    const state = (input: Parameters<typeof facts>[0]) => questState(groomQuest, facts(input));
    const started = { "kirche/groom": talk(1) };
    expect(state({ talks: started })).toMatchObject({ stage: 1, done: 0, total: 2 });
    expect(state({ talks: started, finds: { "garten/ring-2": 2 } })).toMatchObject({
      stage: 1,
      done: 1,
    });
    // Both rings: stage 2 is current from the second find on; the start talk before it does not count for it.
    expect(
      state({ talks: started, finds: { "garten/ring-1": 2, "garten/ring-2": 3 } }),
    ).toMatchObject({ stage: 2, done: 0, total: 1, complete: false });
    expect(
      state({
        talks: { "kirche/groom": talk(1, 4) },
        finds: { "garten/ring-1": 2, "garten/ring-2": 3 },
      }),
    ).toMatchObject({ stage: 3, complete: true, completedAt: at(4) });
  });

  it("[QST-02] a talk counts only from the moment its stage became current, a find whenever it was made", () => {
    const quest: QuestDefinition = {
      id: "two",
      start: null,
      stages: [{ tasks: [ring("ring-1")] }, { tasks: [talkTo("garten", "cook"), ring("ring-2")] }],
    };
    const state = (input: Parameters<typeof facts>[0]) => questState(quest, facts(input));
    // The cook was talked to before stage 2 became current (the find of ring 1 at minute 5): it does not count.
    expect(
      state({
        finds: { "garten/ring-1": 5, "garten/ring-2": 1 },
        talks: { "garten/cook": talk(2) },
      }),
    ).toMatchObject({ stage: 2, done: 1, total: 2 });
    // A later talk counts; ring 2, found before the stage, counts as well.
    expect(
      state({
        finds: { "garten/ring-1": 5, "garten/ring-2": 1 },
        talks: { "garten/cook": talk(2, 6) },
      }),
    ).toMatchObject({ complete: true, completedAt: at(6) });
  });

  it("[QST-02] a quest without a start counts talks and finds made before it existed for its first stage", () => {
    const state = questState(
      talkQuest,
      facts({ talks: { "garten/gardener": talk(0), "garten/cook": talk(0) } }),
    );
    expect(state).toMatchObject({ started: true, complete: true });
  });

  it("[QST-02] in a quest with a start, a talk counts only from the start on", () => {
    const quest: QuestDefinition = {
      id: "greet",
      start: { map: "kirche", object: "groom" },
      stages: [{ tasks: [talkTo("garten", "cook")] }],
    };
    const state = (talks: Record<string, TalkTimes>) => questState(quest, facts({ talks }));
    expect(state({ "garten/cook": talk(1) })).toMatchObject({ started: false, stage: 0 });
    expect(state({ "garten/cook": talk(1), "kirche/groom": talk(2) })).toMatchObject({
      stage: 1,
      done: 0,
    });
    expect(state({ "garten/cook": talk(1, 3), "kirche/groom": talk(2) })).toMatchObject({
      complete: true,
      completedAt: at(3),
    });
  });

  it("[QST-02] finds made before the start do not move a quest off 'not started'", () => {
    const state = questState(
      groomQuest,
      facts({ finds: { "garten/ring-1": 1, "garten/ring-2": 2 } }),
    );
    expect(state).toMatchObject({ started: false, stage: 0, complete: false });
  });

  it("[QST-02] whether ring 1 or ring 2 is found first gives the same stage", () => {
    const talks = { "kirche/groom": talk(1) };
    const one = questState(groomQuest, facts({ talks, finds: { "garten/ring-1": 2 } }));
    const two = questState(groomQuest, facts({ talks, finds: { "garten/ring-2": 2 } }));
    expect(one.stage).toBe(two.stage);
    expect(one.done).toBe(two.done);
  });

  it("[QST-02] a task whose object is not in the world is skipped, and a stage without one is passed", () => {
    const quest: QuestDefinition = {
      id: "gone",
      start: null,
      stages: [{ tasks: [ring("ring-9")] }, { tasks: [ring("ring-1"), ring("ring-8")] }],
    };
    expect(questState(quest, facts())).toMatchObject({ stage: 2, done: 0, total: 1 });
    expect(questState(quest, facts({ finds: { "garten/ring-1": 1 } }))).toMatchObject({
      complete: true,
    });
  });

  it("[QST-02] a quest without a counting task, or without a stage, is never complete", () => {
    const gone: QuestDefinition = {
      id: "gone",
      start: null,
      stages: [{ tasks: [ring("ring-9")] }],
    };
    expect(questState(gone, facts())).toMatchObject({ stage: 1, complete: false, hidden: [] });
    const draft: QuestDefinition = { id: "draft", start: null, stages: [] };
    expect(questState(draft, facts())).toMatchObject({ stage: 0, complete: false });
  });

  it("[QST-02] a stored completion stays, also when the finds are gone", () => {
    const state = questState(groomQuest, facts({ records: { rings: { completed: 7 } } }));
    expect(state).toMatchObject({
      started: true,
      stage: 3,
      complete: true,
      stored: true,
      completedAt: at(7),
      hidden: [],
    });
  });
});

describe("the reset of a quest (QST-07)", () => {
  it("[QST-07] talks before the reset no longer count, and a quest with a start is not started again", () => {
    const talks = { "kirche/groom": talk(1) };
    const reset = { rings: { reset: 5 } };
    expect(questState(groomQuest, facts({ talks, records: reset }))).toMatchObject({
      started: false,
      stage: 0,
      hidden: ["garten/ring-1", "garten/ring-2"],
    });
    expect(
      questState(groomQuest, facts({ talks: { "kirche/groom": talk(1, 6) }, records: reset })),
    ).toMatchObject({ started: true, stage: 1 });
  });

  it("[QST-07] in a quest without a start, the first stage counts only talks after the reset", () => {
    const talks = { "garten/gardener": talk(1), "garten/cook": talk(2, 8) };
    expect(
      questState(talkQuest, facts({ talks, records: { special: { reset: 5 } } })),
    ).toMatchObject({ stage: 1, done: 1 });
    // The reset of another quest changes nothing here.
    expect(questState(talkQuest, facts({ talks, records: { rings: { reset: 5 } } }))).toMatchObject(
      {
        complete: true,
      },
    );
  });
});

describe("the collectibles a quest hides (QST-06)", () => {
  it("[QST-06] hides the items of every stage of a quest with a start until the start talk is stored", () => {
    const quest: QuestDefinition = {
      ...groomQuest,
      stages: [...groomQuest.stages, { tasks: [ring("ring-3")] }],
    };
    expect(questState(quest, facts()).hidden).toEqual([
      "garten/ring-1",
      "garten/ring-2",
      "garten/ring-3",
    ]);
    expect(questState(quest, facts({ talks: { "kirche/groom": talk(1) } })).hidden).toEqual([
      "garten/ring-3",
    ]);
  });

  it("[QST-06] hides the items of the later stages until their stage is current", () => {
    const quest: QuestDefinition = {
      id: "later",
      start: null,
      stages: [{ tasks: [ring("ring-1")] }, { tasks: [ring("ring-2")] }],
    };
    expect(questState(quest, facts()).hidden).toEqual(["garten/ring-2"]);
    expect(questState(quest, facts({ finds: { "garten/ring-1": 1 } })).hidden).toEqual([]);
  });

  it("[QST-06] hides nothing of the first stage for a quest without a start, nor for a start that is gone", () => {
    const gone = { ...groomQuest, start: { map: "kirche", object: "nobody" } };
    expect(questState(talkQuest, facts()).hidden).toEqual([]);
    expect(questState(gone, facts()).hidden).toEqual([]);
  });

  it("[QST-06] lists an item once even when two quests hide it", () => {
    const states = [groomQuest, { ...groomQuest, id: "copy" }].map((quest) =>
      questState(quest, facts()),
    );
    expect(hiddenCollectibles(states)).toEqual(["garten/ring-1", "garten/ring-2"]);
  });
});

describe("the stage reached is stored and never goes back (QST-02, decision 16)", () => {
  it("[QST-02] a new talk to the NPC of an earlier stage does not move the guest back", () => {
    const quest: QuestDefinition = {
      id: "two",
      start: null,
      stages: [{ tasks: [talkTo("garten", "cook")] }, { tasks: [ring("ring-1")] }],
    };
    // The cook was talked to at minute 1, so stage 2 is current since then and stored; the cook is talked to again.
    const stored = { two: { stage: 2, stageAt: 1 } };
    const state = questState(
      quest,
      facts({ talks: { "garten/cook": talk(1, 9) }, records: stored }),
    );
    expect(state).toMatchObject({ stage: 2, done: 0, total: 1, since: at(1) });
    // Without the stored stage the rules start at stage 1 and find it done again; with it nothing is redone.
    expect(state.hidden).toEqual([]);
  });

  it("[QST-02] a stored stage survives a quest edit that removes stages: the last one stays current", () => {
    const state = questState(
      groomQuest,
      facts({ records: { rings: { stage: 7, stageAt: 3 } }, talks: { "kirche/groom": talk(1) } }),
    );
    expect(state).toMatchObject({ stage: 2, complete: false });
  });

  it("[QST-02] one talk never does the tasks of two stages in a row", () => {
    const quest: QuestDefinition = {
      id: "twice",
      start: null,
      stages: [{ tasks: [talkTo("garten", "cook")] }, { tasks: [talkTo("garten", "cook")] }],
    };
    // One talk at minute 5: stage 1 is done, stage 2 became current at that very moment and needs a later talk.
    expect(questState(quest, facts({ talks: { "garten/cook": talk(5) } }))).toMatchObject({
      stage: 2,
      complete: false,
      since: at(5),
    });
    // A second talk, later, does stage 2.
    expect(questState(quest, facts({ talks: { "garten/cook": talk(5, 6) } }))).toMatchObject({
      stage: 3,
      complete: true,
    });
  });

  it("[QST-02] the start talk is no task of the first stage", () => {
    const quest: QuestDefinition = {
      id: "start",
      start: { map: "kirche", object: "groom" },
      stages: [{ tasks: [talkTo("kirche", "groom")] }],
    };
    // The talk that starts the quest does not do the first stage's task of talking to the same NPC.
    expect(questState(quest, facts({ talks: { "kirche/groom": talk(2) } }))).toMatchObject({
      started: true,
      stage: 1,
      done: 0,
      since: at(2),
    });
    expect(questState(quest, facts({ talks: { "kirche/groom": talk(2, 3) } }))).toMatchObject({
      complete: true,
    });
  });

  it("[QST-07] the reset puts the stage back: a stored stage is gone with the reset", () => {
    // After the reset the record has a reset time and no stage; talks before it count for nothing.
    const state = questState(
      groomQuest,
      facts({ talks: { "kirche/groom": talk(1) }, records: { rings: { reset: 2 } } }),
    );
    expect(state).toMatchObject({ started: false, stage: 0 });
    expect(state.hidden).toEqual(["garten/ring-1", "garten/ring-2"]);
  });
});

describe("the dialogue each NPC shows (QST-04, decisions 6, 7, 12 and 17)", () => {
  const entry = (stage: number, dialogue: string | null, map = "kirche", object = "groom") => ({
    stage,
    map,
    object,
    dialogue,
  });
  /** The groom of decision 6: "not started" says the rings are lost, stage 2 asks for them, "complete" thanks. */
  const groom: QuestDefinition = {
    ...groomQuest,
    dialogues: [entry(0, "lost"), entry(2, "bring"), entry(3, "thanks")],
  };
  const showing = (quests: QuestDefinition[], input: Parameters<typeof facts>[0] = {}) =>
    npcDialogues(quests, questStates(quests, facts(input)));

  it("[QST-04] the NPC shows the dialogue of the guest's state, and a stage without an entry keeps the one before", () => {
    expect(showing([groom]).get("kirche/groom")).toBe("lost");
    const started = { "kirche/groom": talk(1) };
    // Stage 1 has no entry: the dialogue of "not started" stays until stage 2 names another.
    expect(showing([groom], { talks: started }).get("kirche/groom")).toBe("lost");
    const rings = { "garten/ring-1": 2, "garten/ring-2": 3 };
    expect(showing([groom], { talks: started, finds: rings }).get("kirche/groom")).toBe("bring");
    // Complete: the last entry stays, so the groom never falls back to "I lost the rings!".
    expect(
      showing([groom], { talks: { "kirche/groom": talk(1, 4) }, finds: rings }).get("kirche/groom"),
    ).toBe("thanks");
  });

  it("[QST-04] an NPC without an entry in a state it has reached is not listed and runs its normal action", () => {
    const later: QuestDefinition = { ...groom, dialogues: [entry(3, "thanks")] };
    expect(showing([later]).has("kirche/groom")).toBe(false);
    expect(showing([{ ...groom, dialogues: undefined }]).size).toBe(0);
  });

  it("[QST-04] unfinished quests come first in the admin's order, then the completed ones", () => {
    const done: QuestDefinition = {
      id: "done",
      start: null,
      stages: [{ tasks: [talkTo("garten", "cook")] }],
      dialogues: [entry(2, "first-done", "kirche", "groom")],
    };
    const open: QuestDefinition = {
      id: "open",
      start: null,
      stages: [{ tasks: [talkTo("garten", "gardener")] }],
      dialogues: [entry(1, "second-open", "kirche", "groom")],
    };
    // The completed quest comes first in the tab, the unfinished one still decides: it is not blocked.
    expect(showing([done, open], { talks: { "garten/cook": talk(1) } }).get("kirche/groom")).toBe(
      "second-open",
    );
    // Both unfinished: the order of the tab decides.
    expect(showing([open, { ...done, dialogues: [entry(1, "other")] }]).get("kirche/groom")).toBe(
      "second-open",
    );
  });

  it('[QST-04] an entry "normal action" lets go of the NPC: a later quest\'s dialogue shows, and without one the NPC runs its normal action', () => {
    const priest = (dialogue: string | null, id: string): QuestDefinition => ({
      id,
      start: null,
      stages: [{ tasks: [talkTo("garten", "cook")] }],
      dialogues: [entry(1, dialogue, "kirche", "priest")],
    });
    expect(showing([priest(null, "a"), priest("later-quest", "b")]).get("kirche/priest")).toBe(
      "later-quest",
    );
    expect(showing([priest(null, "a")]).has("kirche/priest")).toBe(false);
    // The first quest whose entry is a dialogue decides, also when a quest after it says "normal action".
    expect(
      showing([priest("first", "a"), priest(null, "b"), priest("third", "c")]).get("kirche/priest"),
    ).toBe("first");
  });

  it('[QST-04] a stage that says "normal action" returns the NPC to its own action', () => {
    const priest: QuestDefinition = {
      id: "p",
      start: null,
      stages: [{ tasks: [talkTo("garten", "cook")] }],
      dialogues: [
        entry(1, "quest-dialogue", "kirche", "priest"),
        entry(2, null, "kirche", "priest"),
      ],
    };
    expect(showing([priest]).get("kirche/priest")).toBe("quest-dialogue");
    expect(showing([priest], { talks: { "garten/cook": talk(1) } }).has("kirche/priest")).toBe(
      false,
    );
  });
});
