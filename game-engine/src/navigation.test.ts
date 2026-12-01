import { describe, expect, it } from "vitest";
import {
  cellCentre,
  cellOf,
  clearLine,
  playerCollisionEllipse,
  walkable,
  type Obstacles,
} from "./collision.ts";
import type { Point } from "./geometry.ts";
import { cellKey, findPath, reachableCells } from "./pathfinding.ts";
import {
  NAVIGATION_CELL,
  NEAREST_RADIUS_TILES,
  navigationGrid,
  nearestReachablePoint,
  routeToPoint,
  smoothRoute,
  startCells,
  walkRoute,
  type NavigableMap,
} from "./navigation.ts";

const size = { width: 64, height: 32 };

/** An 8 × 8 map of 64 × 32 tiles with the given obstacles. */
function map(extra: Partial<Obstacles> = {}): NavigableMap {
  return {
    size,
    columns: 8,
    rows: 8,
    obstacles: {
      size,
      columns: 8,
      rows: 8,
      blockedCells: new Set(),
      solids: [],
      borders: [],
      ...extra,
    },
  };
}

const centre = (column: number, row: number): Point => cellCentre(column, row, size);

/** A line of `half` pixels on each side of the middle of a → b, across it. */
function across(a: Point, b: Point, half: number): Point[] {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const dx = (b.x - a.x) / length;
  const dy = (b.y - a.y) / length;
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const side = { x: -dy * half, y: dx * half };
  return [
    { x: middle.x + side.x, y: middle.y + side.y },
    { x: middle.x - side.x, y: middle.y - side.y },
  ];
}

/** Whether every step of a path is passable on the map. */
function everyStepPasses(
  navigable: NavigableMap,
  cells: { column: number; row: number }[],
): boolean {
  const grid = navigationGrid(navigable);
  return cells.every((cell, index) => {
    const previous = cells[index - 1];
    return previous === undefined || grid.passable?.(previous, cell) !== false;
  });
}

const gridOf = (navigable: NavigableMap) => navigationGrid(navigable);

/** The centre of the navigation cell that a point lies in. */
function snapped(navigable: NavigableMap, point: Point): Point {
  const grid = gridOf(navigable);
  return grid.centreOf(grid.cellAt(point));
}

/** A cell `columns` to the east of the cell of `point`, with the point snapped to its cell's centre. */
function eastOf(navigable: NavigableMap, point: Point, columns: number) {
  const grid = gridOf(navigable);
  const own = grid.cellAt(point);
  const east = { column: own.column + columns, row: own.row };
  return { own, east, from: grid.centreOf(own), to: grid.centreOf(east) };
}

