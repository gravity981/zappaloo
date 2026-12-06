// Cloud banks at the ends of cliffs (GAME-54, MAP-35; sw-architecture.md 3.5, 14.2): clouds lie over the foot of the
// front cliffs and the top of the rear cliffs, so the player cannot see where a front cliff ends or how high a rear
// cliff goes. A Tiled tile layer marks its tiles with the layer property `cloudbank` (`foot` or `top`). This works out
// where the puffs go: along the outline of the painted cliff, not its inside, at places that depend only on the map's
// id and the cell, so a bank looks the same at every load. Free of Phaser, so that it can be tested without a browser.
import type { Point, TileSize } from "./geometry.ts";
import { tileToPixel } from "./geometry.ts";

export type CloudBankKind = "foot" | "top";

/** The picture of a tile (as in a map's tile draw): the texture, the part of it that is the tile and its size. */
export interface TilePicture {
  key: string;
  crop: { x: number; y: number; width: number; height: number };
  width: number;
  height: number;
}

/** The cells of one marked layer that hold a tile, with the height of each tile's picture (a tall tile is taller). */
export interface CloudBankLayer {
  kind: CloudBankKind;
  cells: { column: number; row: number; height: number; image?: TilePicture }[];
}

/** A cell of a layer marked `clear`: no cloud bank lies over it, nor over the picture of its tile. */
export interface ClearCell {
  column: number;
  row: number;
  /** The tile's picture: its pixels are cut out too, so a tall cliff in front is followed. */
  image?: TilePicture;
}

/** One puff of cloud: its centre in the map's pixels, its radius, and its opacity at the centre (0 to 1). */
export interface Puff {
  /** The kind of the layer the puff comes from: a top bank lies over the objects, a foot bank under them. */
  kind: CloudBankKind;
  /** The drawing order of the cell the puff comes from (column + row): what lies in front of that cell covers it. */
  order: number;
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

/** The most puffs of one map: a bank of a large cliff is thinned evenly to this number (chosen with the preview). */
export const MAX_PUFFS = 600;
/** A puff reaches this many tile widths out from where it sits (the bank fades over about one tile width). */
export const PUFF_RADIUS_TILES = 0.6;
/** The opacity of a puff at its centre; overlapping puffs make the hidden end opaque. */
export const PUFF_ALPHA = 1;
/** How far a puff may lie off its edge towards the open side (below a foot, above a top), in tile widths. */
export const OUTWARD_TILES = { foot: 0.3, top: 0.3 } as const;
/** The puffs of one edge of a tile: along the edge, at these shares of its length. */
const EDGE_SHARES = [0.2, 0.55, 0.9] as const;

/** A number from 0 to 1 from a string and a counter: the same on every device and at every load. */
export function hashUnit(text: string, counter: number): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index++) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  }
  hash = Math.imul(hash ^ counter, 2654435761);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 2246822519);
  hash ^= hash >>> 13;
  return (hash >>> 0) / 0x1_0000_0000;
}

/**
 * The edges of the cells that lie on the outline of the layer, as ends of line segments in the map's pixels. Both kinds
 * have an edge on the north side of the tile wherever the cell next to it holds no tile of the layer. A foot's edges
 * run along the north edges of its cell's diamond (where the cliff's face ends), a top's along the top face of its
 * picture (a tall tile is as high as its picture).
 */
export function outlineEdges(
  layer: CloudBankLayer,
  size: TileSize,
): { from: Point; to: Point; order: number }[] {
  const held = new Set(layer.cells.map((cell) => `${String(cell.column)},${String(cell.row)}`));
  const has = (column: number, row: number): boolean =>
    held.has(`${String(column)},${String(row)}`);
  const edges: { from: Point; to: Point; order: number }[] = [];
  for (const { column, row, height } of layer.cells) {
    // The top corner of the cell's diamond; its picture is as wide as the tile, bottom at the cell's bottom corner.
    const corner = tileToPixel({ x: column, y: row }, size);
    const centre = corner.x + size.width / 2;
    const half = { x: size.width / 2, y: size.height / 2 };
    // A foot's picture stands on the north edges of its cell (the cliff sheet's faces end there, so the cliff rises
    // from the diamond's top corner, not from its bottom: measured on the world project's cliffs, 2026-12-05); a top's
    // picture ends on its top face. The edge is on the layer's outline where the neighbour across it holds no tile.
    const top = layer.kind === "foot" ? corner.y : corner.y + size.height - height;
    const apex = { x: centre, y: top };
    // North-east neighbour (row - 1) and north-west neighbour (column - 1).
    if (!has(column, row - 1)) {
      edges.push({ from: apex, to: { x: centre + half.x, y: top + half.y }, order: column + row });
    }
    if (!has(column - 1, row)) {
      edges.push({ from: { x: centre - half.x, y: top + half.y }, to: apex, order: column + row });
    }
  }
  return edges;
}

