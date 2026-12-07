// The guide of a face tile (MAP-37, decision 24): the lower outline of its paint, which says where the rock face
// stands on the ground. The bottom corner of its cell is not the foot: in the world project's art the paint ends up to
// 17 px above it.
import type { Point } from "./geometry.ts";

/** A pixel with at least this alpha (0 – 255) is paint, as for the silhouettes (GAME-42). */
export const FACE_OPAQUE = 32;
/** The distance between two points of the outline, in pixels: the outline follows a slope, not every pixel. */
const STEP = 4;

/**
 * The lower outline of the opaque pixels of a picture of `width` × `height`, as a polyline from left to right in the
 * picture's own pixels: for every `STEP`-th column that holds paint, the bottom edge of its lowest opaque pixel (the
 * last column is always in). Columns without paint are skipped, the line spans them. Undefined for a picture with no
 * paint at all.
 */
export function lowerOutline(
  alphaAt: (x: number, y: number) => number,
  width: number,
  height: number,
): Point[] | undefined {
  const bottomOf = (x: number): number | undefined => {
    for (let y = height - 1; y >= 0; y--) if (alphaAt(x, y) >= FACE_OPAQUE) return y + 1;
    return undefined;
  };
  const points: Point[] = [];
  let last: Point | undefined;
  for (let x = 0; x < width; x++) {
    const y = bottomOf(x);
    if (y === undefined) continue;
    last = { x, y };
    if (points.length === 0 || x % STEP === 0) points.push(last);
  }
  if (last === undefined) return undefined;
  if (points.at(-1) !== last) points.push(last);
  return points;
}
