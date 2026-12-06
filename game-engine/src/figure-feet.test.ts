import { describe, expect, it } from "vitest";
import { drawnFeetOffset, visibleFeet } from "./figure-feet.ts";
import { PLAYER_SPRITE_OFFSET } from "./player-anchor.ts";

/** A picture of `width` × `height` pixels that is opaque in the given rectangles `[x, y, width, height]`. */
function picture(width: number, height: number, ...opaque: [number, number, number, number][]) {
  return (x: number, y: number): number =>
    opaque.some(([left, top, w, h]) => x >= left && x < left + w && y >= top && y < top + h)
      ? 255
      : 0;
}

describe("the visible feet of a figure's picture (GAME-28, MAP-34)", () => {
  it("[GAME-28] are the middle of the lowest rows and the line under the lowest opaque pixel", () => {
    // A body 10 wide that ends at row 39 (the line under it is 40), with a head 4 wide on top.
    const feet = visibleFeet(48, 48, picture(48, 48, [19, 20, 10, 20], [22, 5, 4, 10]));
    expect(feet).toEqual({ x: 24, y: 40 });
  });

  it("[GAME-28] follow the lowest rows only: a long body that faces sideways puts the feet off the middle", () => {
    // A sheep facing east: the legs span x 10 to 27 in the lowest 4 rows, a tail sticks out higher up on the right.
    const feet = visibleFeet(48, 48, picture(48, 48, [10, 33, 18, 4], [10, 20, 30, 10]));
    expect(feet).toEqual({ x: 19, y: 37 });
  });

  it("[GAME-28] ignore pixels that are mostly transparent, and a picture without opaque pixels has no feet", () => {
    expect(visibleFeet(8, 8, () => 100)).toBeUndefined();
    expect(visibleFeet(8, 8, () => 0)).toBeUndefined();
    const faint = (x: number, y: number): number => (y === 7 ? 50 : x === 3 && y === 5 ? 255 : 0);
    expect(visibleFeet(8, 8, faint)).toEqual({ x: 3.5, y: 6 });
  });

  it("[GAME-28] give the shadow's place from the logical feet: the picture's offset plus the feet's place in the frame", () => {
    // Feet at the middle and 8 px above the frame's bottom (as a humanoid's): 3 px left, 2 px below the logical feet.
    expect(drawnFeetOffset({ x: 24, y: 40 }, { width: 48, height: 48 })).toEqual({
      x: PLAYER_SPRITE_OFFSET.x,
      y: PLAYER_SPRITE_OFFSET.y - 8,
    });
    // A sheep facing east, its feet 5 px left of the middle.
    expect(drawnFeetOffset({ x: 19, y: 36 }, { width: 48, height: 48 })).toEqual({
      x: PLAYER_SPRITE_OFFSET.x - 5,
      y: PLAYER_SPRITE_OFFSET.y - 12,
    });
  });

  it("[GAME-28] without a measure the shadow lies at the logical feet with the picture's x offset", () => {
    expect(drawnFeetOffset(undefined, { width: 48, height: 48 })).toEqual({
      x: PLAYER_SPRITE_OFFSET.x,
      y: 0,
    });
  });
});
