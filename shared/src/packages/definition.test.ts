import { describe, expect, it } from "vitest";
import {
  MINIGAME_FORMAT_VERSIONS,
  MINIGAME_KIND,
  THEME_KIND,
  WORLD_KIND,
  minigameManifestSchema,
} from "../index.ts";
import { THEME_FORMAT_VERSIONS, WORLD_FORMAT_VERSIONS } from "../index.ts";
import {
  PACKAGE_DEFINITIONS,
  MINIGAME_FINDING_CODES,
  THEME_FINDING_CODES,
  WORLD_FINDING_CODES,
  minigameV1,
  themeV2,
  worldV4,
} from "./index.ts";
import type { PackageDefinition } from "./definition.ts";
import { renderPackageDocument } from "./markdown.ts";

/** The codes of every rule of a definition, in order. */
const ruleCodes = (definition: PackageDefinition<string>): string[] =>
  definition.rules.flatMap((rule) => rule.codes);

describe("the package definitions (THM-02, MAP-16, MAP-17)", () => {
  it("[MAP-17][THM-07] every world finding code belongs to exactly one rule of the world definition", () => {
    const codes = ruleCodes(worldV4);
    expect([...new Set(codes)].length).toBe(codes.length);
    expect([...codes].sort()).toEqual([...WORLD_FINDING_CODES].sort());
  });

  it("[MAP-17][THM-07] every theme finding code belongs to exactly one rule of the theme definition", () => {
    const codes = ruleCodes(themeV2);
    expect([...new Set(codes)].length).toBe(codes.length);
    expect([...codes].sort()).toEqual([...THEME_FINDING_CODES].sort());
  });

  it("[THM-02][MAP-16] each definition names the kind and the format version the platform reads", () => {
    expect(themeV2.kind).toBe(THEME_KIND);
    // The platform reads world format version 3 only (MAP-20, MAP-31).
    expect(WORLD_FORMAT_VERSIONS).toEqual([4]);
    expect(worldV4.kind).toBe(WORLD_KIND);
    expect(worldV4.formatVersion).toBe(4);
    expect(THEME_FORMAT_VERSIONS).toContain(themeV2.formatVersion);
    expect(Object.keys(PACKAGE_DEFINITIONS.world)).toEqual(["4"]);
    expect(Object.keys(PACKAGE_DEFINITIONS.theme)).toEqual([String(themeV2.formatVersion)]);
  });

  it("[MAP-17][THM-07] rule ids are unique, and every rule names at least one requirement that has the spec's form", () => {
    for (const definition of [worldV4, themeV2]) {
      const ids = definition.rules.map((rule) => rule.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const rule of definition.rules) {
        expect(rule.requirements.length, rule.id).toBeGreaterThan(0);
        for (const requirement of rule.requirements) {
          expect(requirement, rule.id).toMatch(/^[A-Z]{2,4}-\d{2}$/);
        }
      }
    }
  });

  it("[MAP-16][THM-03] the layout entries match the paths they describe and nothing else", () => {
    const worldPaths = [
      ["manifest.json", true],
      ["maps", true],
      ["maps/kirche.json", true],
      ["maps/kirche.tmx", false],
      ["maps/sub/kirche.json", false],
      ["tilesets/boden.png", true],
      ["tilesets/boden.tsx", false],
      ["tilesets/a b.png", false],
      ["avatar/figures.json", true],
      ["avatar/wedding-guest/metadata.json", true],
      ["avatar/wedding-guest/Idle/rotations/south.png", true],
      ["avatar/wedding-guest/Idle/animations/walking/south/frame_000.png", true],
      ["avatar/avatar.json", false],
      ["avatar/body.png", false],
      ["door/door.json", true],
      ["door/door-glimpse.png", true],
      ["door/sub.png", false],
      ["notes.txt", false],
    ] as const;
    for (const [path, expected] of worldPaths) {
      const folder = ["maps", "tilesets", "avatar", "door"].includes(path);
      const matched = worldV4.layout.some(
        (entry) => (entry.kind === "folder") === folder && entry.match.test(path),
      );
      expect(matched, path).toBe(expected);
    }
    // The bird sits in `ambient/flyers/`.
    const flyerPaths = [
      ["ambient/flyers/bird/metadata.json", true],
      ["ambient/flyers/bird/Idle/rotations/east.png", true],
      ["ambient/flyers/bird/Idle/animations/flying/east/frame_000.png", true],
      ["ambient/flyers/airplane/east.png", true],
      ["ambient/flyers/airplane/west.png", true],
      ["ambient/flyers/airplane/east/0.png", true],
      ["ambient/flyers/airplane/flyer.json", true],
      ["ambient/flyers/bird/flyer.json", true],
      ["ambient/flyers/airplane/other.json", false],
      ["ambient/flyers/bird/bird.gif", false],
      ["ambient/flyers/airplane/east.gif", false],
      ["ambient/metadata.json", false],
      ["ambient/flyers/Idle/notes.txt", false],
    ] as const;
    // The loading animation (MAP-29): the animation, its frames and the still image in `loading/`.
    const loadingPaths = [
      ["loading/animation.json", true],
      ["loading/frames/frame-01.png", true],
      ["loading/frames/deep/frame.png", false],
      ["loading/loading.gif", false],
      ["loading/still.png", true],
      ["loading/loading.png", false],
      ["loading/notes.txt", false],
    ] as const;
    for (const [path, expected] of loadingPaths) {
      const v3 = worldV4.layout.some((entry) => entry.kind !== "folder" && entry.match.test(path));
      expect(v3, path).toBe(expected);
    }
    for (const [path, expected] of flyerPaths) {
      const v3 = worldV4.layout.some((entry) => entry.kind !== "folder" && entry.match.test(path));
      expect(v3, path).toBe(expected);
    }
    const themePaths = [
      ["manifest.json", true],
      ["icons/icon-192.png", true],
      ["icons/icon-maskable-512.png", true],
      ["fonts/lora-400.woff2", true],
      ["fonts/lora.ttf", false],
      ["icons/other.png", false],
    ] as const;
    for (const [path, expected] of themePaths) {
      const matched = themeV2.layout.some((entry) => entry.match.test(path));
      expect(matched, path).toBe(expected);
    }
  });

  it("[MAP-16] every rendered document names every rule and every layout entry", () => {
    for (const definition of [worldV4, themeV2]) {
      const text = renderPackageDocument(definition);
      for (const rule of definition.rules) expect(text, rule.id).toContain(`\`${rule.id}\``);
      for (const entry of definition.layout) expect(text, entry.path).toContain(entry.path);
    }
  });
});

