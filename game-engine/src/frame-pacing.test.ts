import { describe, expect, it } from "vitest";
import { FramePacer, FULL_FPS, IDLE_FPS, SETTLE_MS } from "./frame-pacing.ts";

describe("the frame rate follows what the player does (GAME-51)", () => {
  it("[GAME-51] at most 50 fps, and 20 fps for a player who has not acted", () => {
    expect(FULL_FPS).toBe(50);
    expect(IDLE_FPS).toBe(20);
    expect(new FramePacer().limit(0)).toBe(IDLE_FPS);
  });

  it("[GAME-51] the full rate while the player acts and for a second after, then the idle rate", () => {
    const pacer = new FramePacer();
    pacer.keepActive(1000);
    expect(pacer.limit(1000)).toBe(FULL_FPS);
    expect(pacer.limit(1000 + SETTLE_MS - 1)).toBe(FULL_FPS);
    expect(pacer.limit(1000 + SETTLE_MS)).toBe(IDLE_FPS);
  });

  it("[GAME-51] an animation the player started keeps the full rate to its end, also past a later short call", () => {
    const pacer = new FramePacer();
    pacer.keepActive(0, 3000);
    pacer.keepActive(100);
    expect(pacer.limit(2999)).toBe(FULL_FPS);
    expect(pacer.limit(3000)).toBe(IDLE_FPS);
  });
});
