// Clickable objects in play (sw-architecture.md 14.2, GAME-06, GAME-15, GAME-16): which object a tap or press
// means, where the avatar stops, and when it has arrived. Pure: it reads the parsed map and points.
import { gameRandom } from "./random.ts";
import type { WorldObjectAction } from "@zappaloo/shared";
import { distanceToOutline, pointInPolygon, type Point } from "./geometry.ts";
import type { ClickableArea, ParsedMap } from "./map-model.ts";

/** How far beside an object a tap still means it, in pixels: small objects are hard to hit with a finger. */
export const TAP_TOLERANCE = 12;

/** The distance of a point from an object's shape: 0 inside it. */
export function distanceTo(area: ClickableArea, point: Point): number {
  return pointInPolygon(point, area.polygon) ? 0 : distanceToOutline(point, area.polygon);
}

/**
 * How far beside a visible pixel of a tile object's picture a tap still means the object, in map pixels (story
 * 6.2g.1): 8 CSS pixels at the zoom of 2, so that thin parts such as wheels can be hit with a finger.
 */
export const PICTURE_TAP_TOLERANCE = 4;

/**
 * How near a portal's approach point the figure must stand for the portal to be taken, in map pixels (story 6.2g.1):
 * on it, or on the point the walk to it ended at when the approach point cannot be reached.
 */
export const PORTAL_ARRIVAL = 4;

/**
 * A tile object's picture where it is drawn now (story 6.2g.1): its top left in map pixels, its size in its own
 * pixels, the map pixels per picture pixel, and the alpha (0 to 255) of each of its pixels.
 */
export interface PlacedPicture {
  x: number;
  y: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  alphaAt: (x: number, y: number) => number;
}

/**
 * The distance of a point from the nearest visible pixel (alpha above 0) of a placed picture, in map pixels: 0 on a
 * visible pixel, Infinity when none lies within `max`. Only the pixels within `max` of the point are read.
 */
export function distanceToPicture(picture: PlacedPicture, point: Point, max: number): number {
  const { x, y, width, height, scaleX, scaleY } = picture;
  const left = Math.max(0, Math.floor((point.x - max - x) / scaleX));
  const right = Math.min(width - 1, Math.floor((point.x + max - x) / scaleX));
  const top = Math.max(0, Math.floor((point.y - max - y) / scaleY));
  const bottom = Math.min(height - 1, Math.floor((point.y + max - y) / scaleY));
  let best = Infinity;
  for (let py = top; py <= bottom; py++) {
    for (let px = left; px <= right; px++) {
      if (picture.alphaAt(px, py) <= 0) continue;
      // The distance to the pixel's square, 0 inside it.
      const x0 = x + px * scaleX;
      const y0 = y + py * scaleY;
      const dx = Math.max(x0 - point.x, 0, point.x - (x0 + scaleX));
      const dy = Math.max(y0 - point.y, 0, point.y - (y0 + scaleY));
      best = Math.min(best, Math.hypot(dx, dy));
    }
  }
  return best <= max ? best : Infinity;
}

/**
 * The point of a picture that a tap on its indicator or bubble taps (story 6.2g.1, GAME-26): the centre of the
 * visible pixel nearest the picture's centre, in map pixels; undefined when the picture has no visible pixel.
 */
export function visiblePoint(picture: PlacedPicture): Point | undefined {
  const { x, y, width, height, scaleX, scaleY } = picture;
  let best: Point | undefined;
  let bestDistance = Infinity;
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      if (picture.alphaAt(px, py) <= 0) continue;
      const distance = Math.hypot(px + 0.5 - width / 2, py + 0.5 - height / 2);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { x: x + (px + 0.5) * scaleX, y: y + (py + 0.5) * scaleY };
      }
    }
  }
  return best;
}

/**
 * The clickable object a tap at the point means (GAME-16): the nearest one within the tolerance. A tile object counts
 * by the visible pixels of its picture where it is drawn now (`pictureOf`, story 6.2g.1), so a tap on its transparent
 * canvas means the ground; an object without a picture, or whose picture cannot be read, counts by its shape.
 */
