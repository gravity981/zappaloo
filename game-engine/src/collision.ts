// Collisions of a map (sw-architecture.md 14.4, GAME-02): the cells of the `collision` tile layer, collision
// rectangles and polygons (and the collision guides of placed tiles) block their inside; a border blocks its
// outline in both directions while its inside stays walkable. The player's collision footprint is an ellipse
// centered 2 pixels left of its logical feet.
import { pixelToTile, pointInPolygon, tileToPixel, type Point, type TileSize } from "./geometry.ts";

export interface Obstacles {
  size: TileSize;
  /** The map's size in tiles. Outside the map everything is blocked. */
  columns: number;
  rows: number;
  /** The cells (`"column,row"`) that the collision tile layer blocks. */
  blockedCells: ReadonlySet<string>;
  /** Closed polygons whose inside blocks. */
  solids: readonly (readonly Point[])[];
  /** Closed polygons whose outline blocks; their inside is walkable. */
  borders: readonly (readonly Point[])[];
}

/** The player's horizontal and vertical collision radii, in tile widths (GAME-02). */
export const PLAYER_COLLISION_RADII_TILES = { x: 0.1, y: 0.05 } as const;
const PLAYER_COLLISION_CENTER_OFFSET = { x: -2, y: 0 } as const;

export interface PlayerCollisionEllipse {
  center: Point;
  radiusX: number;
  radiusY: number;
}

export function playerCollisionEllipse(feet: Point, tileWidth: number): PlayerCollisionEllipse {
  return {
    center: {
      x: feet.x + PLAYER_COLLISION_CENTER_OFFSET.x,
      y: feet.y + PLAYER_COLLISION_CENTER_OFFSET.y,
    },
    radiusX: tileWidth * PLAYER_COLLISION_RADII_TILES.x,
    radiusY: tileWidth * PLAYER_COLLISION_RADII_TILES.y,
  };
}

/** The sample points of the player's collision ellipse. */
const ELLIPSE_SAMPLES = 16;
const SAMPLE_COS = Array.from({ length: ELLIPSE_SAMPLES }, (_, i) =>
  Math.cos((i / ELLIPSE_SAMPLES) * Math.PI * 2),
);
const SAMPLE_SIN = Array.from({ length: ELLIPSE_SAMPLES }, (_, i) =>
  Math.sin((i / ELLIPSE_SAMPLES) * Math.PI * 2),
);

function distanceToEllipseOutline(
  ellipse: PlayerCollisionEllipse,
  polygon: readonly Point[],
): number {
  const { center, radiusX, radiusY } = ellipse;
  let minimum = Number.POSITIVE_INFINITY;
  for (let i = 0; i < polygon.length; i++) {
    const start = polygon[i];
    const end = polygon[(i + 1) % polygon.length];
    if (start === undefined || end === undefined) continue;

    const ax = (start.x - center.x) / radiusX;
    const ay = (start.y - center.y) / radiusY;
    const dx = (end.x - start.x) / radiusX;
    const dy = (end.y - start.y) / radiusY;
    const lengthSquared = dx * dx + dy * dy;
    const t =
      lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSquared));
    minimum = Math.min(minimum, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return minimum;
}

/** The side of a bucket of the polygon index, in pixels (about two tile widths). */
const BUCKET = 128;

/** The polygons of one kind, sorted into buckets by their bounding boxes, so a test looks only at the ones nearby. */
interface PolygonIndex {
  polygons: readonly (readonly Point[])[];
  boxes: { left: number; top: number; right: number; bottom: number }[];
  buckets: Map<number, number[]>;
  /** The last query that visited a polygon, so that one that lies in several buckets is tested once. */
  stamps: Uint32Array;
  query: number;
}

/** The key of a bucket; the coordinates are far inside the range of 2^15 buckets. */
function bucketKey(column: number, row: number): number {
  return (column + 32768) * 65536 + (row + 32768);
}

function buildIndex(polygons: readonly (readonly Point[])[]): PolygonIndex {
  const boxes: PolygonIndex["boxes"] = [];
  const buckets = new Map<number, number[]>();
  polygons.forEach((polygon, index) => {
    let left = Number.POSITIVE_INFINITY;
    let top = Number.POSITIVE_INFINITY;
    let right = Number.NEGATIVE_INFINITY;
    let bottom = Number.NEGATIVE_INFINITY;
    for (const point of polygon) {
      left = Math.min(left, point.x);
      top = Math.min(top, point.y);
      right = Math.max(right, point.x);
      bottom = Math.max(bottom, point.y);
    }
    boxes[index] = { left, top, right, bottom };
    if (polygon.length === 0) return;
    for (let column = Math.floor(left / BUCKET); column <= Math.floor(right / BUCKET); column++) {
      for (let row = Math.floor(top / BUCKET); row <= Math.floor(bottom / BUCKET); row++) {
        const key = bucketKey(column, row);
        const list = buckets.get(key);
        if (list === undefined) buckets.set(key, [index]);
        else list.push(index);
      }
    }
  });
  return { polygons, boxes, buckets, stamps: new Uint32Array(polygons.length), query: 0 };
}

interface ObstacleIndex {
  solids: PolygonIndex;
  borders: PolygonIndex;
  /** The tile layer's blocked cells as a bitmap, row by row, for a lookup without building a text key. */
  blockedCells: ReadonlySet<string>;
  bitmap: Uint8Array;
}

const indexes = new WeakMap<Obstacles, ObstacleIndex>();

