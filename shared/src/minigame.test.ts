import { describe, expect, it } from "vitest";
import { minigameManifestSchema, variantRequiresProblems } from "./minigame.ts";

const base = {
  kind: "zappaloo-minigame",
  formatVersion: 1,
  id: "puzzle",
  name: "Puzzle",
  version: "1.0.0",
  description: "Ein Puzzle.",
  author: "Welt",
  entrypoint: "game/index.html",
  engine: { name: "phaser", version: "4.2.1", runtime: "bundled" },
  sdkVersion: 1,
  scoring: { type: "time", ranking: "ascending" },
};

const issues = (manifest: unknown): string[] => {
  const result = minigameManifestSchema.safeParse(manifest);
  return result.success
    ? []
    : result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
};

describe("the minigame manifest (MG-14, MG-25)", () => {
  it("[MG-14] a manifest with the required fields only is valid, and presentation defaults to any", () => {
    expect(issues(base)).toEqual([]);
    expect(
      minigameManifestSchema.parse({ ...base, presentation: {} }).presentation?.orientation,
    ).toBe("any");
  });

  it("[MG-14] an unknown field is refused, but $schema is allowed", () => {
    expect(issues({ ...base, extra: 1 }).length).toBeGreaterThan(0);
    expect(issues({ ...base, $schema: "https://example.org/x.json" })).toEqual([]);
  });

  it("[MG-14] the id, the version, the entrypoint and the engine runtime follow the format", () => {
    expect(issues({ ...base, id: "1puzzle" }).length).toBeGreaterThan(0);
    expect(issues({ ...base, id: "Puzzle" }).length).toBeGreaterThan(0);
    expect(issues({ ...base, id: "a".repeat(41) }).length).toBeGreaterThan(0);
    expect(issues({ ...base, version: "1.0" }).length).toBeGreaterThan(0);
    expect(issues({ ...base, entrypoint: "../index.html" }).length).toBeGreaterThan(0);
    expect(issues({ ...base, entrypoint: "/index.html" }).length).toBeGreaterThan(0);
    expect(
      issues({ ...base, engine: { ...base.engine, runtime: "platform" } }).length,
    ).toBeGreaterThan(0);
    expect(issues({ ...base, formatVersion: 2 }).length).toBeGreaterThan(0);
    expect(issues({ ...base, sdkVersion: 2 }).length).toBeGreaterThan(0);
  });

  it("[MG-14] the scoring type decides the ranking and the unit", () => {
    expect(issues({ ...base, scoring: { type: "completion", ranking: "none" } })).toEqual([]);
    expect(
      issues({ ...base, scoring: { type: "completion", ranking: "ascending" } }).length,
    ).toBeGreaterThan(0);
    expect(
      issues({ ...base, scoring: { type: "points", ranking: "none" } }).length,
    ).toBeGreaterThan(0);
    expect(
      issues({ ...base, scoring: { type: "distance", ranking: "descending", unit: "m" } }),
    ).toEqual([]);
    expect(
      issues({ ...base, scoring: { type: "time", ranking: "ascending", unit: "s" } }).length,
    ).toBeGreaterThan(0);
  });

  it("[MG-14] plausibility bounds must be consistent, in the game and in a variant", () => {
    expect(
      issues({ ...base, plausibility: { minScore: 0, maxScore: 10, minDurationMs: 100 } }),
    ).toEqual([]);
    expect(issues({ ...base, plausibility: { minScore: 10, maxScore: 1 } }).length).toBeGreaterThan(
      0,
    );
    expect(issues({ ...base, plausibility: { minDurationMs: 1.5 } }).length).toBeGreaterThan(0);
  });

  it("[MG-25] variants and variantLabel come together", () => {
    const variants = [{ id: "leicht", name: "Leicht" }];
    expect(issues({ ...base, variants, variantLabel: "Schwierigkeit" })).toEqual([]);
    expect(issues({ ...base, variants }).length).toBeGreaterThan(0);
    expect(issues({ ...base, variantLabel: "Level" }).length).toBeGreaterThan(0);
    expect(issues({ ...base, variants: [], variantLabel: "Level" }).length).toBeGreaterThan(0);
  });

  it("[MG-25] variant ids are unique, and at most twenty variants are allowed", () => {
    const twice = [
      { id: "a", name: "A" },
      { id: "a", name: "A2" },
    ];
    expect(issues({ ...base, variants: twice, variantLabel: "Level" })).toContain(
      "variants.1.id: the id a is used twice",
    );
    const many = Array.from({ length: 21 }, (_, index) => ({ id: `v${String(index)}`, name: "V" }));
    expect(issues({ ...base, variants: many, variantLabel: "Level" }).length).toBeGreaterThan(0);
  });

  it("[MG-25] requires names only variants of the game, never itself, and has no cycle", () => {
    const manifest = (variants: object[]) => ({ ...base, variants, variantLabel: "Level" });
    const chain = [
      { id: "level-1", name: "1" },
      { id: "level-2", name: "2", requires: ["level-1"] },
      { id: "bonus", name: "B", requires: ["level-1", "level-2"] },
    ];
    expect(issues(manifest(chain))).toEqual([]);
    expect(issues(manifest([{ id: "a", name: "A", requires: ["zzz"] }]))[0]).toContain(
      "not a variant of the game",
    );
    expect(issues(manifest([{ id: "a", name: "A", requires: ["a"] }]))[0]).toContain(
      "requires itself",
    );
    const cycle = [
      { id: "a", name: "A", requires: ["c"] },
      { id: "b", name: "B", requires: ["a"] },
      { id: "c", name: "C", requires: ["b"] },
      { id: "d", name: "D", requires: ["a"] },
    ];
    expect(variantRequiresProblems(cycle).map((problem) => problem.index)).toEqual([0, 1, 2]);
    expect(issues(manifest(cycle)).length).toBe(3);
  });
});