export function clickableAt(
  map: ParsedMap,
  point: Point,
  pictureOf: (area: ClickableArea) => PlacedPicture | undefined = () => undefined,
): ClickableArea | undefined {
  let best: ClickableArea | undefined;
  let bestDistance = Infinity;
  for (const area of map.clickables) {
    const picture = area.objectId === undefined ? undefined : pictureOf(area);
    const distance =
      picture === undefined
        ? distanceTo(area, point)
        : distanceToPicture(picture, point, PICTURE_TAP_TOLERANCE);
    const tolerance = picture === undefined ? TAP_TOLERANCE : PICTURE_TAP_TOLERANCE;
    if (distance <= tolerance && distance <= bestDistance) {
      best = area;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * The clickable object in front of the avatar, for Enter or Space (GAME-16): the nearest one whose shape or approach
 * point is within one tile width of the avatar's feet. A portal counts by its approach point only (story 6.2g.1).
 */
export function clickableInReach(map: ParsedMap, feet: Point): ClickableArea | undefined {
  const reach = map.size.width;
  let best: ClickableArea | undefined;
  let bestDistance = reach;
  for (const area of map.clickables) {
    const toApproach = Math.hypot(area.approach.x - feet.x, area.approach.y - feet.y);
    const distance =
      area.portal === undefined ? Math.min(distanceTo(area, feet), toApproach) : toApproach;
    if (distance <= bestDistance) {
      best = area;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Whether a walk to an object has ended where the action may run: at the approach point, or, when something
 * blocked the way, still within one tile width of the object itself. A portal is taken only on the spot the walk
 * led to (`goal`: its approach point, or the nearest reachable point when that cannot be reached), story 6.2g.1.
 */
export function arrivedAt(
  map: ParsedMap,
  area: ClickableArea,
  feet: Point,
  goal: Point = area.approach,
): boolean {
  if (area.portal !== undefined) {
    return Math.hypot(goal.x - feet.x, goal.y - feet.y) <= PORTAL_ARRIVAL;
  }
  const reach = map.size.width;
  return (
    Math.hypot(area.approach.x - feet.x, area.approach.y - feet.y) <= reach ||
    distanceTo(area, feet) <= reach
  );
}

/**
 * The item the avatar stands on (GAME-47): the nearest one whose foot point, the bottom centre of its picture, is
 * within `radius` of the avatar's feet. Walking onto an item picks it up.
 */
export function collectibleUnder(
  areas: readonly ClickableArea[],
  feet: Point,
  radius: number,
): ClickableArea | undefined {
  let best: ClickableArea | undefined;
  let bestDistance = radius;
  for (const area of areas) {
    const xs = area.polygon.map((point) => point.x);
    const ys = area.polygon.map((point) => point.y);
    const distance = Math.hypot(
      (Math.min(...xs) + Math.max(...xs)) / 2 - feet.x,
      Math.max(...ys) - feet.y,
    );
    if (distance <= bestDistance) {
      best = area;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * What activating the object does: the admin's assignment (by `map/object`), or the preset of the Tiled file
 * (MAP-15). An object without either does nothing.
 */
export function actionOf(
  actions: ReadonlyMap<string, WorldObjectAction>,
  mapId: string,
  area: ClickableArea,
): WorldObjectAction {
  return actions.get(`${mapId}/${area.name}`) ?? area.preset ?? { kind: "none" };
}

/** At most this many sparkles are visible at the same time (GAME-15). */
export const MAX_SPARKLES = 5;

/** The random time in milliseconds until the next sparkle appears (GAME-15): 0.15 to 0.45 seconds. */
export function nextSparkleDelay(random: () => number = gameRandom): number {
  return 150 + random() * 300;
}

/** The random time in milliseconds until a shine passes over an object (GAME-15): 3 to 7 seconds. */
export function nextShineDelay(random: () => number = gameRandom): number {
  return 3000 + random() * 4000;
}

/**
 * The gradient of a shine at `progress` (0 to 1) of its sweep over a picture of the given size (GAME-15): a
 * diagonal band of light, as the start and end of a linear gradient, that is wholly before the picture at 0 and
 * wholly behind it at 1. The band is painted only where the picture is opaque, so transparent pixels stay dark.
 */
export function shineGradient(
  width: number,
  height: number,
  progress: number,
): { x0: number; y0: number; x1: number; y1: number } {
  // The axis of the sweep runs left to right and down, so the band stands slanted.
  const axis = { x: Math.cos(Math.PI / 6), y: Math.sin(Math.PI / 6) };
  const length = width * axis.x + height * axis.y;
  const band = Math.max(8, width * 0.3);
  const centre = -band + (length + 2 * band) * progress;
  return {
    x0: axis.x * (centre - band),
    y0: axis.y * (centre - band),
    x1: axis.x * (centre + band),
    y1: axis.y * (centre + band),
  };
}

/**
 * The visible edge of a picture (GAME-15): the opaque pixels, sampled every `step` pixels, that have a transparent
 * pixel (or the border of the picture) one step beside them. Sparkles appear only on these, never on transparent
 * pixels. `alphaAt` gives the alpha (0 to 255) of a pixel of the picture.
 */
export function visibleEdge(
  alphaAt: (x: number, y: number) => number,
  width: number,
  height: number,
  step = 2,
  threshold = 128,
): Point[] {
  const opaque = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < width && y < height && alphaAt(x, y) >= threshold;
  const edge: Point[] = [];
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      if (!opaque(x, y)) continue;
      if (
        !opaque(x - step, y) ||
        !opaque(x + step, y) ||
        !opaque(x, y - step) ||
        !opaque(x, y + step)
      ) {
        edge.push({ x, y });
      }
    }
  }
  return edge;
}
