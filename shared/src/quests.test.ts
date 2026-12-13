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

describe("quest stage hint", () => {
  it("[QST-08] takes a hint of 200 characters and refuses 201; empty or missing is none, and it is trimmed", () => {
    const tasks = [{ kind: "talk", map: "kirche", object: "pfarrer" }];
    const stage = (hint: string) => questStageSchema.safeParse({ name: "", hint, tasks });
    expect(QUEST_LIMITS.hint).toBe(200);
    expect(stage("x".repeat(200)).success).toBe(true);
    expect(stage("x".repeat(201)).success).toBe(false);
    expect(stage("  Frag den Gärtner.  ").data?.hint).toBe("Frag den Gärtner.");
    expect(stage("   ").data?.hint).toBe("");
    expect(questStageSchema.parse({ name: "", tasks }).hint).toBe("");
  });
});
