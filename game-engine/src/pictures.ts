// The pictures of a world drawn from its atlases (sw-architecture.md 14.4 "Atlases", MAP-30). A picture keeps its
// texture key (`frame:<figure>:<path>`, `tileset:<name>`); a packed picture is the frame of that name in the texture of
// its atlas page, a picture that stayed a single file is its own texture. Every sprite, tile and tile object asks here
// which texture and frame to show, so the figures and tile objects of a map share a few textures and the GPU draws
// them in few batches.
import type Phaser from "phaser";
import type { AtlasFrame, AtlasPictures } from "./world-data.ts";

/** The texture and the frame that show a picture; without a frame, the texture's whole image. */
export interface PictureRef {
  texture: string;
  frame?: string;
}

const packedOf = new WeakMap<Phaser.Game, ReadonlyMap<string, AtlasFrame>>();

/**
 * Adds a frame for every packed picture to the texture of its page, once the pages are loaded, and remembers for the
 * game where each picture is. A page that did not load leaves its pictures without frames.
 */
export function registerPictures(scene: Phaser.Scene, atlases: AtlasPictures): void {
  for (const [key, frame] of atlases.frames) {
    if (!scene.textures.exists(frame.texture)) continue;
    const texture = scene.textures.get(frame.texture);
    if (!texture.has(key)) texture.add(key, 0, frame.x, frame.y, frame.width, frame.height);
  }
  packedOf.set(scene.game, atlases.frames);
}

/** The texture and frame of a picture by its key. */
export function pictureRef(scene: Phaser.Scene, key: string): PictureRef {
  const packed = packedOf.get(scene.game)?.get(key);
  return packed === undefined ? { texture: key } : { texture: packed.texture, frame: key };
}

/**
 * A rectangle of a picture (a sheet's cell, or the whole image of a collection tile) as a frame of the texture that
 * holds it; the frame is named by its place in that texture, so two pictures never share one by mistake.
 */
export function pictureRegion(
  scene: Phaser.Scene,
  key: string,
  crop: { x: number; y: number; width: number; height: number },
): Required<PictureRef> {
  const packed = packedOf.get(scene.game)?.get(key);
  const texture = packed?.texture ?? key;
  const x = crop.x + (packed?.x ?? 0);
  const y = crop.y + (packed?.y ?? 0);
  const frame = `${String(x)},${String(y)},${String(crop.width)},${String(crop.height)}`;
  const target = scene.textures.get(texture);
  if (!target.has(frame)) target.add(frame, 0, x, y, crop.width, crop.height);
  return { texture, frame };
}

/**
 * Gives the tileset of an image-collection tile (Phaser makes one per tile) its picture. A packed picture is the
 * rectangle of its atlas page: the tileset gets the page's texture and the rectangle as its one tile. `setImage` is not
 * used for it, because it first fits the tile grid to the whole page and warns that the page is no multiple of the
 * tile; the two fields it sets are set here, as it sets them.
 */
export function setTilesetPicture(
  scene: Phaser.Scene,
  tileset: Phaser.Tilemaps.Tileset,
  key: string,
): boolean {
  const packed = packedOf.get(scene.game)?.get(key);
  const texture = packed?.texture ?? key;
  if (!scene.textures.exists(texture)) return false;
  const target = scene.textures.get(texture);
  if (packed === undefined) {
    tileset.setImage(target);
    return true;
  }
  const writable = tileset as {
    image: Phaser.Textures.Texture | null;
    glTexture: Phaser.Tilemaps.Tileset["glTexture"];
  };
  writable.image = target;
  writable.glTexture = target.get("__BASE").source.glTexture;
  tileset.updateTileData(packed.width, packed.height, packed.x, packed.y);
  return true;
}

/** Shows a picture on a sprite, unless it shows it already. */
export function showPicture(
  sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
  key: string,
): void {
  const ref = pictureRef(sprite.scene, key);
  const frame = ref.frame ?? "__BASE";
  if (sprite.texture.key === ref.texture && sprite.frame.name === frame) return;
  sprite.setTexture(ref.texture, ref.frame);
}

/** A new sprite that shows a picture. */
export function pictureSprite(
  scene: Phaser.Scene,
  x: number,
  y: number,
  key: string,
): Phaser.GameObjects.Sprite {
  const ref = pictureRef(scene, key);
  return scene.add.sprite(x, y, ref.texture, ref.frame);
}
