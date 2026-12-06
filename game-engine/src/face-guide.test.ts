import { describe, expect, it } from "vitest";
import { lowerOutline } from "./face-guide.ts";

/** A picture of `width` × `height` whose paint is given per column as the row where it ends (exclusive); 0 is none. */
function picture(ends: number[], alpha = 255) {
  return (x: number, y: number): number => ((ends[x] ?? 0) > y ? alpha : 0);
}

describe("the guide of a face from its paint (MAP-37)", () => {
  it("[MAP-37] the guide follows the lowest opaque pixel of each sampled column, not the bottom of the picture", () => {
    // 9 columns, 96 rows; the paint ends at row 79 (17 px above the bottom) and slopes down to row 90.
    const ends = [79, 79, 79, 79, 80, 82, 84, 86, 90];
    const guide = lowerOutline(picture(ends), 9, 96);
    expect(guide).toEqual([
      { x: 0, y: 79 },
      { x: 4, y: 80 },
      { x: 8, y: 90 },
    ]);
  });

  it("[MAP-37] floating paint (a rim) ends where its lowest pixel ends", () => {
    const guide = lowerOutline(picture([21, 21, 21, 21]), 4, 96);
    expect(Math.max(...(guide ?? []).map((point) => point.y))).toBe(21);
  });

  it("[MAP-37] a pixel below alpha 32 is no paint; a picture without paint has no guide", () => {
    expect(lowerOutline(picture([60, 60], 31), 2, 96)).toBeUndefined();
    expect(lowerOutline(picture([60, 60], 32), 2, 96)).toBeDefined();
  });

  it("[MAP-37] columns without paint are skipped, and the last painted column is always in", () => {
    const guide = lowerOutline(picture([50, 0, 0, 0, 0, 0, 60]), 7, 96);
    expect(guide).toEqual([
      { x: 0, y: 50 },
      { x: 6, y: 60 },
    ]);
  });
});
