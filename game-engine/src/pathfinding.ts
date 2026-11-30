// Tap-to-move (GAME-10): a path over the cells of the map, around everything that blocks (sw-architecture.md
// 3.5). A* with eight neighbours on a grid of square cells (the navigation grid, `navigation.ts`): a diagonal step
// costs √2 and is taken only when both cells beside it are free, so a path never cuts the corner of an obstacle.
// The goal cell is always allowed, so a portal or a point next to an obstacle can be reached. The grid of a map has
// tens of thousands of cells, so the search works on cell numbers (row by row) and typed arrays, not on objects.

export interface Cell {
  column: number;
  row: number;
}

export interface Grid {
  columns: number;
  rows: number;
  /** Whether a cell can be walked on (the goal is exempt). */
  walkable: (cell: Cell) => boolean;
  /** Whether a step between two neighbouring cells is possible; a step that is not passable is never taken. */
  passable?: (from: Cell, to: Cell) => boolean;
}

/** The steps to the eight neighbours of a cell, as column and row differences. */
const STEPS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/** The cost of a diagonal step between two cells, where a straight step costs 1. */
const DIAGONAL = Math.SQRT2;

/** A minimal binary heap of cell numbers, the lowest score first. */
class Heap {
  readonly #cells: number[] = [];
  readonly #scores: number[] = [];

  get size(): number {
    return this.#cells.length;
  }

  push(cell: number, score: number): void {
    const cells = this.#cells;
    const scores = this.#scores;
    let index = cells.length;
    cells.push(cell);
    scores.push(score);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if ((scores[parent] ?? 0) <= score) break;
      cells[index] = cells[parent] ?? 0;
      scores[index] = scores[parent] ?? 0;
      index = parent;
    }
    cells[index] = cell;
    scores[index] = score;
  }

  /** Removes the cell with the lowest score and returns it (-1 when the heap is empty). */
  pop(): number {
    const cells = this.#cells;
    const scores = this.#scores;
    const top = cells[0] ?? -1;
    const lastCell = cells.pop();
    const lastScore = scores.pop();
    const length = cells.length;
    if (length > 0 && lastCell !== undefined && lastScore !== undefined) {
      let index = 0;
      for (;;) {
        const left = index * 2 + 1;
        if (left >= length) break;
        const right = left + 1;
        const child = right < length && (scores[right] ?? 0) < (scores[left] ?? 0) ? right : left;
        if ((scores[child] ?? 0) >= lastScore) break;
        cells[index] = cells[child] ?? 0;
        scores[index] = scores[child] ?? 0;
        index = child;
      }
      cells[index] = lastCell;
      scores[index] = lastScore;
    }
    return top;
  }
}

/** The cell's key in sets and maps. */
export function cellKey(cell: Cell): string {
  return `${String(cell.column)},${String(cell.row)}`;
}

function insideGrid(grid: Grid, cell: Cell): boolean {
  return cell.column >= 0 && cell.row >= 0 && cell.column < grid.columns && cell.row < grid.rows;
}

/**
 * The steps from the cell with the number `index`, passed to `visit` as the number of the neighbour and the cost of
 * the step: to each of the eight neighbours that is inside the map, not already `seen`, walkable (the `goal` number
 * is exempt) and passable, and, for a diagonal step, with both cells beside it free. Both the search and the set of
 * reachable cells use it, so a cell is reachable exactly when a path leads to it.
 */
