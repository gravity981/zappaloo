// The way of a walk on a map (GAME-10): the grid of the cells the avatar fits, the steps between two cells that a
// clear line allows, and the waypoints of a walk from where the avatar stands. Tap-to-move, the walk to an object
// and the wandering figures all use it, so a border or a thin wall between two cell centres is never crossed.
//
// The cells are small squares of the screen, not the diamonds of the tiles (story 6.2f.1b): a cell is a few pixels
// across, so a passage the avatar fits (about 13 px wide) holds a cell centre and can be walked, where a tile cell
// (36 px across its edge) skipped it.
import { clearLine, playerCollisionEllipse, walkable, type Obstacles } from "./collision.ts";
import { mapBounds, type Point, type TileSize } from "./geometry.ts";
import { cellKey, type Cell, type Grid } from "./pathfinding.ts";

/** The part of a parsed map that the walks use. */
export interface NavigableMap {
  size: TileSize;
  columns: number;
  rows: number;
  obstacles: Obstacles;
}

/** The distance between the samples of a clear-line check, in pixels. */
const SAMPLE_STEP = 2;

/**
 * The distance between the samples of the check of a step between two neighbouring cells, in pixels. The avatar's
 * footprint is at least 6.4 px across, so the footprints of samples 2 px apart overlap and a thin wall between two
 * cell centres cannot slip through.
 */
const STEP_SAMPLE = 2;

/**
 * The side of a navigation cell, in pixels (decided 2026-12-01 by measuring on the event's world: 8 px puts a cell
 * centre in every passage the avatar fits with at least 8 px to spare, and the search stays fast, see 3.5).
 */
export const NAVIGATION_CELL = 8;

/** The grid of a map with the geometry of its cells, so that points and cells convert in both directions. */
export interface NavigationGrid extends Grid {
  /** The side of a cell, in pixels. */
  cellSize: number;
  /** The cell a point of the screen lies in (it may lie outside the grid). */
  cellAt: (point: Point) => Cell;
  /** The centre of a cell. */
  centreOf: (cell: Cell) => Point;
}

/** The steps whose result is kept: east, south, south-east and south-west. The other four are these, reversed. */
const FORWARD: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [1, 1],
  [-1, 1],
];

/**
 * The grid of a map: a cell is walkable when the avatar fits its centre; a step is passable when the line between
 * the centres is clear. Both are worked out once per cell and step (they are asked again and again by the
 * searches, in both directions), in arrays numbered row by row.
 */
export function navigationGrid(map: NavigableMap): NavigationGrid {
  const { size, obstacles } = map;
  const bounds = mapBounds(map.columns, map.rows, size);
  const cellSize = NAVIGATION_CELL;
  const columns = Math.ceil(bounds.width / cellSize);
  const rows = Math.ceil(bounds.height / cellSize);
  const centreOf = (cell: Cell): Point => ({
    x: bounds.x + (cell.column + 0.5) * cellSize,
    y: bounds.y + (cell.row + 0.5) * cellSize,
  });
  // 0 not worked out yet, 1 yes, 2 no.
  const fits = new Uint8Array(columns * rows);
  const passes = new Uint8Array(columns * rows * FORWARD.length);
  const inside = (cell: Cell) =>
    cell.column >= 0 && cell.row >= 0 && cell.column < columns && cell.row < rows;
  return {
    columns,
    rows,
    cellSize,
    cellAt: (point) => ({
      column: Math.floor((point.x - bounds.x) / cellSize),
      row: Math.floor((point.y - bounds.y) / cellSize),
    }),
    centreOf,
    walkable: (cell) => {
      if (!inside(cell)) return false;
      const index = cell.row * columns + cell.column;
      const known = fits[index];
      if (known !== undefined && known !== 0) return known === 1;
      const result = walkable(obstacles, playerCollisionEllipse(centreOf(cell), size.width));
      fits[index] = result ? 1 : 2;
      return result;
    },
    passable: (from, to) => {
      if (!inside(from) || !inside(to)) return false;
      // A line is clear in both directions or in none, so a step is kept under the cell it goes forward from.
      let base = from;
      let stepColumn = to.column - from.column;
      let stepRow = to.row - from.row;
      if (stepRow < 0 || (stepRow === 0 && stepColumn < 0)) {
        base = to;
        stepColumn = -stepColumn;
        stepRow = -stepRow;
      }
      const direction = FORWARD.findIndex(([c, r]) => c === stepColumn && r === stepRow);
      if (direction < 0) return false;
      const index = (base.row * columns + base.column) * FORWARD.length + direction;
      const known = passes[index];
      if (known !== undefined && known !== 0) return known === 1;
      const result = clearLine(obstacles, centreOf(from), centreOf(to), size.width, STEP_SAMPLE);
      passes[index] = result ? 1 : 2;
      return result;
    },
  };
}

