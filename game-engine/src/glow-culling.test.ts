import { describe, expect, it } from "vitest";
import { glowRuns, glowView, MIN_GLOW_LEAD } from "./glow-culling.ts";

const view = { x: 1000, y: 500, width: 400, height: 300 };
const box = (x: number, y: number) => ({ x, y, width: 20, height: 20 });

describe("a glow runs only in or near the view (GAME-29, 6.2f.1f)", () => {
  it("[GAME-29] a glow inside the view runs", () => {
    expect(glowRuns(box(1100, 600), view, true)).toBe(true);
  });

  it("[GAME-29] a glow just outside the view already runs, so it is on when it scrolls in", () => {
    expect(glowRuns(box(1400 + 50, 600), view, true)).toBe(true);
    expect(glowRuns(box(1000 - 20 - 50, 600), view, true)).toBe(true);
    expect(glowRuns(box(1100, 500 - 20 - 40), view, true)).toBe(true);
  });

  it("[GAME-29] a glow far from the view is off", () => {
    expect(glowRuns(box(1400 + 200, 600), view, true)).toBe(false);
    expect(glowRuns(box(1100, 800 + 200), view, true)).toBe(false);
  });

  it("[GAME-38] a glow that does not light is off, also inside the view", () => {
    expect(glowRuns(box(1100, 600), view, false)).toBe(false);
  });

  it("[GAME-29] the lead is a quarter of the view, at least the minimum", () => {
    expect(glowView(view)).toEqual({ x: 900, y: 425, width: 600, height: 450 });
    const small = glowView({ x: 0, y: 0, width: 40, height: 40 });
    expect(small.x).toBe(-MIN_GLOW_LEAD);
    expect(small.width).toBe(40 + 2 * MIN_GLOW_LEAD);
  });
});
