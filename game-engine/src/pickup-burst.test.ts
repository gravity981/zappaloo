import { describe, expect, it } from "vitest";
import { BURST_FURTHEST, BURST_NEAREST, burstDistance } from "./pickup-burst.ts";

describe("the size of the pickup burst (GAME-47)", () => {
  it("[GAME-47] the sparkles lie around the picture, in proportion to its larger side", () => {
    expect(burstDistance(100, 60, 0)).toBeCloseTo(50 * BURST_NEAREST);
    expect(burstDistance(60, 100, 0.999)).toBeCloseTo(50 * BURST_FURTHEST, 0);
  });

  it("[GAME-47] the burst grows with the picture, so a larger zoom or pixel ratio gives a larger burst", () => {
    expect(burstDistance(512, 512, 0.5)).toBeCloseTo(2 * burstDistance(256, 256, 0.5));
  });
});