describe("the grid of cells (story 6.2f.1b, GAME-10)", () => {
  it("[GAME-10] a cell is a small square of the screen: points and cells convert in both directions", () => {
    const grid = gridOf(map());
    expect(grid.cellSize).toBe(NAVIGATION_CELL);
    const cell = { column: 120, row: 40 };
    const middle = grid.centreOf(cell);
    expect(grid.cellAt(middle)).toEqual(cell);
    expect(grid.cellAt({ x: middle.x + 3.9, y: middle.y - 3.9 })).toEqual(cell);
    expect(grid.cellAt({ x: middle.x + 4.1, y: middle.y })).toEqual({ column: 121, row: 40 });
  });

  it("[GAME-10] a passage the avatar fits, between two walls, is walkable, and the avatar walks through it", () => {
    const middle = centre(4, 4);
    // A wall of 8 px thickness across the way, with a gap of 20 px (the avatar is 12.8 px wide; the tile grid never walked such a gap, as no cell centre lay in it).
    const above: Point[] = [
      { x: middle.x - 4, y: middle.y - 200 },
      { x: middle.x + 4, y: middle.y - 200 },
      { x: middle.x + 4, y: middle.y - 10 },
      { x: middle.x - 4, y: middle.y - 10 },
    ];
    const below: Point[] = [
      { x: middle.x - 4, y: middle.y + 10 },
      { x: middle.x + 4, y: middle.y + 10 },
      { x: middle.x + 4, y: middle.y + 200 },
      { x: middle.x - 4, y: middle.y + 200 },
    ];
    const navigable = map({ solids: [above, below] });
    const grid = gridOf(navigable);
    const west = grid.centreOf(grid.cellAt({ x: middle.x - 40, y: middle.y }));
    const east = grid.centreOf(grid.cellAt({ x: middle.x + 40, y: middle.y }));
    const cells = findPath(grid, grid.cellAt(west), grid.cellAt(east));
    expect(cells).toBeDefined();
    // The path runs through the gap, in a straight line.
    const route = walkRoute(navigable, grid, west, cells ?? [], east);
    expect(route).toEqual([east]);
    expect(everyStepPasses(navigable, cells ?? [])).toBe(true);
  });

  it("[GAME-10] a passage narrower than the avatar is not walkable", () => {
    const middle = centre(4, 4);
    // A gap of 8 px between two walls: the avatar (12.8 px wide) does not fit.
    const above: Point[] = [
      { x: middle.x - 4, y: middle.y - 200 },
      { x: middle.x + 4, y: middle.y - 200 },
      { x: middle.x + 4, y: middle.y - 4 },
      { x: middle.x - 4, y: middle.y - 4 },
    ];
    const below: Point[] = [
      { x: middle.x - 4, y: middle.y + 4 },
      { x: middle.x + 4, y: middle.y + 4 },
      { x: middle.x + 4, y: middle.y + 200 },
      { x: middle.x - 4, y: middle.y + 200 },
    ];
    const navigable = map({ solids: [above, below] });
    const grid = gridOf(navigable);
    const west = grid.cellAt({ x: middle.x - 40, y: middle.y });
    const east = grid.cellAt({ x: middle.x + 40, y: middle.y });
    const through = findPath(grid, west, east);
    // Either no path, or one that goes round the walls (they are 200 px long): never straight through the gap.
    expect(through === undefined || through.length > 40 / 8 + 40 / 8 + 10).toBe(true);
  });
});

describe("the way of a walk (GAME-10)", () => {
  it("[GAME-10] a border along the edge between two cells is never crossed; the path goes round it", () => {
    const a = centre(2, 2);
    const b = centre(3, 2);
    const open = gridOf(map());
    const straight = findPath(open, open.cellAt(a), open.cellAt(b));
    const navigable = map({ borders: [across(a, b, 40)] });
    const grid = gridOf(navigable);
    const path = findPath(grid, grid.cellAt(a), grid.cellAt(b));
    expect(path).toBeDefined();
    expect(path?.length ?? 0).toBeGreaterThan((straight?.length ?? 0) + 4);
    expect(everyStepPasses(navigable, path ?? [])).toBe(true);
    expect(clearLine(navigable.obstacles, a, b, size.width, 2)).toBe(false);
  });

  it("[GAME-10] a thin collision rectangle between two cell centres is not crossed", () => {
    const a = centre(2, 2);
    const b = centre(3, 2);
    const [p, q] = across(a, b, 40);
    if (p === undefined || q === undefined) throw new Error("no line");
    // A rectangle 2 pixels thick, along the line across the middle of a → b.
    const thin: Point[] = [
      { x: p.x + 1, y: p.y + 1 },
      { x: q.x + 1, y: q.y + 1 },
      { x: q.x - 1, y: q.y - 1 },
      { x: p.x - 1, y: p.y - 1 },
    ];
    const navigable = map({ solids: [thin] });
    const grid = gridOf(navigable);
    const path = findPath(grid, grid.cellAt(a), grid.cellAt(b));
    expect(path).toBeDefined();
    expect(everyStepPasses(navigable, path ?? [])).toBe(true);
  });

  it("[GAME-10] the first stretch of a walk that a clear line cannot take goes through the start cell's centre", () => {
    const navigable = map();
    const { own, east, from, to } = eastOf(navigable, centre(3, 3), 3);
    const walled = map({ borders: [across(from, to, 40)] });
    const route = walkRoute(walled, gridOf(walled), from, [own, east]);
    expect(route).toEqual([from, to]);
  });

  it("[GAME-10] a walk to an end whose last stretch is blocked does not start", () => {
    const navigable = map();
    const { own, from, to } = eastOf(navigable, centre(3, 3), 3);
    const walled = map({ borders: [across(from, to, 40)] });
    expect(walkRoute(walled, gridOf(walled), from, [own], to)).toBeUndefined();
  });

  it("[GAME-10][GAME-22] on open ground the route ends with the end point, with no waypoint in between", () => {
    const navigable = map();
    const grid = gridOf(navigable);
    const { own, east, from, to } = eastOf(navigable, centre(2, 2), 4);
    const cells = findPath(grid, own, east);
    expect(cells?.length).toBe(5);
    expect(walkRoute(navigable, grid, from, cells ?? [], to)).toEqual([to]);
  });
});

