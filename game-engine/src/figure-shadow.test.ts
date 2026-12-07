import { describe, expect, it } from "vitest";
import { PLAYER_SPRITE_OFFSET } from "./player-anchor.ts";
import {
  QUADRUPED_SHADOW_HEIGHT,
  SHADOW_OFFSET_X,
  SHADOW_OPACITY,
  figureShadow,
  figureShadowSpec,
} from "./figure-shadow.ts";

describe("the shadow of the player's figure (GAME-28)", () => {
  it("[GAME-28] is a 2 : 1 ellipse of 0.26 tile widths, centred under the drawn figure (3 px left of the logical feet, where its picture sits), without an offset of its own", () => {
    const shadow = figureShadow({ x: 100, y: 200 }, 64, 2, 1);
    expect(shadow.width).toBeCloseTo(16.64);
    expect(shadow.height).toBeCloseTo(8.32);
    expect(SHADOW_OFFSET_X).toBe(0);
    expect(shadow.x).toBe(100 + PLAYER_SPRITE_OFFSET.x);
    expect(shadow.y).toBe(200);
    expect(shadow.opacity).toBe(SHADOW_OPACITY);
  });

  it("[GAME-28] lies on the device-pixel grid of the camera, as the sprite does", () => {
    // Zoom 2 at ratio 3: one device pixel is 1/6 of a world pixel.
    const shadow = figureShadow({ x: 100.1, y: 200.04 }, 64, 2, 3);
    expect(shadow.x).toBeCloseTo(97 + 1 / 6, 10);
    expect(shadow.y).toBeCloseTo(200, 10);
  });
});

describe("the shadow by body and offset (MAP-34)", () => {
  const feet = { x: 100, y: 200 };

  it("[MAP-34][GAME-28] gives a humanoid today's ellipse in every direction, as a figure without the fields does", () => {
    for (const direction of ["south", "west", "north", "east"]) {
      const shadow = figureShadow(
        feet,
        64,
        2,
        1,
        figureShadowSpec({ body: "humanoid" }, direction),
      );
      expect(shadow.width).toBeCloseTo(16.64);
      expect(shadow).toEqual(figureShadow(feet, 64, 2, 1, figureShadowSpec({}, direction)));
    }
  });

  it("[MAP-34][GAME-28] gives a quadruped a longer ellipse, 0.5 tile widths facing east or west and 0.32 facing south or north, and always 6 px high", () => {
    const quadruped = (direction: string) =>
      figureShadow(feet, 64, 2, 1, figureShadowSpec({ body: "quadruped" }, direction));
    expect(quadruped("east").width).toBeCloseTo(32);
    expect(quadruped("west").width).toBeCloseTo(32);
    expect(quadruped("south").width).toBeCloseTo(20.48);
    expect(quadruped("north").width).toBeCloseTo(20.48);
    expect(quadruped("east").height).toBe(QUADRUPED_SHADOW_HEIGHT);
    expect(quadruped("south").height).toBe(6);
    // A humanoid keeps the 2 : 1 ellipse.
    expect(figureShadow(feet, 64, 2, 1).height).toBeCloseTo(figureShadow(feet, 64, 2, 1).width / 2);
    expect(quadruped("south").width).toBeGreaterThan(figureShadow(feet, 64, 2, 1).width);
  });

  it("[MAP-34][GAME-28] moves the shadow by the offset from the feet, the same in every direction, and replaces the global offset", () => {
    const spec = { shadow: { offsetX: 5, offsetY: -4 } };
    for (const direction of ["south", "east"]) {
      const shadow = figureShadow(feet, 64, 2, 1, figureShadowSpec(spec, direction));
      expect(shadow.x).toBe(102);
      expect(shadow.y).toBe(196);
    }
    // An offset of 0, 0 is not "without shadow": the shadow lies right under the feet.
    const centred = figureShadow(
      feet,
      64,
      2,
      1,
      figureShadowSpec({ shadow: { offsetX: 0, offsetY: 0 } }, "south"),
    );
    expect(centred.x).toBe(97);
    expect(figureShadow(feet, 64, 2, 1, figureShadowSpec({}, "south")).x).toBe(
      97 + SHADOW_OFFSET_X,
    );
  });

  it("[MAP-34][GAME-28] lies under the measured visible feet of the drawn figure, and the package offset adds to them", () => {
    // A sheep facing east: its feet are 5 px left of the picture's middle and 12 px above its bottom.
    const drawn = { x: PLAYER_SPRITE_OFFSET.x - 5, y: PLAYER_SPRITE_OFFSET.y - 12 };
    const east = figureShadow(
      feet,
      64,
      2,
      1,
      figureShadowSpec({ body: "quadruped" }, "east", drawn),
    );
    expect(east.x).toBe(feet.x + drawn.x);
    expect(east.y).toBe(feet.y + drawn.y);
    const moved = figureShadow(
      feet,
      64,
      2,
      1,
      figureShadowSpec({ body: "quadruped", shadow: { offsetX: 2, offsetY: 1 } }, "east", drawn),
    );
    expect(moved.x).toBe(feet.x + drawn.x + 2);
    expect(moved.y).toBe(feet.y + drawn.y + 1);
  });
});
