import { describe, expect, it } from "vitest";
import { completeSets, listAchievements, type CollectibleSetInfo } from "./achievements.ts";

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
const picture = (icon: string) => `/files/${icon}`;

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

  it("[ACH-01] the unlocked come first in the order they were unlocked, then the locked in the order of the sets", () => {
    const list = listAchievements(
      sets,
      new Map(),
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
    expect(list[2]).toMatchObject({
      unlockedAt: null,
      picture: "/files/collectibles/ringe/icon.png",
    });
  });

  it("[ACH-05] the admin's texts replace the defaults: the set's label as title, no text and no hint", () => {
    const list = listAchievements(
      sets,
      new Map([["collectibles:ringe", { title: null, text: "Alle gefunden", hint: "Im Garten" }]]),
      new Map(),
      picture,
    );
    expect(list[0]).toMatchObject({ title: "Ringe", text: "Alle gefunden", hint: "Im Garten" });
    expect(list[1]).toMatchObject({ title: "Muscheln", text: null, hint: null });
  });
});
