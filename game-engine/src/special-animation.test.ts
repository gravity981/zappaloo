import { describe, expect, it } from "vitest";
import {
  CLOUD_BOB,
  RING_BOB,
  SpecialAnimations,
  cloudOffset,
  randomCloudVariation,
  ringOffset,
  ringRise,
} from "./special-animation.ts";

describe("special animations", () => {
  it("[GAME-46] a cloud object bobs smoothly by a couple of pixels around its place", () => {
    const offsets = Array.from({ length: 121 }, (_, index) => cloudOffset(index * 25));
    expect(Math.max(...offsets)).toBeCloseTo(CLOUD_BOB.amplitude);
    expect(Math.min(...offsets)).toBeCloseTo(-CLOUD_BOB.amplitude);
    expect(cloudOffset(0)).toBeCloseTo(0);
    // Smooth: no step between two frames is larger than a small part of the bob.
    for (let index = 1; index < offsets.length; index++) {
      expect(Math.abs((offsets[index] ?? 0) - (offsets[index - 1] ?? 0))).toBeLessThan(0.2);
    }
  });

  it("[GAME-46] a ring hovers above its place and bobs like the arrow of a portal", () => {
    expect(ringRise(0)).toBe(0);
    expect(ringRise(RING_BOB.period / 2)).toBeCloseTo(1);
    expect(ringRise(RING_BOB.period)).toBeCloseTo(0);
    expect(ringOffset(0)).toBe(-RING_BOB.hover);
    expect(ringOffset(RING_BOB.period / 2)).toBeCloseTo(-(RING_BOB.hover + RING_BOB.amplitude));
  });

  it("[GAME-46] the scene's objects move with the clock and tell a ring's rise", () => {
    const ring = { y: 50 };
    const cloud = { y: 20 };
    const rises: number[] = [];
    const special = new SpecialAnimations(
      [
        { picture: ring, special: "ring", onRise: (rise) => rises.push(rise) },
        { picture: cloud, special: "cloud" },
      ],
      false,
      () => 0.5,
    );
    expect(ring.y).toBe(50 - RING_BOB.hover);
    for (let step = 0; step < 10; step++) special.update(100);
    expect(ring.y).toBeCloseTo(50 + ringOffset(1000));
    expect(cloud.y).toBeCloseTo(
      20 +
        cloudOffset(
          1000,
          randomCloudVariation(() => 0.5),
        ),
    );
    expect(rises.at(-1)).toBeCloseTo(ringRise(1000));
    expect(special.state).toMatchObject({ rings: 1, clouds: 1 });
  });

  it("[GAME-46] clouds do not move together: each has its own start, period and amplitude, within slight limits", () => {
    const clouds = [0.05, 0.5, 0.95].map(() => ({ y: 0 }));
    const values = [0.05, 0.5, 0.95];
    let next = 0;
    // Each cloud draws three numbers: the start, the period and the amplitude.
    const special = new SpecialAnimations(
      clouds.map((picture) => ({ picture, special: "cloud" as const })),
      false,
      () => values[Math.floor(next++ / 3)] ?? 0,
    );
    special.update(700);
    const offsets = clouds.map((cloud) => cloud.y);
    expect(new Set(offsets.map((offset) => offset.toFixed(3))).size).toBe(3);
    for (let time = 0; time < 6000; time += 50) {
      for (const variation of [0, 0.5, 1].map((value) => randomCloudVariation(() => value))) {
        expect(Math.abs(cloudOffset(time, variation))).toBeLessThanOrEqual(2 * 1.25 + 1e-9);
      }
    }
    const extremes = [0, 1].map((value) => randomCloudVariation(() => value));
    expect(extremes[0]?.periodFactor).toBeCloseTo(0.8);
    expect(extremes[1]?.periodFactor).toBeCloseTo(1.2);
  });

  it("[GAME-46] a stalled frame does not make an object jump", () => {
    // A fixed variation (period 2700 ms) whose period does not divide the stall, so that an unclamped stall would show.
    const random = () => 0.25;
    const stalled = { y: 0 };
    const normal = { y: 0 };
    new SpecialAnimations([{ picture: stalled, special: "cloud" }], false, random).update(60_000);
    new SpecialAnimations([{ picture: normal, special: "cloud" }], false, random).update(100);
    // The stalled frame moves the cloud only as far as one normal frame, a small part of its bob.
    expect(stalled.y).toBeCloseTo(normal.y);
    expect(Math.abs(stalled.y - cloudOffset(0, randomCloudVariation(random)))).toBeLessThan(0.5);
    expect(Math.abs(cloudOffset(60_000, randomCloudVariation(random)) - stalled.y)).toBeGreaterThan(
      0.5,
    );
  });

  it("[GAME-46] with reduced motion the cloud stands still and the ring stays at its hover", () => {
    const ring = { y: 50 };
    const cloud = { y: 20 };
    const special = new SpecialAnimations(
      [
        { picture: ring, special: "ring" },
        { picture: cloud, special: "cloud" },
      ],
      true,
    );
    for (let step = 0; step < 20; step++) special.update(100);
    expect(ring.y).toBe(50 - RING_BOB.hover);
    expect(cloud.y).toBe(20);
  });
});
