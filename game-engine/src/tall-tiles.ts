// Tall terrain tiles (world format version 4, MAP-32): a tile taller than the map's tile is drawn bottom-aligned on
// its grid cell, as Tiled draws it. Phaser draws a tile from the top of its cell, minus the tileset's `tileOffset.y`
// (`TransformerTile`), so the extra height becomes that offset. The silhouettes of figures behind Foreground layers
// read the same offset (`silhouette-layer.ts`), and the culling gets the extra height so that it keeps a tall tile
// until its picture leaves the view. Free of Phaser, so that it can be tested without a browser.

/** The part of a Phaser tileset that is read and set here. */
export interface TallTileset {
  tileHeight: number;
  tileOffset: { x: number; y: number };
}

/**
 * Moves the picture of every tileset whose tiles are taller than the map's tile (`baseHeight`) up by the extra height,
 * and returns the largest extra height of the layer (0 without tall tiles).
 */
export function alignTallTiles(tilesets: readonly TallTileset[], baseHeight: number): number {
  let largest = 0;
  for (const tileset of tilesets) {
    const extra = Math.max(0, tileset.tileHeight - baseHeight);
    tileset.tileOffset.y = extra;
    largest = Math.max(largest, extra);
  }
  return largest;
}
