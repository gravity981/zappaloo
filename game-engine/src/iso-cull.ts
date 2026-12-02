// The culling of an isometric tile layer (6.2f.1f). Phaser's own (`IsometricCullTiles`) has no view window: every frame
// it tests every tile of the layer against the camera, 10,000 tests for a map of 100 × 100 tiles, which costs about
// 10 ms of the render call on the iPhone. This one works out from the camera's view which rows and columns can pass
// the same test and tests only those. It keeps Phaser's test, its padding and its render orders, so it returns the
// same tiles in the same order. Free of Phaser, so that it can be tested without a browser.

/** The part of a tile that the culling reads (Phaser's `Tile`). */
export interface CullTile {
  index: number;
  visible: boolean;
  alpha: number;
}

/** The part of a layer that the culling reads (Phaser's `LayerData` and its `TilemapLayer`). */
export interface CullLayer<T extends CullTile> {
  width: number;
  height: number;
  tileWidth: number;
  tileHeight: number;
  baseTileWidth: number;
  baseTileHeight: number;
  data: (T | null | undefined)[][];
  tilemapLayer: {
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
    scrollFactorX: number;
    scrollFactorY: number;
    cullPaddingX: number;
    cullPaddingY: number;
    skipCull: boolean;
    tilesDrawn: number;
    tilesTotal: number;
  };
}

/** The part of a camera that the culling reads. */
export interface CullCamera {
  scrollX: number;
  scrollY: number;
  worldView: { x: number; y: number; right: number; bottom: number };
}