function buildBitmap(obstacles: Obstacles): Uint8Array {
  const bitmap = new Uint8Array(obstacles.columns * obstacles.rows);
  for (const key of obstacles.blockedCells) {
    const [column, row] = key.split(",").map(Number);
    if (column === undefined || row === undefined) continue;
    if (column < 0 || row < 0 || column >= obstacles.columns || row >= obstacles.rows) continue;
    bitmap[row * obstacles.columns + column] = 1;
  }
  return bitmap;
}

/** The polygon index of a map's obstacles, built on first use; rebuilt when the lists have changed. */
function indexOf(obstacles: Obstacles): ObstacleIndex {
  const known = indexes.get(obstacles);
  if (
    known?.solids.polygons === obstacles.solids &&
    known.borders.polygons === obstacles.borders &&
    known.solids.stamps.length === obstacles.solids.length &&
    known.borders.stamps.length === obstacles.borders.length &&
    known.blockedCells === obstacles.blockedCells &&
    known.bitmap.length === obstacles.columns * obstacles.rows
  ) {
    return known;
  }
  const built: ObstacleIndex = {
    solids: buildIndex(obstacles.solids),
    borders: buildIndex(obstacles.borders),
    blockedCells: obstacles.blockedCells,
    bitmap: buildBitmap(obstacles),
  };
  indexes.set(obstacles, built);
  return built;
}

/** Whether some polygon of the index near the ellipse satisfies `hit`. A polygon only matters when its box meets the ellipse's. */
function nearHit(
  index: PolygonIndex,
  ellipse: PlayerCollisionEllipse,
  hit: (polygon: readonly Point[]) => boolean,
): boolean {
  if (index.polygons.length === 0) return false;
  const { center, radiusX, radiusY } = ellipse;
  // One pixel more than the ellipse: a polygon is hit when its outline is closer than 1 (in the ellipse's units).
  const left = center.x - radiusX - 1;
  const right = center.x + radiusX + 1;
  const top = center.y - radiusY - 1;
  const bottom = center.y + radiusY + 1;
  const stamp = ++index.query;
  for (let column = Math.floor(left / BUCKET); column <= Math.floor(right / BUCKET); column++) {
    for (let row = Math.floor(top / BUCKET); row <= Math.floor(bottom / BUCKET); row++) {
      const list = index.buckets.get(bucketKey(column, row));
      if (list === undefined) continue;
      for (const polygon of list) {
        if (index.stamps[polygon] === stamp) continue;
        index.stamps[polygon] = stamp;
        const box = index.boxes[polygon];
        if (
          box === undefined ||
          box.left > right ||
          box.right < left ||
          box.top > bottom ||
          box.bottom < top
        ) {
          continue;
        }
        const shape = index.polygons[polygon];
        if (shape !== undefined && hit(shape)) return true;
      }
    }
  }
  return false;
}

/** Whether the player's collision ellipse touches a blocked shape. */
export function blocked(obstacles: Obstacles, ellipse: PlayerCollisionEllipse): boolean {
  const { center, radiusX, radiusY } = ellipse;
  const { solids, borders, bitmap } = indexOf(obstacles);
  // The tile layer and the map's edge: the centre and 16 points on the ellipse's outline.
  for (let i = -1; i < ELLIPSE_SAMPLES; i++) {
    const point =
      i < 0
        ? center
        : {
            x: center.x + (SAMPLE_COS[i] ?? 0) * radiusX,
            y: center.y + (SAMPLE_SIN[i] ?? 0) * radiusY,
          };
    const { column, row } = cellOf(point, obstacles.size);
    if (column < 0 || row < 0 || column >= obstacles.columns || row >= obstacles.rows) return true;
    if (bitmap[row * obstacles.columns + column] === 1) return true;
  }
  return (
    nearHit(
      solids,
      ellipse,
      (solid) => pointInPolygon(center, solid) || distanceToEllipseOutline(ellipse, solid) < 1,
    ) || nearHit(borders, ellipse, (border) => distanceToEllipseOutline(ellipse, border) < 1)
  );
}

/** Whether the player may stand at the feet position described by this collision ellipse. */
export function walkable(obstacles: Obstacles, ellipse: PlayerCollisionEllipse): boolean {
  return !blocked(obstacles, ellipse);
}

/** The cell of a point in pixel space, as tile column and row. */
/**
 * The cell a point of the screen lies in. The cell (column, row) is the diamond whose centre is the tile corner
 * (column + 1, row), where Phaser draws it: its top corner is the tile corner (column, row).
 */
export function cellOf(point: Point, size: TileSize): { column: number; row: number } {
  const tile = pixelToTile(point, size);
  return { column: Math.floor(tile.x - 0.5), row: Math.floor(tile.y + 0.5) };
}

/** The pixel position of the centre of a cell (see cellOf). */
export function cellCentre(column: number, row: number, size: TileSize): Point {
  return tileToPixel({ x: column + 1, y: row }, size);
}

/** Whether the segment from `a` to `b` is free of obstacles, sampled every `step` pixels. */
export function clearLine(
  obstacles: Obstacles,
  a: Point,
  b: Point,
  tileWidth: number,
  step: number,
): boolean {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const parts = Math.max(1, Math.ceil(length / step));
  for (let i = 1; i <= parts; i++) {
    const t = i / parts;
    const point = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    if (blocked(obstacles, playerCollisionEllipse(point, tileWidth))) return false;
  }
  return true;
}
