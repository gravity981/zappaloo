import type Phaser from "phaser";
import { describe, expect, it } from "vitest";
import {
  pictureRef,
  pictureRegion,
  registerPictures,
  setTilesetPicture,
  showPicture,
} from "./pictures.ts";
import type { AtlasPictures } from "./world-data.ts";

/** A texture manager that knows the frames added to its textures. */
function fakeScene(textureKeys: string[]) {
  const frames = new Map(textureKeys.map((key) => [key, new Map<string, number[]>()]));
  const textures = {
    exists: (key: string) => frames.has(key),
    get: (key: string) => {
      const own = frames.get(key) ?? new Map<string, number[]>();
      return {
        key,
        get: () => ({ source: { glTexture: `gl:${key}` } }),
        has: (name: string) => own.has(name),
        add: (name: string, _source: number, x: number, y: number, width: number, height: number) =>
          own.set(name, [x, y, width, height]),
      };
    },
  };
  const scene = { game: {}, textures } as unknown as Phaser.Scene;
  return { scene, frames };
}

const atlases: AtlasPictures = {
  pages: new Map([["atlas:atlas/figure-guest-1.png", "/w/atlas/figure-guest-1.png"]]),
  frames: new Map([
    [
      "frame:guest:south.png",
      { texture: "atlas:atlas/figure-guest-1.png", x: 19, y: 1, width: 16, height: 24 },
    ],
    [
      "tileset:haus",
      { texture: "atlas:atlas/figure-guest-1.png", x: 37, y: 1, width: 64, height: 48 },
    ],
  ]),
};

describe("pictures drawn from atlases (MAP-30)", () => {
  it("[MAP-30] a packed picture is the frame of its key in its page; a single file is its own texture", () => {
    const { scene, frames } = fakeScene(["atlas:atlas/figure-guest-1.png", "tileset:boden"]);
    registerPictures(scene, atlases);
    expect(frames.get("atlas:atlas/figure-guest-1.png")?.get("frame:guest:south.png")).toEqual([
      19, 1, 16, 24,
    ]);
    expect(pictureRef(scene, "frame:guest:south.png")).toEqual({
      texture: "atlas:atlas/figure-guest-1.png",
      frame: "frame:guest:south.png",
    });
    expect(pictureRef(scene, "tileset:boden")).toEqual({ texture: "tileset:boden" });
  });

  it("[MAP-30] a rectangle of a packed picture lies at the picture's place in its page", () => {
    const { scene, frames } = fakeScene(["atlas:atlas/figure-guest-1.png", "tileset:boden"]);
    registerPictures(scene, atlases);
    expect(pictureRegion(scene, "tileset:haus", { x: 0, y: 0, width: 64, height: 48 })).toEqual({
      texture: "atlas:atlas/figure-guest-1.png",
      frame: "37,1,64,48",
    });
    expect(frames.get("atlas:atlas/figure-guest-1.png")?.get("37,1,64,48")).toEqual([
      37, 1, 64, 48,
    ]);
    // A cell of a sheet, which stayed a single file.
    expect(pictureRegion(scene, "tileset:boden", { x: 64, y: 0, width: 64, height: 32 })).toEqual({
      texture: "tileset:boden",
      frame: "64,0,64,32",
    });
  });

  it("[MAP-30] a sprite changes its texture only when it shows another picture", () => {
    const { scene } = fakeScene(["atlas:atlas/figure-guest-1.png", "tileset:boden"]);
    registerPictures(scene, atlases);
    const calls: [string, string | undefined][] = [];
    const fake = {
      scene,
      texture: { key: "tileset:boden" },
      frame: { name: "__BASE" },
      setTexture(texture: string, frame?: string) {
        calls.push([texture, frame]);
        fake.texture = { key: texture };
        fake.frame = { name: frame ?? "__BASE" };
        return fake;
      },
    };
    const sprite = fake as unknown as Phaser.GameObjects.Sprite;
    showPicture(sprite, "tileset:boden");
    expect(calls).toEqual([]);
    showPicture(sprite, "frame:guest:south.png");
    showPicture(sprite, "frame:guest:south.png");
    expect(calls).toEqual([["atlas:atlas/figure-guest-1.png", "frame:guest:south.png"]]);
  });

  it("[MAP-30] the tileset of a packed collection tile takes its rectangle in the atlas page, a single image its whole texture", () => {
    const { scene } = fakeScene(["atlas:atlas/figure-guest-1.png", "tileset:boden"]);
    registerPictures(scene, atlases);
    const tileset = (calls: unknown[][]) => ({
      image: null as unknown,
      glTexture: null as unknown,
      setImage: (texture: unknown) => calls.push(["setImage", texture]),
      updateTileData: (...args: number[]) => calls.push(["updateTileData", ...args]),
    });
    const packedCalls: unknown[][] = [];
    const packed = tileset(packedCalls);
    expect(
      setTilesetPicture(scene, packed as unknown as Phaser.Tilemaps.Tileset, "tileset:haus"),
    ).toBe(true);
    // No setImage: it would fit the grid to the whole page first.
    expect(packedCalls).toEqual([["updateTileData", 64, 48, 37, 1]]);
    expect(packed.glTexture).toBe("gl:atlas:atlas/figure-guest-1.png");
    expect((packed.image as { key: string }).key).toBe("atlas:atlas/figure-guest-1.png");

    const singleCalls: unknown[][] = [];
    expect(
      setTilesetPicture(
        scene,
        tileset(singleCalls) as unknown as Phaser.Tilemaps.Tileset,
        "tileset:boden",
      ),
    ).toBe(true);
    expect(singleCalls.map((call) => call[0])).toEqual(["setImage"]);
    // A picture whose texture did not load.
    expect(
      setTilesetPicture(scene, tileset([]) as unknown as Phaser.Tilemaps.Tileset, "tileset:fehlt"),
    ).toBe(false);
  });
});
