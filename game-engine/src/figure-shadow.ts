// The shadow of a figure (GAME-28): a soft ellipse on the ground under the feet, like the shadow of a portal's
// floating arrow. The player, the wandering guests and the NPCs all use it; a figure's `body` and `shadow` offset
// from the world package shape and move it (MAP-34).
import type { WorldFigureBody } from "@zappaloo/shared";
import type { Point } from "./geometry.ts";
import { snapToPixelGrid } from "./pixel-grid.ts";

/** The shadow's width in tile widths; its height is half of it, the 2 : 1 ratio of the ground. */
export const SHADOW_WIDTH_TILES = 0.26;
export const SHADOW_OPACITY = 0.3;

/** A quadruped's shadow is longer along its body: wider facing east or west than facing south or north (MAP-34). */
export const QUADRUPED_SHADOW_WIDTH_TILES = { side: 0.5, front: 0.32 } as const;

/** The shadow lies this many map pixels to the left of the feet: the figure's pictures are drawn a little to the right of them. */
export const SHADOW_OFFSET_X = -3;

/** How far below the figure's depth the shadow is drawn, so that objects in front of the figure cover both. */
export const SHADOW_DEPTH_BELOW = 0.001;

/** What a figure tells about its shadow (14.4): its body, the direction it faces and the optional offset from its feet. */
export interface FigureShadowSpec {
  body?: WorldFigureBody;
  direction?: string;
  /** Map pixels added to the feet; without it the global SHADOW_OFFSET_X applies. */
  offset?: { offsetX: number; offsetY: number };
}

/** The spec of a figure of the world (its `body` and `shadow`) facing `direction`; no figure (not loaded yet) gives the default. */
export function figureShadowSpec(
  figure: { body?: WorldFigureBody; shadow?: { offsetX: number; offsetY: number } } | undefined,
  direction: string,
): FigureShadowSpec {
  return {
    direction,
    ...(figure?.body === undefined ? {} : { body: figure.body }),
    ...(figure?.shadow === undefined ? {} : { offset: figure.shadow }),
  };
}

export interface FigureShadow {
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
}

/**
 * The shadow for a figure standing at `feet`, shaped by its body and moved by its offset (without one, by
 * SHADOW_OFFSET_X), on the device-pixel grid of the camera like the sprite (GAME-27).
 */
export function figureShadow(
  feet: Point,
  tileWidth: number,
  zoom: number,
  ratio: number,
  spec: FigureShadowSpec = {},
): FigureShadow {
  const sideways = spec.direction === "east" || spec.direction === "west";
  const tiles =
    spec.body === "quadruped"
      ? QUADRUPED_SHADOW_WIDTH_TILES[sideways ? "side" : "front"]
      : SHADOW_WIDTH_TILES;
  const width = tileWidth * tiles;
  return {
    x: snapToPixelGrid(feet.x + (spec.offset?.offsetX ?? SHADOW_OFFSET_X), zoom, ratio),
    y: snapToPixelGrid(feet.y + (spec.offset?.offsetY ?? 0), zoom, ratio),
    width,
    height: width / 2,
    opacity: SHADOW_OPACITY,
  };
}