/** Whether every stretch of a route, from `start`, is a clear line. */
function everyStretchClear(
  navigable: NavigableMap,
  start: Point,
  route: readonly Point[],
): boolean {
  let from = start;
  for (const point of route) {
    if (!clearLine(navigable.obstacles, from, point, size.width, 2)) return false;
    from = point;
  }
  return true;
}

describe("straight paths (GAME-22)", () => {
  it("[GAME-22] on an open map the route to a far point is a single straight segment", () => {
    const navigable = map();
    const grid = gridOf(navigable);
    const start = snapped(navigable, centre(1, 1));
    const end = snapped(navigable, centre(6, 5));
    const cells = findPath(grid, grid.cellAt(start), grid.cellAt(end));
    expect(cells).toBeDefined();
    expect(walkRoute(navigable, grid, start, cells ?? [], end)).toEqual([end]);
  });

  it("[GAME-22] round one obstacle the route turns only where it has to", () => {
    // A wall of blocked cells between the start and the goal, open at both ends of the map's rows 0 and 7.
    const blocked = new Set<string>();
    for (let row = 1; row <= 6; row++) blocked.add(`4,${String(row)}`);
    const navigable = map({ blockedCells: blocked });
    const grid = gridOf(navigable);
    const start = snapped(navigable, centre(1, 3));
    const end = snapped(navigable, centre(6, 3));
    const cells = findPath(grid, grid.cellAt(start), grid.cellAt(end));
    expect(cells).toBeDefined();
    const route = walkRoute(navigable, grid, start, cells ?? [], end);
    expect(route).toBeDefined();
    // The cell path has many cells; the route keeps the turning points round the wall and the end.
    expect((cells ?? []).length).toBeGreaterThan(20);
    expect(route?.length ?? 0).toBeLessThanOrEqual(4);
    expect(route?.[route.length - 1]).toEqual(end);
    expect(everyStretchClear(navigable, start, route ?? [])).toBe(true);
  });

  it("[GAME-22][GAME-10] a smoothed route never crosses a border or a thin collision shape", () => {
    const a = centre(2, 2);
    const b = centre(3, 2);
    const [p, q] = across(a, b, 40);
    if (p === undefined || q === undefined) throw new Error("no line");
    const thin: Point[] = [
      { x: p.x + 1, y: p.y + 1 },
      { x: q.x + 1, y: q.y + 1 },
      { x: q.x - 1, y: q.y - 1 },
      { x: p.x - 1, y: p.y - 1 },
    ];
    for (const extra of [{ borders: [across(a, b, 40)] }, { solids: [thin] }]) {
      const navigable = map(extra);
      const grid = gridOf(navigable);
      const start = snapped(navigable, a);
      const end = snapped(navigable, centre(5, 2));
      const cells = findPath(grid, grid.cellAt(start), grid.cellAt(end));
      expect(cells).toBeDefined();
      const route = walkRoute(navigable, grid, start, cells ?? [], end);
      expect(route).toBeDefined();
      expect(everyStretchClear(navigable, start, route ?? [])).toBe(true);
      // It does not run straight through: there is a turn before the end.
      expect(route?.length ?? 0).toBeGreaterThan(1);
    }
  });

  it("[GAME-22] smoothing keeps the next waypoint when no later one can be reached in a line", () => {
    const a = centre(2, 2);
    const b = centre(3, 2);
    const navigable = map({ borders: [across(a, b, 40)] });
    const route = [b];
    expect(smoothRoute(navigable, a, route)).toEqual(route);
    expect(smoothRoute(navigable, a, [])).toEqual([]);
  });
});