/** A range of tile columns and rows, both ends included; empty when `left > right` or `top > bottom`. */
export interface TileRange {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Where the layer's tile (0, 0) is drawn: the layer's position, moved by its scroll factor (Phaser's formula). */
function layerOrigin<T extends CullTile>(
  layer: CullLayer<T>,
  camera: CullCamera,
): { x: number; y: number } {
  const display = layer.tilemapLayer;
  return {
    x: display.x + camera.scrollX * (1 - display.scrollFactorX),
    y: display.y + camera.scrollY * (1 - display.scrollFactorY),
  };
}

/**
 * Phaser's test of one tile (`CheckIsoBounds` with `IsometricTileToWorldXY`), written out with the same arithmetic so
 * that it decides every tile as Phaser does.
 */
export function isoTileInView<T extends CullTile>(
  tileX: number,
  tileY: number,
  layer: CullLayer<T>,
  camera: CullCamera,
  tallExtra = 0,
): boolean {
  const display = layer.tilemapLayer;
  const origin = layerOrigin(layer, camera);
  const tileWidth = layer.baseTileWidth * display.scaleX;
  const tileHeight = layer.baseTileHeight * display.scaleY;
  const x = origin.x + (tileX - tileY) * (tileWidth / 2);
  const y = origin.y + (tileX + tileY) * (tileHeight / 2);
  const view = camera.worldView;
  return (
    x > view.x + display.scaleX * layer.tileWidth * (-display.cullPaddingX - 0.5) &&
    x < view.right + display.scaleX * layer.tileWidth * (display.cullPaddingX - 0.5) &&
    y > view.y + display.scaleY * layer.tileHeight * (-display.cullPaddingY - 1.0) &&
    y < view.bottom + display.scaleY * (layer.tileHeight * (display.cullPaddingY - 0.5) + tallExtra)
  );
}

/**
 * The columns and rows that can pass `isoTileInView`, clamped to the layer. A tile is drawn at
 * `(x − y) · w/2, (x + y) · h/2`, so the view's bounds limit `x − y` and `x + y`, and those limit `x` and `y`. The
 * range is a rectangle of columns and rows around the view's diamond of tiles, two to three times as many tiles as pass
 * (about a thousand for a phone instead of all 10,000 of the map), with one tile of slack on each side against rounding.
 */
export function isoTileRange<T extends CullTile>(
  layer: CullLayer<T>,
  camera: CullCamera,
  tallExtra = 0,
): TileRange {
  const all = { left: 0, right: layer.width - 1, top: 0, bottom: layer.height - 1 };
  const display = layer.tilemapLayer;
  const halfWidth = (layer.baseTileWidth * display.scaleX) / 2;
  const halfHeight = (layer.baseTileHeight * display.scaleY) / 2;
  if (!(halfWidth > 0) || !(halfHeight > 0)) return all;
  const origin = layerOrigin(layer, camera);
  const view = camera.worldView;
  const minX = view.x + display.scaleX * layer.tileWidth * (-display.cullPaddingX - 0.5);
  const maxX = view.right + display.scaleX * layer.tileWidth * (display.cullPaddingX - 0.5);
  const minY = view.y + display.scaleY * layer.tileHeight * (-display.cullPaddingY - 1.0);
  const maxY =
    view.bottom + display.scaleY * (layer.tileHeight * (display.cullPaddingY - 0.5) + tallExtra);
  // u = x − y and v = x + y of the tiles that can pass.
  const minU = (minX - origin.x) / halfWidth;
  const maxU = (maxX - origin.x) / halfWidth;
  const minV = (minY - origin.y) / halfHeight;
  const maxV = (maxY - origin.y) / halfHeight;
  return {
    left: Math.max(all.left, Math.floor((minU + minV) / 2) - 1),
    right: Math.min(all.right, Math.ceil((maxU + maxV) / 2) + 1),
    top: Math.max(all.top, Math.floor((minV - maxU) / 2) - 1),
    bottom: Math.min(all.bottom, Math.ceil((maxV - minU) / 2) + 1),
  };
}

/**
 * The tiles of an isometric layer to draw, in the layer's render order (0 right-down, 1 left-down, 2 right-up,
 * 3 left-up), as Phaser's `IsometricCullTiles` returns them; sets the layer's `tilesDrawn` and `tilesTotal`. Fits
 * `TilemapLayer.cullCallback`.
 */
export function cullIsometricInView<T extends CullTile>(
  layer: CullLayer<T>,
  camera: CullCamera,
  output: T[] = [],
  renderOrder = 0,
  tallExtra = 0,
): T[] {
  output.length = 0;
  const display = layer.tilemapLayer;
  const skip = display.skipCull;
  const range: TileRange = skip
    ? { left: 0, right: layer.width - 1, top: 0, bottom: layer.height - 1 }
    : isoTileRange(layer, camera, tallExtra);
  const rightwards = renderOrder === 0 || renderOrder === 2;
  const downwards = renderOrder === 0 || renderOrder === 1;
  const rows = range.bottom - range.top + 1;
  const columns = range.right - range.left + 1;
  for (let row = 0; row < rows; row++) {
    const y = downwards ? range.top + row : range.bottom - row;
    const line = layer.data[y];
    if (line === undefined) continue;
    for (let column = 0; column < columns; column++) {
      const x = rightwards ? range.left + column : range.right - column;
      const tile = line[x];
      if (!tile || tile.index === -1 || !tile.visible || tile.alpha === 0) continue;
      if (!skip && !isoTileInView(x, y, layer, camera, tallExtra)) continue;
      output.push(tile);
    }
  }
  display.tilesDrawn = output.length;
  display.tilesTotal = layer.width * layer.height;
  return output;
}

/**
 * The culling of a layer with tall tiles (MAP-32): a tile taller than the map's tile is drawn bottom-aligned, so its
 * picture reaches `tallExtra` pixels above its cell, and a tile whose cell is just below the view can still show.
 * Fits `TilemapLayer.cullCallback`.
 */
export function isoCullWithTallTiles(tallExtra: number) {
  return <T extends CullTile>(
    layer: CullLayer<T>,
    camera: CullCamera,
    output: T[] = [],
    renderOrder = 0,
  ): T[] => cullIsometricInView(layer, camera, output, renderOrder, tallExtra);
}
