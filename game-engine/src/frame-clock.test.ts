import { describe, expect, it } from "vitest";
import { FrameClock, MAX_FRAME_GAP_MS } from "./frame-clock.ts";

/** Phaser's frame limit as it is written (`TimeStep.stepLimitFPS`): the steps and the time handed to each. */
function phaserLimited(limit: number, frames: number): { time: number; delta: number }[] {
  const rate = 1000 / limit;
  let gathered = 0;
  const steps: { time: number; delta: number }[] = [];
  for (let frame = 1; frame <= frames; frame++) {
    gathered += 1000 / 60;
    if (gathered >= rate) {
      steps.push({ time: (frame * 1000) / 60, delta: gathered });
      gathered %= rate;
    }
  }
  return steps;
}

describe("the game moves by the time that has passed (GAME-10, GAME-51)", () => {
  it("[GAME-51][GAME-10] at 50 fps on a 60 Hz screen, a second of steps moves the game by a second, not a third more", () => {
    const steps = phaserLimited(50, 60);
    const phaser = steps.reduce((total, step) => total + step.delta, 0);
    expect(phaser).toBeGreaterThan(1300);
    const clock = new FrameClock();
    clock.next(0, 0);
    const ours = steps.reduce((total, step) => total + clock.next(step.time, step.delta), 0);
    expect(ours).toBeCloseTo(1000, 6);
  });

  it("[GAME-10] each step moves by the time since the last one, so the figure's speed on the screen is even", () => {
    const clock = new FrameClock();
    expect(clock.next(1000, 16.7)).toBe(16.7);
    expect(clock.next(1033.3, 99)).toBeCloseTo(33.3, 6);
    expect(clock.next(1050, 99)).toBeCloseTo(16.7, 6);
  });

  it("[GAME-10] after a pause it moves by Phaser's reset frame, not by the pause", () => {
    const clock = new FrameClock();
    clock.next(1000, 16.7);
    expect(clock.next(1000 + MAX_FRAME_GAP_MS + 1, 16.7)).toBe(16.7);
    expect(clock.next(1000 + MAX_FRAME_GAP_MS + 1 + 20, 99)).toBeCloseTo(20, 6);
  });

  it("[GAME-10] a timestamp that goes back uses Phaser's time", () => {
    const clock = new FrameClock();
    clock.next(1000, 16.7);
    expect(clock.next(900, 16.7)).toBe(16.7);
  });
});