/**
 * The puffs of a map's banks. The puffs of an edge sit along it with a small shift that depends on the map id and
 * the edge, and lie a little towards the open side (below a foot, above a top), so the bank is opaque at the hidden end
 * and fades towards the open side. More than `limit` are thinned evenly.
 */
export function bankPuffs(
  mapId: string,
  layers: readonly CloudBankLayer[],
  size: TileSize,
  limit: number = MAX_PUFFS,
): Puff[] {
  const radius = PUFF_RADIUS_TILES * size.width;
  const puffs: Puff[] = [];
  layers.forEach((layer, layerIndex) => {
    // A foot opens downward, a top upward.
    const open = layer.kind === "foot" ? 1 : -1;
    outlineEdges(layer, size).forEach((edge, edgeIndex) => {
      const seed = `${mapId}:${String(layerIndex)}:${String(edgeIndex)}:${String(edge.from.x)}:${String(edge.from.y)}`;
      EDGE_SHARES.forEach((share, shareIndex) => {
        const along = share + (hashUnit(seed, shareIndex * 3) - 0.5) * 0.2;
        const outward =
          hashUnit(seed, shareIndex * 3 + 1) * OUTWARD_TILES[layer.kind] * size.width * open;
        puffs.push({
          x: edge.from.x + (edge.to.x - edge.from.x) * along,
          y: edge.from.y + (edge.to.y - edge.from.y) * along + outward,
          radius: radius * (0.8 + 0.4 * hashUnit(seed, shareIndex * 3 + 2)),
          alpha: PUFF_ALPHA,
          kind: layer.kind,
          order: edge.order,
        });
      });
    });
  });
  if (puffs.length <= limit) return puffs;
  const step = puffs.length / limit;
  // Keep the puff at the start of each of `limit` equal stretches of the list.
  return puffs.filter(
    (_, index) => Math.floor(index / step) !== Math.floor((index - 1) / step) || index === 0,
  );
}

/** The corners of a cell's diamond in the map's pixels (top, right, bottom, left): the shape kept free of clouds. */
export function clearDiamond(
  cell: ClearCell,
  size: TileSize,
  grow = 0,
): [Point, Point, Point, Point] {
  const corner = tileToPixel({ x: cell.column, y: cell.row }, size);
  const centre = corner.x + size.width / 2;
  const middle = corner.y + size.height / 2;
  // `grow` pushes the four corners out (in map pixels): shapes cut next to each other then overlap a little, because
  // two anti-aliased edges that meet would leave a thin line of mist.
  return [
    { x: centre, y: corner.y - grow / 2 },
    { x: centre + size.width / 2 + grow, y: middle },
    { x: centre, y: corner.y + size.height + grow / 2 },
    { x: centre - size.width / 2 - grow, y: middle },
  ];
}

/** One step of baking a bank: a puff is drawn, or a cell's diamond and picture are cut out of what is drawn so far. */
export type BankStep =
  { kind: "puff"; order: number; puff: Puff } | { kind: "cut"; order: number; cell: ClearCell };

/**
 * The steps of baking, in the order the map is drawn (painter's order: column + row, near the camera last). A cut
 * removes only the mist of cliffs behind it, so ground or a cliff in front of a cliff is not covered by its mist, and
 * the cells of a cliff never cut their own mist. The cut cells are those of the `clear` layers and the tiles of the
 * `foot` layers (a front cliff hides the mist of a cliff behind it, also in the same layer); the tiles of a `top`
 * layer cut nothing (their neighbours would show how high a rear cliff goes). Within one order the cuts come first.
 */
export function bankSteps(
  puffs: readonly Puff[],
  layers: readonly CloudBankLayer[],
  clear: readonly ClearCell[],
): BankStep[] {
  const steps: BankStep[] = puffs.map((puff) => ({ kind: "puff", order: puff.order, puff }));
  const cut = (cell: ClearCell): void => {
    steps.push({ kind: "cut", order: cell.column + cell.row, cell });
  };
  clear.forEach(cut);
  for (const layer of layers) {
    if (layer.kind !== "foot") continue;
    for (const { column, row, image } of layer.cells) {
      cut({ column, row, ...(image === undefined ? {} : { image }) });
    }
  }
  // Array.prototype.sort is stable: puffs keep their order, and a cut precedes the puffs of its own order.
  return steps.sort(
    (a, b) => a.order - b.order || (a.kind === b.kind ? 0 : a.kind === "cut" ? -1 : 1),
  );
}
