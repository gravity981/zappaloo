/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import {
  type CullCamera,
  type CullLayer,
  cullIsometricInView,
  isoCullWithTallTiles,
  isoTileInView,
  isoTileRange,
} from "./iso-cull.ts";

// Phaser's own culling of isometric layers is the reference. It needs only `Vector2`, so it loads without a browser.
type PhaserCull = (
  layer: unknown,
  camera: unknown,
  output?: Tile[],
  renderOrder?: number,
) => Tile[];
type PhaserTileToWorld = (
  tileX: number,
  tileY: number,
  point: unknown,
  camera: unknown,
  layer: unknown,
) => unknown;
// The package exports only its bundle, so the source files are loaded by their path (Vite's glob import).
const phaser = import.meta.glob<{ default: unknown }>(
  "../../node_modules/phaser/src/tilemaps/components/Isometric{CullTiles,TileToWorldXY}.js",
  { eager: true },
);
const phaserModule = (name: string): unknown => {
  const found = Object.entries(phaser).find(([file]) => file.endsWith(`/${name}.js`));
  if (found === undefined) throw new Error(`Phaser's ${name} was not found`);
  return found[1].default;
};
const phaserCull = phaserModule("IsometricCullTiles") as PhaserCull;
const phaserTileToWorld = phaserModule("IsometricTileToWorldXY") as PhaserTileToWorld;

interface Tile {
  index: number;
  visible: boolean;
  alpha: number;
  x: number;
  y: number;
}

