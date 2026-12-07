import { describe, expect, it } from "vitest";
import { tileToPixel } from "./geometry.ts";
import {
  bankPuffs,
  bankSteps,
  clearDiamond,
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
  it("[GAME-54] gives a single tile both its north edges, at the foot (on the cell) and at the top (on the picture)", () => {
    expect(outlineEdges(layer("foot", [[3, 2]]), SIZE)).toHaveLength(2);
    expect(outlineEdges(layer("top", [[3, 2]]), SIZE)).toHaveLength(2);
  });

  it("[GAME-54] puts the foot edges of a tile along the north edges of its cell, whatever its picture's height", () => {
    const corner = tileToPixel({ x: 3, y: 2 }, SIZE);
    const centre = corner.x + 32;
    for (const height of [32, 128]) {
      const edges = outlineEdges(layer("foot", [[3, 2]], height), SIZE);
      expect(edges).toContainEqual(
        expect.objectContaining({
          from: { x: centre, y: corner.y },
          to: { x: centre + 32, y: corner.y + 16 },
        }),
      );
      expect(edges).toContainEqual(
        expect.objectContaining({
          from: { x: centre - 32, y: corner.y + 16 },
          to: { x: centre, y: corner.y },
        }),
      );
    }
  });

  it("[GAME-54] puts the top edges of a tall tile along the top face of its picture", () => {
    const corner = tileToPixel({ x: 3, y: 2 }, SIZE);
    const centre = corner.x + 32;
    const top = corner.y + 32 - 96;
    const edges = outlineEdges(layer("top", [[3, 2]], 96), SIZE);
    expect(edges).toContainEqual(
      expect.objectContaining({
        from: { x: centre, y: top },
        to: { x: centre + 32, y: top + 16 },
      }),
    );
    expect(edges).toContainEqual(
      expect.objectContaining({
        from: { x: centre - 32, y: top + 16 },
        to: { x: centre, y: top },
      }),
    );
  });

  it("[GAME-54] follows the outline of a block and not its inside", () => {
    // 3 × 3 cells: the north-east side has 3 edges, the north-west side 3 more; the inside has none.
    expect(outlineEdges(block("foot", 3, 3), SIZE)).toHaveLength(6);
    expect(outlineEdges(block("top", 3, 3), SIZE)).toHaveLength(6);
  });

  it("[GAME-54] leaves an edge open next to a gap and closes it next to a neighbour in the same layer", () => {
    // Two cells in a row of the grid (column 0 and 1, same row): the first has a neighbour to the south-east.
    const pair = outlineEdges(
      layer("foot", [
        [0, 0],
        [1, 0],
      ]),
      SIZE,
    );
    // The second cell loses its north-west edge (the first lies there); the first keeps both.
    expect(pair).toHaveLength(3);
    // A gap between two cells (column 0 and 2) leaves both north-west edges.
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
      // The puff sits on the north half of the cell's diamond or below it, never above the cell's top corner.
      expect(puff.y).toBeGreaterThanOrEqual(corner.y - 1e-6);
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

describe("the cells kept free of clouds", () => {
  it("[MAP-35] a cell's clear shape is its diamond: top, right, bottom and left corner", () => {
    const corner = tileToPixel({ x: 3, y: 2 }, SIZE);
    expect(clearDiamond({ column: 3, row: 2 }, SIZE)).toEqual([
      { x: corner.x + 32, y: corner.y },
      { x: corner.x + 64, y: corner.y + 16 },
      { x: corner.x + 32, y: corner.y + 32 },
      { x: corner.x, y: corner.y + 16 },
    ]);
  });
});

describe("the order of baking a bank", () => {
  const puffOf = (order: number) => ({
    kind: "foot" as const,
    x: 0,
    y: 0,
    radius: 1,
    alpha: 1,
    order,
  });

  it("[MAP-35] a cut takes away the puffs of cells behind it only: a puff of the same order comes after the cut", () => {
    const steps = bankSteps(
      [puffOf(5), puffOf(3), puffOf(4)],
      [],
      [
        { column: 2, row: 2 },
        { column: 1, row: 2 },
      ],
    );
    // Ground under a cliff has the cliff's order: its cut comes first, so it does not cut the cliff's own mist.
    expect(steps.map((step) => `${step.kind}${String(step.order)}`)).toEqual([
      "cut3",
      "puff3",
      "cut4",
      "puff4",
      "puff5",
    ]);
  });

  it("[MAP-35] the tiles of a foot layer cut too (a front cliff hides the mist behind it), those of a top layer do not", () => {
    const steps = bankSteps([], [block("foot", 2, 1), block("top", 2, 1)], []);
    expect(steps.filter((step) => step.kind === "cut")).toHaveLength(2);
  });
});
