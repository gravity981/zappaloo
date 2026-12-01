// The marker of a wall near the player (GAME-49, MAP-28): a red line on the ground along the wall's outline around the
// point nearest to the player, going on round a corner, and behind the line, on the side of the wall, a stripe of red and
// white diagonal bands 10 pixels wide. Line and stripe fade out towards the ends of the stretch and towards the back of
// the stripe, and the whole marker fades in as the player comes near and out as they leave. The bands are fixed to the
// wall (counted from the start of each edge), so they do not move with the player; only the stretch that shows does.
// This is the geometry; GameScene draws it.
import type { Point } from "./geometry.ts";

/** The stripe is this wide (behind the line) and its bands this long along it, in map pixels. */
export const STRIPE_WIDTH = 10;
export const STRIPE_BAND = 5;
/** The stripe is drawn in this many layers of equal width, each fainter than the one before towards the back. */
export const STRIPE_LAYERS = 5;
/** The marker is seen from this far, in tile widths, and fully shown when the player is this near to the wall. */
export const NEAR_TILES = 1.5;
export const FULL_TILES = 0.25;
export const MARKER_RED = 0xe0262d;
export const MARKER_WHITE = 0xffffff;

/** How much of the marker shows when the player is `distance` pixels from the wall: 1 near, 0 from `NEAR_TILES` on. */
export function proximityAlpha(distance: number, tileWidth: number): number {
  const full = FULL_TILES * tileWidth;
  const near = NEAR_TILES * tileWidth;
  if (distance <= full) return 1;
  if (distance >= near) return 0;
  return 1 - (distance - full) / (near - full);
}

/** One piece of the stripe: a slanted quadrilateral, its colour and its own opacity (before the marker's). */
export interface MarkerQuad {
  points: [Point, Point, Point, Point];
  colour: number;
  alpha: number;
}

/** One piece of the red line and its own opacity. */
export interface MarkerLine {
  a: Point;
  b: Point;
  alpha: number;
}

export interface WallMarker {
  /** How far the player is from the wall, in pixels. */
  distance: number;
  quads: MarkerQuad[];
  lines: MarkerLine[];
}

interface Edge {
  start: Point;
  /** The unit direction of the edge and its length. */
  dx: number;
  dy: number;
  length: number;
  /** The distance of the edge's start from the start of the outline. */
  at: number;
}

/**
 * The marker of the wall `polygon` for a player standing at `from`: the stretch of the outline `reach` pixels to each
 * side of the nearest point (it goes on round a corner, onto the next edge), the red line along it and the stripe behind
 * it on the side away from the player. Undefined for a polygon without a usable edge.
 */
export function wallMarker(
  polygon: readonly Point[],
  from: Point,
  reach: number,
): WallMarker | undefined {
  const edges: Edge[] = [];
  let total = 0;
  for (let index = 0; index < polygon.length; index++) {
    const start = polygon[index];
    const end = polygon[(index + 1) % polygon.length];
    if (start === undefined || end === undefined) continue;
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    if (length === 0) continue;
    edges.push({
      start,
      dx: (end.x - start.x) / length,
      dy: (end.y - start.y) / length,
      length,
      at: total,
    });
    total += length;
  }
  if (edges.length === 0) return undefined;

  // The nearest point of the outline, as a distance along it, and which side of the wall the player is on.
  let nearest = { distance: Number.POSITIVE_INFINITY, along: 0, side: 1 };
  for (const edge of edges) {
    const t = Math.max(
      0,
      Math.min(edge.length, (from.x - edge.start.x) * edge.dx + (from.y - edge.start.y) * edge.dy),
    );
    const x = edge.start.x + edge.dx * t;
    const y = edge.start.y + edge.dy * t;
    const distance = Math.hypot(x - from.x, y - from.y);
    if (distance < nearest.distance) {
      const side = -edge.dy * (from.x - edge.start.x) + edge.dx * (from.y - edge.start.y);
      nearest = { distance, along: edge.at + t, side: side >= 0 ? 1 : -1 };
    }
  }
  // The stripe lies behind the line, on the side the player is not on; every edge turns the same way round the outline.
  const back = (edge: Edge): Point => ({ x: edge.dy * nearest.side, y: -edge.dx * nearest.side });

  const half = Math.min(reach, total / 2);
  const quads: MarkerQuad[] = [];
  const lines: MarkerLine[] = [];
  for (const edge of edges) {
    // The edge lies in the stretch from `nearest.along - half` to `nearest.along + half`, once round the outline,
    // before it or after it (the outline is a loop, so the stretch goes on round the corner and past the start).
    for (const turn of [-total, 0, total]) {
      const from0 = Math.max(0, nearest.along - half - (edge.at + turn));
      const to0 = Math.min(edge.length, nearest.along + half - (edge.at + turn));
      if (to0 <= from0) continue;
      const normal = back(edge);
      const place = (t: number, depth: number): Point => {
        const along = Math.max(0, Math.min(edge.length, t));
        return {
          x: edge.start.x + edge.dx * along + normal.x * depth,
          y: edge.start.y + edge.dy * along + normal.y * depth,
        };
      };
      // The pieces, cut at the bands, which count from the start of the edge: they stay where they are.
      const first = Math.floor(from0 / STRIPE_BAND);
      for (let band = first; band * STRIPE_BAND < to0; band++) {
        const a = Math.max(from0, band * STRIPE_BAND);
        const b = Math.min(to0, (band + 1) * STRIPE_BAND);
        if (b <= a) continue;
        // Towards the ends of the stretch the marker fades out.
        const middle = edge.at + turn + (a + b) / 2;
        const fade = Math.max(0, 1 - Math.abs(middle - nearest.along) / half);
        lines.push({ a: place(a, 0), b: place(b, 0), alpha: fade });
        const colour = band % 2 === 0 ? MARKER_RED : MARKER_WHITE;
        for (let layer = 0; layer < STRIPE_LAYERS; layer++) {
          const near = (layer * STRIPE_WIDTH) / STRIPE_LAYERS;
          const far = ((layer + 1) * STRIPE_WIDTH) / STRIPE_LAYERS;
          quads.push({
            // The far side of a layer is shifted along the edge by its depth: the 45° slant of a barrier stripe.
            points: [
              place(a + near, near),
              place(b + near, near),
              place(b + far, far),
              place(a + far, far),
            ],
            colour,
            // Towards the back the stripe fades out.
            alpha: fade * (1 - (layer + 0.5) / STRIPE_LAYERS),
          });
        }
      }
    }
  }
  return { distance: nearest.distance, quads, lines };
}
