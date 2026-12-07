// Where a figure's feet are in its picture (GAME-28, MAP-34): the shadow lies under the visible feet, as the world
// project's review tool draws it, not under the middle of the picture. A quadruped's feet are well off the middle when
// it faces east or west (its body is long), and a figure's feet are higher in the frame than the frame's bottom.
// The visible feet are measured once per figure and direction, from its standing picture.
import type Phaser from "phaser";
import type { Point } from "./geometry.ts";
import { pictureRef } from "./pictures.ts";
import { PLAYER_SPRITE_OFFSET } from "./player-anchor.ts";

/** A pixel counts as part of the figure from this opacity (of 255). */
export const FEET_ALPHA = 128;
/** The feet are the span of the lowest rows: this many rows up from the lowest opaque one, counting it. */
export const FEET_ROWS = 4;

/**
 * The visible feet of a picture, in its pixels from its top left: the middle of the span the figure covers in its
 * lowest `FEET_ROWS` rows, and the line under its lowest opaque pixel. Undefined for a picture without opaque pixels.
 */
export function visibleFeet(
  width: number,
  height: number,
  alphaAt: (x: number, y: number) => number,
): Point | undefined {
  let bottom = -1;
  for (let y = height - 1; y >= 0 && bottom === -1; y--) {
    for (let x = 0; x < width; x++) {
      if (alphaAt(x, y) >= FEET_ALPHA) {
        bottom = y;
        break;
      }
    }
  }
  if (bottom === -1) return undefined;
  let left = width;
  let right = -1;
  for (let y = Math.max(0, bottom - (FEET_ROWS - 1)); y <= bottom; y++) {
    for (let x = 0; x < width; x++) {
      if (alphaAt(x, y) >= FEET_ALPHA) {
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }
  }
  return { x: (left + right + 1) / 2, y: bottom + 1 };
}

/**
 * Where the shadow's centre lies from the logical feet, before the figure's own offset: the picture is drawn at
 * `PLAYER_SPRITE_OFFSET` from the logical feet with its bottom centre there, and the visible feet lie `feet` from its
 * top left. Without a measure (the picture cannot be read) the old rule stands: the logical feet themselves, with the
 * picture's x offset.
 */
export function drawnFeetOffset(
  feet: Point | undefined,
  size: { width: number; height: number },
): Point {
  if (feet === undefined) return { x: PLAYER_SPRITE_OFFSET.x, y: 0 };
  return {
    x: PLAYER_SPRITE_OFFSET.x + feet.x - size.width / 2,
    y: PLAYER_SPRITE_OFFSET.y + feet.y - size.height,
  };
}

const measured = new WeakMap<Phaser.Scene, Map<string, Point>>();

/** `drawnFeetOffset` of a figure facing `direction`, measured on its standing picture and kept for the scene. */
export function figureFeetOffset(
  scene: Phaser.Scene,
  figure: { id: string; size: { width: number; height: number }; standing: Record<string, string> },
  direction: string,
): Point {
  let cache = measured.get(scene);
  if (cache === undefined) {
    cache = new Map();
    measured.set(scene, cache);
  }
  const id = `${figure.id}:${direction}`;
  const known = cache.get(id);
  if (known !== undefined) return known;
  const key = figure.standing[direction];
  let feet: Point | undefined;
  if (key !== undefined) {
    const ref = pictureRef(scene, key);
    try {
      feet = visibleFeet(figure.size.width, figure.size.height, (x, y) =>
        scene.textures.getPixelAlpha(x, y, ref.texture, ref.frame),
      );
    } catch {
      feet = undefined;
    }
  }
  const offset = drawnFeetOffset(feet, figure.size);
  // A picture not loaded yet is not kept: the next frame measures again.
  if (feet !== undefined) cache.set(id, offset);
  return offset;
}
