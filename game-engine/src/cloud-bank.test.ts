import { describe, expect, it } from "vitest";
import { tileToPixel } from "./geometry.ts";
import {
  bankPuffs,
  MAX_PUFFS,
  outlineEdges,
  type CloudBankLayer,
  type CloudBankKind,
} from "./cloud-bank.ts";

const SIZE = { width: 64, height: 32 };

/** A layer of the given cells, each as tall as the world's tile unless a height is given. */
function layer(kind: CloudBankKind, cells: [number, number][], height = 32): CloudBankLayer {
  return { kind, cells: cells.map(([column, row]) => ({ column, row, height })) };
}

/** A block of `columns` × `rows` cells from the cell (0, 0). */
function block(kind: CloudBankKind, columns: number, rows: number, height = 32): CloudBankLayer {
  const cells: [number, number][] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) cells.push([column, row]);
  }
  return layer(kind, cells, height);
}

describe("the outline of a cloud bank", () => {
  it("[GAME-54] gives a single tile both its south edges at the foot and both its north edges at the top", () => {
    expect(outlineEdges(layer("foot", [[3, 2]]), SIZE)).toHaveLength(2);
    expect(outlineEdges(layer("top", [[3, 2]]), SIZE)).toHaveLength(2);
  });

  it("[GAME-54] puts the foot edges of a tile along the bottom of its cell", () => {
    const corner = tileToPixel({ x: 3, y: 2 }, SIZE);
    const centre = corner.x + 32;
    const edges = outlineEdges(layer("foot", [[3, 2]]), SIZE);
    expect(edges).toContainEqual({
      from: { x: centre + 32, y: corner.y + 16 },
      to: { x: centre, y: corner.y + 32 },
    });
    expect(edges).toContainEqual({
      from: { x: centre - 32, y: corner.y + 16 },
      to: { x: centre, y: corner.y + 32 },
    });
  });

  it("[GAME-54] puts the top edges of a tall tile along the top face of its picture", () => {
    const corner = tileToPixel({ x: 3, y: 2 }, SIZE);
    const centre = corner.x + 32;
    const top = corner.y + 32 - 96;
    const edges = outlineEdges(layer("top", [[3, 2]], 96), SIZE);
    expect(edges).toContainEqual({
      from: { x: centre, y: top },
      to: { x: centre + 32, y: top + 16 },
    });
    expect(edges).toContainEqual({
      from: { x: centre - 32, y: top + 16 },
      to: { x: centre, y: top },
    });
  });

  it("[GAME-54] follows the outline of a block and not its inside", () => {
    // 3 × 3 cells: the south-east edge has 3 edges, the south-west edge 3 more; the inside has none.
    expect(outlineEdges(block("foot", 3, 3), SIZE)).toHaveLength(6);
    expect(outlineEdges(block("top", 3, 3), SIZE)).toHaveLength(6);
  });

  it("[GAME-54] leaves an edge open next to a gap and closes it next to a neighbour in the same layer", () => {
    // Two cells in a row of the grid (column 0 and 1, same row): the first has a south-east neighbour.
    const pair = outlineEdges(
      layer("foot", [
        [0, 0],
        [1, 0],
      ]),
      SIZE,
    );
    // The first cell loses its south-east edge; the second keeps both; both keep the south-west edge.
    expect(pair).toHaveLength(3);
    // A gap between two cells (column 0 and 2) leaves both south-east edges.
    expect(
      outlineEdges(
        layer("foot", [
          [0, 0],
          [2, 0],
        ]),
        SIZE,
      ),
    ).toHaveLength(4);
  });

  it("[GAME-54] reads each layer's cells on their own: a tile of another layer does not close an edge", () => {
    const front = layer("foot", [[0, 0]]);
    const other = layer("top", [[1, 0]]);
    expect(outlineEdges(front, SIZE)).toHaveLength(2);
    expect(outlineEdges(other, SIZE)).toHaveLength(2);
  });

  it("[GAME-54] has no edges for an empty layer", () => {
    expect(outlineEdges(layer("foot", []), SIZE)).toEqual([]);
  });
});

describe("the puffs of a cloud bank", () => {
  it("[GAME-54] are the same at every load and differ between maps", () => {
    const layers = [block("foot", 3, 2)];
    expect(bankPuffs("garten", layers, SIZE)).toEqual(bankPuffs("garten", layers, SIZE));
    expect(bankPuffs("garten", layers, SIZE)).not.toEqual(bankPuffs("kirche", layers, SIZE));
  });

  it("[GAME-54] lie below a foot and above a top, away from the cliff", () => {
    const foot = layer("foot", [[3, 2]]);
    const top = layer("top", [[3, 2]]);
    const corner = tileToPixel({ x: 3, y: 2 }, SIZE);
    for (const puff of bankPuffs("garten", [foot], SIZE)) {
      // The puff sits on the bottom half of the cell or below it, never above the cell's side corners.
      expect(puff.y).toBeGreaterThanOrEqual(corner.y + 16 - 4);
    }
    for (const puff of bankPuffs("garten", [top], SIZE)) {
      expect(puff.y).toBeLessThanOrEqual(corner.y + 32 - 32 + 16 + 4);
    }
  });

  it("[GAME-54] are capped per map by thinning evenly", () => {
    const puffs = bankPuffs("garten", [block("foot", 150, 150)], SIZE);
    expect(puffs).toHaveLength(MAX_PUFFS);
    expect(bankPuffs("garten", [block("foot", 150, 150)], SIZE, 50)).toHaveLength(50);
  });

  it("[GAME-54] are none without a marked layer", () => {
    expect(bankPuffs("garten", [], SIZE)).toEqual([]);
  });
});
