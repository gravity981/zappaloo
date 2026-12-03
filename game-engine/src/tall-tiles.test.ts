import { describe, expect, it } from "vitest";
import { alignTallTiles } from "./tall-tiles.ts";

const set = (tileHeight: number) => ({ tileHeight, tileOffset: { x: 0, y: 0 } });

describe("alignTallTiles", () => {
  it("[MAP-32] lifts a tall tile by its extra height and leaves a normal tile alone", () => {
    const normal = set(32);
    const tall = set(96);
    expect(alignTallTiles([normal, tall], 32)).toBe(64);
    expect(normal.tileOffset.y).toBe(0);
    expect(tall.tileOffset.y).toBe(64);
  });

  it("[MAP-32] reports no extra height without tall tiles", () => {
    expect(alignTallTiles([set(32), set(32)], 32)).toBe(0);
    expect(alignTallTiles([], 32)).toBe(0);
  });
});