/**
 * The cells a walk starts from when the avatar stands at `position` (GAME-23): its own cell and the two rings around
 * it (a square of 5 × 5 cells), where the avatar fits the centre and a clear line leads there from where it stands.
 * The steps of the search are checked from cell centre to cell centre, so searching from the avatar's cell alone
 * would fail whenever it stands beside an obstacle in a cell whose centre is blocked or cut off, as it does after
 * walking to the edge of a building. Without any such cell, the avatar's own cell is the start.
 */
export function startCells(map: NavigableMap, grid: NavigationGrid, position: Point): Cell[] {
  const { size, obstacles } = map;
  const own = grid.cellAt(position);
  const cells: Cell[] = [];
  for (let column = own.column - 2; column <= own.column + 2; column++) {
    for (let row = own.row - 2; row <= own.row + 2; row++) {
      const cell = { column, row };
      if (!grid.walkable(cell)) continue;
      if (clearLine(obstacles, position, grid.centreOf(cell), size.width, SAMPLE_STEP)) {
        cells.push(cell);
      }
    }
  }
  return cells.length > 0 ? cells : [own];
}

/** How far from the tapped point a blocked tap may lead, in tile widths (GAME-23). */
export const NEAREST_RADIUS_TILES = 3;

/** Where a blocked tap leads: the point to walk to, and the reachable cell that a path leads to before it (GAME-23). */
export interface NearestTarget {
  point: Point;
  /** The reachable cell the point was found from: the path goes to this cell, and then in a line to the point. */
  cell: Cell;
}

/**
 * Where a tap on a blocked or unreachable point leads (GAME-23): the point nearest to `tapped`, within
 * {@link NEAREST_RADIUS_TILES} tile widths of it, that the avatar fits on and that lies in one of the `reachable`
 * cells (the keys from `reachableCells`), or undefined when there is none. Of each reachable cell the point is its
 * centre, moved towards the tapped point as far as a clear line for the avatar's footprint allows (by at most one
 * cell), so a tap on a house leads to the ground in front of it and never through a wall to its far side.
 */
export function nearestReachablePoint(
  map: NavigableMap,
  grid: NavigationGrid,
  reachable: ReadonlySet<string>,
  tapped: Point,
): NearestTarget | undefined {
  const { size, obstacles } = map;
  const radius = NEAREST_RADIUS_TILES * size.width;
  // A point is moved past the centre of its cell by at most one cell. So no candidate whose centre is farther than
  // that beyond the best point found so far can beat it, and the search can stop there.
  const advance = grid.cellSize;
  const window = Math.ceil((radius + grid.cellSize) / grid.cellSize) + 1;
  const tappedCell = grid.cellAt(tapped);
  const candidates: { cell: Cell; centre: Point; distance: number }[] = [];
  for (let column = tappedCell.column - window; column <= tappedCell.column + window; column++) {
    for (let row = tappedCell.row - window; row <= tappedCell.row + window; row++) {
      const cell = { column, row };
      if (!reachable.has(cellKey(cell))) continue;
      const centre = grid.centreOf(cell);
      const distance = Math.hypot(centre.x - tapped.x, centre.y - tapped.y);
      if (distance <= radius + advance) candidates.push({ cell, centre, distance });
    }
  }
  candidates.sort((first, second) => first.distance - second.distance);
  let best: (NearestTarget & { distance: number }) | undefined;
  for (const candidate of candidates) {
    if (best !== undefined && candidate.distance - advance > best.distance) break;
    const point = towards(obstacles, candidate.centre, tapped, size.width, advance);
    const distance = Math.hypot(point.x - tapped.x, point.y - tapped.y);
    if (distance <= radius && (best === undefined || distance < best.distance)) {
      best = { point, cell: candidate.cell, distance };
    }
  }
  return best === undefined ? undefined : { point: best.point, cell: best.cell };
}

