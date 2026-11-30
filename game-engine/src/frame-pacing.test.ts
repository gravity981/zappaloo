import { describe, expect, it } from "vitest";
import { FramePacer, IDLE_FPS, SETTLE_MS } from "./frame-pacing.ts";

describe("the frame rate follows what the player does (GAME-51)", () => {
  it("[GAME-51] a player who has not acted gets the idle rate of 30 fps", () => {
    expect(IDLE_FPS).toBe(30);
    expect(new FramePacer().limit(0)).toBe(IDLE_FPS);
  });

  it("[GAME-51] the full rate while the player acts and for a second after, then the idle rate", () => {
    const pacer = new FramePacer();
    pacer.keepActive(1000);
    expect(pacer.limit(1000)).toBe(0);
    expect(pacer.limit(1000 + SETTLE_MS - 1)).toBe(0);
    expect(pacer.limit(1000 + SETTLE_MS)).toBe(IDLE_FPS);
  });

  it("[GAME-51] an animation the player started keeps the full rate to its end, also past a later short call", () => {
    const pacer = new FramePacer();
    pacer.keepActive(0, 3000);
    pacer.keepActive(100);
    expect(pacer.limit(2999)).toBe(0);
    expect(pacer.limit(3000)).toBe(IDLE_FPS);
  });
});