/** A map of `columns` × `rows` cells with the given cells blocked. */
function mapWithBlocked(columns: number, rows: number, blocked: Iterable<string>): NavigableMap {
  const base = map();
  return {
    size,
    columns,
    rows,
    obstacles: { ...base.obstacles, columns, rows, blockedCells: new Set(blocked) },
  };
}

function cells(columns: number[], rows: number[]): string[] {
  return columns.flatMap((column) => rows.map((row) => `${String(column)},${String(row)}`));
}

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** A post of 6 × 6 px whose middle is where the avatar's collision ellipse is centred when it stands at `feet`. */
function postAt(feet: Point): Point[] {
  const x = feet.x - 2;
  return [
    { x: x - 3, y: feet.y - 3 },
    { x: x + 3, y: feet.y - 3 },
    { x: x + 3, y: feet.y + 3 },
    { x: x - 3, y: feet.y + 3 },
  ];
}

describe("the nearest reachable point (GAME-23)", () => {
  const radius = NEAREST_RADIUS_TILES * size.width;

  it("[GAME-23] a tap inside a building leads to the ground next to it", () => {
    // A building of 3 × 3 blocked cells in the middle of an open 12 × 12 map.
    const navigable = mapWithBlocked(12, 12, cells([5, 6, 7], [5, 6, 7]));
    const grid = gridOf(navigable);
    const reachable = reachableCells(grid, grid.cellAt(centre(1, 1)));
    const tapped = centre(6, 6);
    const target = nearestReachablePoint(navigable, grid, reachable, tapped);
    expect(target).toBeDefined();
    if (target === undefined) return;
    const point = target.point;
    expect(reachable.has(cellKey(target.cell))).toBe(true);
    expect(walkable(navigable.obstacles, playerCollisionEllipse(point, size.width))).toBe(true);
    // The ground right in front of the building, not far away.
    expect(distance(point, tapped)).toBeLessThanOrEqual(radius);
    expect(distance(point, tapped)).toBeLessThan(120);
  });

  it("[GAME-23] a tap behind a wall leads to the reachable side, not to the far side", () => {
    // A wall of blocked cells that splits the 12 × 12 map: the avatar is left of it.
    const navigable = mapWithBlocked(12, 12, cells([5], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]));
    const grid = gridOf(navigable);
    const reachable = reachableCells(grid, grid.cellAt(centre(2, 6)));
    const tapped = centre(7, 6); // free ground, but on the far side of the wall
    expect(reachable.has(cellKey(grid.cellAt(tapped)))).toBe(false);
    const target = nearestReachablePoint(navigable, grid, reachable, tapped);
    expect(target).toBeDefined();
    if (target === undefined) return;
    expect(cellOf(target.point, size).column).toBeLessThanOrEqual(4);
    expect(reachable.has(cellKey(target.cell))).toBe(true);
  });

  it("[GAME-23] a tap farther than 3 tile widths from any reachable point does nothing", () => {
    // The avatar is shut into a pocket of four cells; the tap is far away on the open ground outside.
    const pocket = new Set(cells([1, 2], [1, 2]));
    const blocked: string[] = [];
    for (let column = 0; column < 20; column++) {
      for (let row = 0; row < 20; row++) {
        const key = `${String(column)},${String(row)}`;
        const outside = column >= 8 && column <= 16 && row >= 8 && row <= 16;
        if (!pocket.has(key) && !outside) blocked.push(key);
      }
    }
    const navigable = mapWithBlocked(20, 20, blocked);
    const grid = gridOf(navigable);
    const reachable = reachableCells(grid, grid.cellAt(centre(1, 1)));
    // The pocket is four tiles of 1,024 px² each: at most 64 cells of 8 × 8 px.
    expect(reachable.size).toBeGreaterThan(0);
    expect(reachable.size).toBeLessThanOrEqual(64);
    expect(nearestReachablePoint(navigable, grid, reachable, centre(12, 12))).toBeUndefined();
  });

  it("[GAME-23] a tap on a post leads to the ground beside it, through a reachable cell", () => {
    // A small post stands on open ground: the avatar cannot stand on it, but the ground 14 px beside it is free.
    const c = snapped(map(), centre(4, 4));
    const navigable = map({ solids: [postAt(c)] });
    const grid = gridOf(navigable);
    const start = grid.cellAt(centre(1, 1));
    const tapped = { x: c.x - 2, y: c.y };
    expect(walkable(navigable.obstacles, playerCollisionEllipse(tapped, size.width))).toBe(false);
    const reachable = reachableCells(grid, start);
    const target = nearestReachablePoint(navigable, grid, reachable, tapped);
    expect(target).toBeDefined();
    if (target === undefined) return;
    expect(distance(target.point, tapped)).toBeLessThan(20);
    expect(walkable(navigable.obstacles, playerCollisionEllipse(target.point, size.width))).toBe(
      true,
    );
    const cellPath = findPath(grid, start, target.cell) ?? [];
    expect(cellPath.length).toBeGreaterThan(0);
    const route = walkRoute(navigable, grid, centre(1, 1), cellPath, target.point);
    expect(route?.[route.length - 1]).toEqual(target.point);
  });

  it("[GAME-23] an avatar standing beside a post, in a cell whose centre is blocked, can still start a walk", () => {
    // The avatar stopped close beside a post, as it does after walking to the edge of an obstacle: where it stands it
    // fits, but the centre of its own cell (up to 5.7 px away) does not. From that centre no step is possible.
    const c = snapped(map(), centre(4, 4));
    const navigable = map({ solids: [postAt(c)] });
    const grid = gridOf(navigable);
    let position: Point | undefined;
    for (let offset = 9; offset < 18 && position === undefined; offset += 0.25) {
      const candidate = { x: c.x + offset, y: c.y };
      const fits = walkable(navigable.obstacles, playerCollisionEllipse(candidate, size.width));
      if (fits && !grid.walkable(grid.cellAt(candidate))) position = candidate;
    }
    expect(position).toBeDefined();
    if (position === undefined) return;
    const own = grid.cellAt(position);
    const starts = startCells(navigable, grid, position);
    expect(starts.length).toBeGreaterThan(0);
    expect(starts.some((cell) => cell.column === own.column && cell.row === own.row)).toBe(false);
    expect(reachableCells(grid, starts).size).toBeGreaterThan(300);
    // A walk from there leads to a far goal, round the post, as a straight line of waypoints.
    const goal = snapped(navigable, centre(7, 6));
    const cellPath = findPath(grid, starts, grid.cellAt(goal));
    expect(cellPath).toBeDefined();
    const route = walkRoute(navigable, grid, position, cellPath ?? [], goal);
    expect(route).toBeDefined();
    expect(everyStretchClear(navigable, position, route ?? [])).toBe(true);
    expect(route?.[route.length - 1]).toEqual(goal);
  });

  it("[GAME-23] a tap in a cell next to the avatar's walks to that cell's centre", () => {
    const navigable = map();
    const grid = gridOf(navigable);
    const position = snapped(navigable, centre(3, 3));
    const goal = { column: grid.cellAt(position).column + 1, row: grid.cellAt(position).row };
    const starts = startCells(navigable, grid, position);
    expect(starts).toContainEqual(goal);
    const cellPath = findPath(grid, starts, goal);
    expect(cellPath).toEqual([goal]);
    expect(walkRoute(navigable, grid, position, cellPath ?? [])).toEqual([grid.centreOf(goal)]);
  });

  it("[GAME-23] a walk to a free point ends at that very point, not at the centre of its cell", () => {
    const navigable = map();
    const grid = gridOf(navigable);
    const position = snapped(navigable, centre(1, 1));
    const tapped = { x: centre(5, 4).x + 3, y: centre(5, 4).y - 2 };
    const cellPath = findPath(grid, startCells(navigable, grid, position), grid.cellAt(tapped));
    expect(cellPath).toBeDefined();
    expect(routeToPoint(navigable, grid, position, cellPath ?? [], tapped)).toEqual([tapped]);
  });

  it("[GAME-23] a tap inside the avatar's own cell walks to the tapped point", () => {
    const navigable = map();
    const grid = gridOf(navigable);
    const position = snapped(navigable, centre(3, 3));
    const tapped = { x: position.x + 3, y: position.y + 2 };
    expect(grid.cellAt(tapped)).toEqual(grid.cellAt(position));
    expect(routeToPoint(navigable, grid, position, [grid.cellAt(position)], tapped)).toEqual([
      tapped,
    ]);
  });

  it("[GAME-23] when the last stretch to the tapped point is blocked, the walk ends at the cell's centre", () => {
    // A wall of 2 px across the way, between the last cell's centre and the tapped point.
    const navigable = map();
    const { own, east, from, to: c } = eastOf(navigable, centre(4, 4), 3);
    const wall: Point[] = [
      { x: c.x + 6, y: c.y - 14 },
      { x: c.x + 8, y: c.y - 14 },
      { x: c.x + 8, y: c.y + 14 },
      { x: c.x + 6, y: c.y + 14 },
    ];
    const walled = map({ solids: [wall] });
    const tapped = { x: c.x + 20, y: c.y };
    const route = routeToPoint(walled, gridOf(walled), from, [own, east], tapped);
    expect(route).toEqual([c]);
  });

  it("[GAME-23] an avatar on open ground starts from its own cell among the cells around it", () => {
    const navigable = map();
    const grid = gridOf(navigable);
    const position = snapped(navigable, centre(3, 3));
    const starts = startCells(navigable, grid, position);
    expect(starts).toContainEqual(grid.cellAt(position));
    expect(starts.length).toBeLessThanOrEqual(25);
  });

  it("[GAME-23] a tap on a free, reachable point leads to that very point", () => {
    const navigable = map();
    const grid = gridOf(navigable);
    const reachable = reachableCells(grid, grid.cellAt(centre(1, 1)));
    const tapped = { x: centre(4, 4).x + 7, y: centre(4, 4).y - 3 };
    expect(nearestReachablePoint(navigable, grid, reachable, tapped)?.point).toEqual(tapped);
  });
});

