import { describe, expect, it } from "vitest";
import {
  CLOUD_BOB,
  RING_BOB,
  SpecialAnimations,
  cloudOffset,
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
    );
    expect(ring.y).toBe(50 - RING_BOB.hover);
    for (let step = 0; step < 10; step++) special.update(100);
    expect(ring.y).toBeCloseTo(50 + ringOffset(1000));
    expect(cloud.y).toBeCloseTo(20 + cloudOffset(1000));
    expect(rises.at(-1)).toBeCloseTo(ringRise(1000));
    expect(special.state).toMatchObject({ rings: 1, clouds: 1 });
  });

  it("[GAME-46] a stalled frame does not make an object jump", () => {
    const cloud = { y: 0 };
    new SpecialAnimations([{ picture: cloud, special: "cloud" }], false).update(60_000);
    expect(Math.abs(cloud.y)).toBeLessThan(0.5);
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