describe("the minigame package definition (MG-14, MG-15)", () => {
  it("[MG-15] every minigame finding code belongs to exactly one rule of the definition", () => {
    const codes = ruleCodes(minigameV1);
    expect([...new Set(codes)].length).toBe(codes.length);
    expect([...codes].sort()).toEqual([...MINIGAME_FINDING_CODES].sort());
  });

  it("[MG-14] the definition names the kind and the format version the platform reads", () => {
    expect(minigameV1.kind).toBe(MINIGAME_KIND);
    expect(MINIGAME_FORMAT_VERSIONS).toEqual([minigameV1.formatVersion]);
    expect(Object.keys(PACKAGE_DEFINITIONS.minigame)).toEqual(["1"]);
  });

  it("[MG-15] rule ids are unique, each rule names requirements, and the only warning is the missing SDK script", () => {
    const ids = minigameV1.rules.map((rule) => rule.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const rule of minigameV1.rules)
      expect(rule.requirements.length, rule.id).toBeGreaterThan(0);
    expect(
      minigameV1.rules.filter((rule) => rule.severity === "warning").flatMap((rule) => rule.codes),
    ).toEqual(["sdk_script_missing"]);
  });

  it("[MG-16] the document is rendered from the definition, with its limits and rules", () => {
    const document = renderPackageDocument(minigameV1);
    expect(document).toContain("# Minigame package, format version 1");
    expect(document).toContain('"kind": "zappaloo-minigame"');
    expect(document).toContain("`sdk_script_missing`");
    expect(document).toContain("at most 20 MB");
    expect(document).toContain("/minigame-sdk/1/sdk.js");
  });

  it("[MG-16] the document holds the manifest fields, the scoring, the variants and the rules a game must follow", () => {
    const document = renderPackageDocument(minigameV1);
    for (const heading of [
      "## Manifest fields",
      "## Scoring",
      "## Variants",
      "## Rules a game must follow",
    ]) {
      expect(document).toContain(heading);
    }
    // Every field of the manifest is described.
    const fields = Object.keys(minigameManifestSchema.shape).filter((field) => field !== "$schema");
    expect(fields.length).toBeGreaterThan(10);
    for (const field of fields) expect(document, field).toContain(`| \`${field}\` |`);
    expect(document).toContain("calls `exit()`");
    expect(document).toContain("`completed: false`");
  });

  it("[MG-14] a game's files may lie at the root of the package or in folders (decided 2026-12-11)", () => {
    for (const [path, expected] of [
      ["main.js", true],
      ["game/main.js", true],
      ["game/assets/a.png", true],
      [".hidden", false],
      ["a b.js", false],
    ] as const) {
      expect(
        minigameV1.layout.some((entry) => entry.kind === "file" && entry.match.test(path)),
        path,
      ).toBe(expected);
    }
  });
});
