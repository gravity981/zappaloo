import { describe, expect, it } from "vitest";
import { QUEST_LIMITS, questStageSchema } from "./quests.ts";

describe("quest limits", () => {
  it("[QST-01] takes 20 tasks per stage and refuses 21", () => {
    const task = { kind: "talk", map: "kirche", object: "pfarrer" };
    const stage = (count: number) => ({
      name: "",
      tasks: Array.from({ length: count }, () => task),
    });
    expect(QUEST_LIMITS.tasks).toBe(20);
    expect(questStageSchema.safeParse(stage(20)).success).toBe(true);
    expect(questStageSchema.safeParse(stage(21)).success).toBe(false);
  });
});
