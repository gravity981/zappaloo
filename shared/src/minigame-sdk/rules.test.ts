import { describe, expect, it } from "vitest";
import type { MinigameManifest } from "../minigame.ts";
import { checkResult, checkVariant, jsonBytes, plausibilityOf, variantIds } from "./rules.ts";

const base: Pick<MinigameManifest, "scoring" | "plausibility" | "variants"> = {
  scoring: { type: "time", ranking: "ascending" },
  plausibility: { minScore: 1000, minDurationMs: 500 },
  variants: [
    { id: "leicht", name: "Leicht" },
    { id: "schwer", name: "Schwer", plausibility: { minDurationMs: 2000 } },
  ],
};

describe("the rules of a result (MG-03, MG-08, MG-25)", () => {
  it("[MG-25] a game with variants needs one, a game without refuses one, and it must be declared", () => {
    expect(variantIds({})).toEqual([""]);
    expect(variantIds(base)).toEqual(["leicht", "schwer"]);
    expect(checkVariant(base, "leicht")).toBeNull();
    expect(checkVariant(base, undefined)?.code).toBe("invalid");
    expect(checkVariant(base, "mittel")?.code).toBe("invalid");
    expect(checkVariant({}, undefined)).toBeNull();
    expect(checkVariant({}, "leicht")?.code).toBe("invalid");
  });

  it("[MG-25] a variant's bound replaces that of the game bound by bound", () => {
    expect(plausibilityOf(base, "leicht")).toEqual({ minScore: 1000, minDurationMs: 500 });
    expect(plausibilityOf(base, "schwer")).toEqual({ minScore: 1000, minDurationMs: 2000 });
    expect(plausibilityOf({}, "")).toEqual({});
  });

  it("[MG-03] a score is of the kind the scoring type declares", () => {
    expect(checkResult(base, "leicht", { completed: true, score: 1500 }, 800)).toBeNull();
    expect(checkResult(base, "leicht", { completed: true }, 800)?.code).toBe("invalid");
    expect(checkResult(base, "leicht", { completed: true, score: 1500.5 }, 800)?.code).toBe(
      "invalid",
    );
    expect(checkResult(base, "leicht", { completed: true, score: -1 }, 800)?.code).toBe("invalid");
    const distance: Pick<MinigameManifest, "scoring"> = {
      scoring: { type: "distance", ranking: "descending" },
    };
    expect(checkResult(distance, "", { completed: false, score: 12.5 }, 0)).toBeNull();
    const completion: Pick<MinigameManifest, "scoring"> = {
      scoring: { type: "completion", ranking: "none" },
    };
    expect(checkResult(completion, "", { completed: true }, 0)).toBeNull();
    // An unsolved riddle ends without a score, also before the minimum duration (story 7e).
    expect(checkResult(completion, "", { completed: false }, 0)).toBeNull();
    const timed = { ...completion, plausibility: { minDurationMs: 5_000 } };
    expect(checkResult(timed, "", { completed: false }, 100)).toBeNull();
    expect(checkResult(timed, "", { completed: true }, 100)?.code).toBe("implausible");
    expect(checkResult(completion, "", { completed: true, score: 3 }, 0)?.code).toBe("invalid");
  });

  it("[MG-03] the data is JSON of at most 4 KB", () => {
    expect(
      checkResult(base, "leicht", { completed: true, score: 1500, data: { a: "x" } }, 800),
    ).toBeNull();
    const large = { completed: true, score: 1500, data: "x".repeat(4100) };
    expect(checkResult(base, "leicht", large, 800)?.code).toBe("invalid");
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(
      checkResult(base, "leicht", { completed: true, score: 1500, data: circular }, 800)?.code,
    ).toBe("invalid");
    expect(jsonBytes(undefined)).toBe(0);
    expect(jsonBytes("ä")).toBe(4);
  });

  it("[MG-08] a score or a duration outside the bounds of the variant is implausible", () => {
    expect(checkResult(base, "leicht", { completed: true, score: 999 }, 800)?.code).toBe(
      "implausible",
    );
    expect(checkResult(base, "leicht", { completed: true, score: 1500 }, 499)?.code).toBe(
      "implausible",
    );
    expect(checkResult(base, "schwer", { completed: true, score: 1500 }, 1999)?.code).toBe(
      "implausible",
    );
    expect(checkResult(base, "schwer", { completed: true, score: 1500 }, 2000)).toBeNull();
    const capped = { ...base, plausibility: { maxScore: 2000 } };
    expect(checkResult(capped, "leicht", { completed: true, score: 2001 }, 800)?.code).toBe(
      "implausible",
    );
  });
});