describe("a tap on a map with many collision polygons (story 6.2f.1a, GAME-10)", () => {
  it("[GAME-10] finds a path across a map with hundreds of polygons in a fraction of the time it took (it froze the page for 30 s)", () => {
    // A 60 × 60 map with 500 small pillars in a lattice: many polygons, a clear way between them.
    const pillars: Point[][] = [];
    for (let row = 2; row < 58; row += 3) {
      for (let column = 2; column < 58; column += 6) {
        const centre = cellCentre(column, row, size);
        pillars.push([
          { x: centre.x - 6, y: centre.y - 4 },
          { x: centre.x + 6, y: centre.y - 4 },
          { x: centre.x + 6, y: centre.y + 4 },
          { x: centre.x - 6, y: centre.y + 4 },
        ]);
      }
    }
    expect(pillars.length).toBeGreaterThan(150);
    const big: NavigableMap = {
      size,
      columns: 60,
      rows: 60,
      obstacles: {
        size,
        columns: 60,
        rows: 60,
        blockedCells: new Set(),
        solids: pillars,
        borders: [],
      },
    };
    const grid = navigationGrid(big);
    const started = performance.now();
    const path = findPath(
      grid,
      [grid.cellAt(cellCentre(1, 1, size))],
      grid.cellAt(cellCentre(55, 55, size)),
    );
    const took = performance.now() - started;
    expect(path).toBeDefined();
    // The linear test of every polygon needed many seconds. The bound leaves room for a busy machine.
    expect(took).toBeLessThan(5000);
  });
});