/** A deterministic random generator, so that a failure can be repeated. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

function layerOf(
  width: number,
  height: number,
  options: { tileWidth?: number; tileHeight?: number; holes?: () => boolean } = {},
): CullLayer<Tile> {
  const tileWidth = options.tileWidth ?? 64;
  const tileHeight = options.tileHeight ?? 32;
  const data = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      options.holes?.() === true ? null : { index: 1, visible: true, alpha: 1, x, y },
    ),
  );
  const layer: CullLayer<Tile> = {
    width,
    height,
    tileWidth,
    tileHeight,
    baseTileWidth: tileWidth,
    baseTileHeight: tileHeight,
    data,
    tilemapLayer: {
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      scrollFactorX: 1,
      scrollFactorY: 1,
      cullPaddingX: 1,
      cullPaddingY: 1,
      skipCull: false,
      tilesDrawn: 0,
      tilesTotal: 0,
    },
  };
  // Phaser's test reaches the tile position through `tilemapLayer.tilemap.tileToWorldXY`.
  Object.assign(layer.tilemapLayer, {
    tilemap: {
      tileToWorldXY: (tileX: number, tileY: number, point: unknown, camera: unknown) =>
        phaserTileToWorld(tileX, tileY, point, camera, layer),
    },
  });
  return layer;
}

function cameraAt(x: number, y: number, width: number, height: number): CullCamera {
  return {
    scrollX: x,
    scrollY: y,
    worldView: { x, y, right: x + width, bottom: y + height },
  };
}

const positions = (tiles: Tile[]): string[] => tiles.map((tile) => `${tile.x},${tile.y}`);

describe("the ground layer is culled to the camera's view (6.2f.1f)", () => {
  it("[GAME-20][GAME-27] draws the same tiles in the same order as Phaser, for any view over the map", () => {
    const next = random(7);
    const layer = layerOf(100, 100, { holes: () => next() < 0.05 });
    for (let trial = 0; trial < 300; trial++) {
      // Views of a phone and of a desktop, inside, at the edge of and beyond the 6400 × 3200 map.
      const width = 150 + next() * 1300;
      const height = 150 + next() * 900;
      const camera = cameraAt(-3600 + next() * 7200, -400 + next() * 3600, width, height);
      for (const order of [0, 1]) {
        expect(positions(cullIsometricInView(layer, camera, [], order))).toEqual(
          positions(phaserCull(layer, camera, [], order)),
        );
      }
    }
  });

  it("[GAME-20] keeps Phaser's test of a tile, with a layer that is moved, scaled and padded", () => {
    const next = random(11);
    const layer = layerOf(40, 30, { tileWidth: 32, tileHeight: 16 });
    Object.assign(layer.tilemapLayer, {
      x: 120,
      y: -40,
      scaleX: 2,
      scaleY: 2,
      scrollFactorX: 0.8,
      scrollFactorY: 1,
      cullPaddingX: 3,
      cullPaddingY: 2,
    });
    for (let trial = 0; trial < 200; trial++) {
      const camera = cameraAt(-1500 + next() * 3000, -300 + next() * 1500, 400, 300);
      expect(positions(cullIsometricInView(layer, camera))).toEqual(
        positions(phaserCull(layer, camera)),
      );
    }
  });

  it("[GAME-20] keeps the upward render orders: the same tiles as the full scan, rows from the bottom", () => {
    const layer = layerOf(30, 30);
    const camera = cameraAt(-200, 300, 400, 300);
    for (const order of [2, 3]) {
      const expected: string[] = [];
      for (let y = 29; y >= 0; y--) {
        for (let step = 0; step < 30; step++) {
          const x = order === 2 ? step : 29 - step;
          if (isoTileInView(x, y, layer, camera)) expected.push(`${x},${y}`);
        }
      }
      expect(expected.length).toBeGreaterThan(0);
      expect(positions(cullIsometricInView(layer, camera, [], order))).toEqual(expected);
    }
  });

  it("[GAME-27] looks at about a thousand tiles for a phone's view, not at all 10,000 of the map", () => {
    const layer = layerOf(100, 100);
    const camera = cameraAt(-200, 1400, 400, 700);
    const range = isoTileRange(layer, camera);
    const looked = (range.right - range.left + 1) * (range.bottom - range.top + 1);
    const drawn = cullIsometricInView(layer, camera).length;
    expect(drawn).toBeGreaterThan(0);
    // The rows and columns around the view's diamond: about three times the drawn tiles for a tall view.
    expect(looked).toBeLessThan(drawn * 4);
    expect(looked).toBeLessThan(1500);
    expect(layer.tilemapLayer.tilesDrawn).toBe(drawn);
    expect(layer.tilemapLayer.tilesTotal).toBe(10_000);
  });

  it("[GAME-20] draws every tile with `skipCull`, and nothing for a view away from the map", () => {
    const layer = layerOf(20, 20);
    expect(cullIsometricInView(layer, cameraAt(5000, 5000, 400, 300))).toEqual([]);
    layer.tilemapLayer.skipCull = true;
    expect(cullIsometricInView(layer, cameraAt(5000, 5000, 400, 300))).toHaveLength(400);
  });
});

describe("a layer with tall tiles keeps a tile until its picture leaves the view (MAP-32)", () => {
  it("[MAP-32] keeps a tall tile whose cell is just below the view but whose picture reaches into it", () => {
    const layer = layerOf(30, 30);
    // The view ends 200 px above the cells of the last rows; a tile of 256 px height reaches 224 px above its cell.
    const camera = cameraAt(-300, 100, 900, 300);
    const without = cullIsometricInView(layer, camera);
    const withExtra = isoCullWithTallTiles(224)(layer, camera);
    expect(withExtra.length).toBeGreaterThan(without.length);
    for (const tile of without) expect(withExtra).toContain(tile);
    // Every tile that is added has its cell below the view and its picture (224 px up) inside it.
    for (const tile of withExtra.filter((candidate) => !without.includes(candidate))) {
      const cellY = (tile.x + tile.y) * 16;
      expect(cellY).toBeGreaterThan(camera.worldView.bottom - 16);
      expect(cellY - 224).toBeLessThan(camera.worldView.bottom + 16); // the usual padding
    }
  });

  it("[MAP-32] without tall tiles it draws the same tiles as before", () => {
    const layer = layerOf(30, 30);
    const camera = cameraAt(-300, 100, 900, 300);
    expect(positions(isoCullWithTallTiles(0)(layer, camera))).toEqual(
      positions(cullIsometricInView(layer, camera)),
    );
  });
});