/** The farthest point on the line from `from` towards `to` that a clear line from `from` leads to. */
function towards(
  obstacles: NavigableMap["obstacles"],
  from: Point,
  to: Point,
  tileWidth: number,
  maxAdvance: number,
): Point {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  // The farthest the point may go: the tapped point itself, or `maxAdvance` towards it.
  const limit = length <= maxAdvance ? 1 : maxAdvance / length;
  const at = (t: number): Point =>
    t === 1 ? to : { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
  if (clearLine(obstacles, from, at(limit), tileWidth, SAMPLE_STEP)) return at(limit);
  // A prefix of a clear line is clear, so the farthest clear point can be bisected (to about a pixel).
  let near = 0;
  let far = limit;
  for (let step = 0; step < 6; step++) {
    const middle = (near + far) / 2;
    if (clearLine(obstacles, from, at(middle), tileWidth, SAMPLE_STEP)) near = middle;
    else far = middle;
  }
  return at(near);
}

/**
 * Straightens a route (GAME-22): a waypoint is dropped whenever a clear line for the avatar's footprint leads from
 * the last kept point (the start at first) to a later one, so the avatar walks straight lines and turns only where an
 * obstacle makes it necessary. The next waypoint is always kept when no later one can be reached in a line, as it
 * was before, so a route never gets longer or leaves the cells it was found on.
 */
export function smoothRoute(map: NavigableMap, start: Point, route: readonly Point[]): Point[] {
  const { size, obstacles } = map;
  const kept: Point[] = [];
  let anchor = start;
  let index = 0;
  while (index < route.length) {
    let target = index;
    for (let candidate = route.length - 1; candidate > index; candidate--) {
      const point = route[candidate];
      if (point !== undefined && clearLine(obstacles, anchor, point, size.width, SAMPLE_STEP)) {
        target = candidate;
        break;
      }
    }
    const point = route[target];
    if (point === undefined) break;
    kept.push(point);
    anchor = point;
    index = target + 1;
  }
  return kept;
}

/**
 * The waypoints of a walk to an exact `point` (GAME-23): along the path of cells and then in a line to the point, so the

/**
 * Drops the waypoints that lie on a straight line between their neighbours. A path over the cells is a run of steps
 * in eight directions, so most of its points are collinear; only its turns matter, and the smoothing (which tries
 * the later points of the route for each point it keeps) stays quick on a route of hundreds of cells.
 */
function turnsOnly(points: readonly Point[]): Point[] {
  const kept: Point[] = [];
  points.forEach((point, index) => {
    const before = points[index - 1];
    const after = points[index + 1];
    if (before !== undefined && after !== undefined) {
      const cross =
        (point.x - before.x) * (after.y - point.y) - (point.y - before.y) * (after.x - point.x);
      const along =
        (point.x - before.x) * (after.x - point.x) + (point.y - before.y) * (after.y - point.y);
      if (Math.abs(cross) < 1e-6 && along > 0) return;
    }
    kept.push(point);
  });
  return kept;
}

/**
 * The waypoints of a walk to an exact `point` (GAME-23): along the path of cells and then in a line to the point, so the
 * avatar stops where the player tapped. When the last stretch to the point is blocked, the walk ends at the centre of
 * the last cell instead.
 */
export function routeToPoint(
  map: NavigableMap,
  grid: NavigationGrid,
  start: Point,
  cells: readonly Cell[],
  point: Point,
): Point[] {
  return walkRoute(map, grid, start, cells, point) ?? walkRoute(map, grid, start, cells) ?? [];
}

/**
 * The waypoints of a walk from `start` along a path of cells (its first cell is the avatar's own cell, or one of the
 * cells it can start from, see `startCells`). A first stretch that a clear line cannot take goes through the centre of
 * the own cell first. With `end`, the walk goes on to
 * `end`, and is refused (undefined) when the last stretch to it is blocked. The waypoints are then smoothed
 * (`smoothRoute`).
 */
export function walkRoute(
  map: NavigableMap,
  grid: NavigationGrid,
  start: Point,
  cells: readonly Cell[],
  end?: Point,
): Point[] | undefined {
  const { size, obstacles } = map;
  const startCell = cells[0];
  const own = grid.cellAt(start);
  // The avatar stands in its own cell, so that one is no waypoint. A path may also begin at a neighbouring cell (see
  // startCells): that cell is the first waypoint, and a walk to it is a walk to its centre.
  const standsIn = startCell?.column === own.column && startCell.row === own.row;
  const points = (standsIn ? cells.slice(1) : cells).map((cell) => grid.centreOf(cell));
  const first = points[0];
  if (
    standsIn &&
    first !== undefined &&
    !clearLine(obstacles, start, first, size.width, SAMPLE_STEP)
  ) {
    points.unshift(grid.centreOf(startCell));
  }
  if (end !== undefined) {
    const from = points[points.length - 1] ?? start;
    if (!clearLine(obstacles, from, end, size.width, SAMPLE_STEP)) return undefined;
    points.push(end);
  }
  return smoothRoute(map, start, turnsOnly(points));
}

/**
 * Checks every step from each of the `cells` (keys, as `reachableCells` gives them) to a walkable neighbour, so the
 * cache of the grid is complete and later searches find all of it ready. The flood fill checks only the steps it
 * takes; a search needs many more (story 6.2f.1b). Meant for the loading screen.
 */
export function warmSteps(grid: NavigationGrid, cells: ReadonlySet<string>): void {
  for (const key of cells) {
    const [column, row] = key.split(",").map(Number);
    if (column === undefined || row === undefined) continue;
    for (const [stepColumn, stepRow] of FORWARD) {
      const to = { column: column + stepColumn, row: row + stepRow };
      if (grid.walkable(to)) grid.passable?.({ column, row }, to);
    }
  }
}