function forEachStep(
  grid: Grid,
  index: number,
  goal: number,
  seen: Uint8Array,
  visit: (next: number, cost: number) => void,
): void {
  const { columns, rows } = grid;
  const column = index % columns;
  const row = (index - column) / columns;
  const current = { column, row };
  for (const [stepColumn, stepRow] of STEPS) {
    const nextColumn = column + stepColumn;
    const nextRow = row + stepRow;
    if (nextColumn < 0 || nextRow < 0 || nextColumn >= columns || nextRow >= rows) continue;
    const next = nextRow * columns + nextColumn;
    if (seen[next] !== 0) continue;
    const diagonal = stepColumn !== 0 && stepRow !== 0;
    // No cutting a corner: both cells beside the step must be free (they are inside the map, as the step is).
    if (
      diagonal &&
      (!grid.walkable({ column: nextColumn, row }) || !grid.walkable({ column, row: nextRow }))
    ) {
      continue;
    }
    const target = { column: nextColumn, row: nextRow };
    if (next !== goal && !grid.walkable(target)) continue;
    if (grid.passable !== undefined && !grid.passable(current, target)) continue;
    visit(next, diagonal ? DIAGONAL : 1);
  }
}

/** One start cell, or several (every one of them costs nothing to start from). */
function startList(start: Cell | readonly Cell[]): readonly Cell[] {
  return "column" in start ? [start] : start;
}

/** The keys of all cells that a path leads to from `start` (one cell or several), the start included (a flood fill with the steps of the search). */
export function reachableCells(grid: Grid, start: Cell | readonly Cell[]): ReadonlySet<string> {
  const { columns } = grid;
  const seen = new Uint8Array(columns * grid.rows);
  const queue: number[] = [];
  for (const cell of startList(start)) {
    if (!insideGrid(grid, cell)) continue;
    const index = cell.row * columns + cell.column;
    if (seen[index] === 0) {
      seen[index] = 1;
      queue.push(index);
    }
  }
  // The queue grows while it is walked through, which a for-of loop over an array allows.
  for (const current of queue) {
    forEachStep(grid, current, -1, seen, (next) => {
      seen[next] = 1;
      queue.push(next);
    });
  }
  const reached = new Set<string>();
  for (const index of queue) {
    const column = index % columns;
    reached.add(cellKey({ column, row: (index - column) / columns }));
  }
  return reached;
}

/**
 * The cells from `start` to `goal`, both included, or undefined when the goal cannot be reached. With several start
 * cells, the path begins at the one that leads to the goal best.
 */
export function findPath(
  grid: Grid,
  start: Cell | readonly Cell[],
  goal: Cell,
): Cell[] | undefined {
  if (!insideGrid(grid, goal)) return undefined;
  const { columns } = grid;
  const starts = startList(start).filter((cell) => insideGrid(grid, cell));
  const standing = starts.find((cell) => cell.column === goal.column && cell.row === goal.row);
  if (standing !== undefined) return [standing];
  const goalIndex = goal.row * columns + goal.column;
  // The octile distance: the cost of the best path on open ground, so it never overestimates.
  const heuristic = (index: number) => {
    const column = index % columns;
    const row = (index - column) / columns;
    const dColumns = Math.abs(column - goal.column);
    const dRows = Math.abs(row - goal.row);
    return Math.max(dColumns, dRows) + (DIAGONAL - 1) * Math.min(dColumns, dRows);
  };
  const count = columns * grid.rows;
  const cost = new Float64Array(count).fill(Number.POSITIVE_INFINITY);
  const came = new Int32Array(count).fill(-1);
  const closed = new Uint8Array(count);
  const open = new Heap();
  for (const cell of starts) {
    const index = cell.row * columns + cell.column;
    cost[index] = 0;
    open.push(index, heuristic(index));
  }
  while (open.size > 0) {
    const current = open.pop();
    if (closed[current] !== 0) continue;
    if (current === goalIndex) {
      const path: Cell[] = [];
      for (let at = current; at >= 0; at = came[at] ?? -1) {
        const column = at % columns;
        path.push({ column, row: (at - column) / columns });
      }
      return path.reverse();
    }
    closed[current] = 1;
    const base = cost[current] ?? 0;
    forEachStep(grid, current, goalIndex, closed, (next, step) => {
      const nextCost = base + step;
      if (nextCost < (cost[next] ?? Number.POSITIVE_INFINITY)) {
        cost[next] = nextCost;
        came[next] = current;
        open.push(next, nextCost + heuristic(next));
      }
    });
  }
  return undefined;
}
