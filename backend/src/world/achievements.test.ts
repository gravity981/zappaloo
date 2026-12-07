import { describe, expect, it } from "vitest";
import {
  completeSets,
  listAchievements,
  unlockedByFinds,
  unlockedByQuests,
  type AchievementInfo,
  type CollectibleSetInfo,
} from "./achievements.ts";

const sets: CollectibleSetInfo[] = [
  {
    id: "ringe",
    label: "Ringe",
    icon: "collectibles/ringe/icon.png",
    items: ["garten/r1", "garten/r2"],
  },
  { id: "muscheln", label: "Muscheln", icon: null, items: ["see/m1"] },
  { id: "sterne", label: "Sterne", icon: "collectibles/sterne/icon.png", items: ["see/s1"] },
];
const achievement = (target: string, position: number, over: Partial<AchievementInfo> = {}) => ({
  id: `collectibles:${target}`,
  position,
  title: target.toUpperCase(),
  text: null,
  hint: null,
  iconVersion: null,
  trigger: { kind: "collectibles" as const, target },
  ...over,
});
const picture = (item: AchievementInfo) => (item.iconVersion === null ? null : `/icon/${item.id}`);

describe("achievements of collectible sets", () => {
  it("[ACH-03] a set is complete when every item of it is found, not before", () => {
    expect(completeSets(sets, new Set(["garten/r1"]))).toEqual([]);
    expect(completeSets(sets, new Set(["garten/r1", "garten/r2", "see/s1", "weg/x"]))).toEqual([
      "ringe",
      "sterne",
    ]);
    expect(completeSets([{ id: "leer", label: "Leer", icon: null, items: [] }], new Set())).toEqual(
      [],
    );
  });

  it("[ACH-03] a complete set unlocks only the achievement linked to it, a set without one unlocks nothing", () => {
    const found = new Set(["garten/r1", "garten/r2", "see/s1", "see/m1"]);
    const linked = [achievement("sterne", 0), achievement("ringe", 1)];
    expect(unlockedByFinds(linked, sets, found).map((item) => item.id)).toEqual([
      "collectibles:sterne",
      "collectibles:ringe",
    ]);
    // "muscheln" is complete but has no achievement.
    expect(unlockedByFinds([achievement("ringe", 0)], sets, new Set(["see/m1"]))).toEqual([]);
  });

  it("[QST-05] a completed quest unlocks only the achievement linked to it, and a set with the same id as a quest does not", () => {
    const quest = (target: string, position: number) =>
      achievement(target, position, { id: `q-${target}`, trigger: { kind: "quest", target } });
    const linked = [quest("q1", 0), quest("q2", 1), achievement("q1", 2)];
    expect(unlockedByQuests(linked, new Set(["q1"])).map((item) => item.id)).toEqual(["q-q1"]);
    // A complete set never unlocks the achievement of a quest, even with the same id.
    const sets = [{ id: "q1", label: "Q1", icon: null, items: ["a/b"] }];
    expect(unlockedByFinds([quest("q1", 0)], sets, new Set(["a/b"]))).toEqual([]);
  });

  it("[ACH-01] the unlocked come first in the order they were unlocked, then the locked in the admin's order", () => {
    const list = listAchievements(
      [achievement("ringe", 2), achievement("muscheln", 0), achievement("sterne", 1)],
      sets,
      new Map([
        ["collectibles:sterne", new Date("2027-06-18T10:00:00Z")],
        ["collectibles:muscheln", new Date("2027-06-18T09:00:00Z")],
      ]),
      picture,
    );
    expect(list.map((item) => item.id)).toEqual([
      "collectibles:muscheln",
      "collectibles:sterne",
      "collectibles:ringe",
    ]);
    expect(list[0]).toMatchObject({ unlockedAt: "2027-06-18T09:00:00.000Z", picture: null });
    expect(list[2]).toMatchObject({ unlockedAt: null, picture: null });
  });

  it("[ACH-01] an achievement whose set the world no longer has is not listed, and the admin's texts and picture are shown", () => {
    const list = listAchievements(
      [
        achievement("ringe", 0, { text: "Alle gefunden", hint: "Im Garten", iconVersion: 5 }),
        achievement("weg", 1),
      ],
      sets,
      new Map(),
      picture,
    );
    expect(list).toEqual([
      {
        id: "collectibles:ringe",
        title: "RINGE",
        text: "Alle gefunden",
        hint: "Im Garten",
        picture: "/icon/collectibles:ringe",
        unlockedAt: null,
      },
    ]);
  });
});
