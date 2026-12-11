import { describe, expect, it } from "vitest";
import { prepareWorld } from "./world-data.ts";

const directions = ["south", "west", "east", "north"] as const;

/** An atlas index without packed pictures (MAP-30): the frame lists only, so every frame stays a single file. */
const EMPTY_ATLAS = { atlases: [], pictures: {}, figures: {} };

/** The frame lists of a figure whose frames lie in `folder`, as the atlas index names them. */
function figureFrames(folder: string, wave?: (direction: string) => string[]) {
  return {
    size: { width: 16, height: 24 },
    standing: Object.fromEntries(directions.map((d) => [d, `${folder}/${d}.png`])),
    walk: Object.fromEntries(directions.map((d) => [d, [`${folder}/walk-${d}.png`]])),
    ...(wave === undefined
      ? {}
      : {
          wave: Object.fromEntries(
            directions.map((d) => [d, wave(d).map((f) => `${folder}/${f}`)]),
          ),
        }),
  };
}

describe("preparing world input (MAP-10, AVA-02)", () => {
  it("[MAP-10] prepares maps and resolves all figure textures through the host", () => {
    const summary = {
      version: "import-1",
      name: "Test world",
      startMap: "courtyard",
      tileWidth: 64,
      tileHeight: 32,
      maps: ["courtyard"],
      figures: [{ id: "guest", type: "other", tier: "tier1", metadata: "guests/metadata.json" }],
    };
    const map = {
      type: "map",
      orientation: "isometric",
      width: 1,
      height: 1,
      tilewidth: 64,
      tileheight: 32,
      layers: [],
      tilesets: [],
    };
    const world = prepareWorld({
      summary,
      maps: new Map([["courtyard", map]]),
      atlas: { ...EMPTY_ATLAS, figures: { guest: figureFrames("avatar/guests") } },
      resolveAsset: (path) => `/preview/${path}`,
    });

    expect(world.maps.has("courtyard")).toBe(true);
    expect(world.figures[0]?.size).toEqual({ width: 16, height: 24 });
    expect(world.images.get("frame:guest:south.png")).toBe("/preview/avatar/guests/south.png");
    expect(world.images.get("frame:guest:walk-south.png")).toBe(
      "/preview/avatar/guests/walk-south.png",
    );
  });

  it("[GAME-35] loads the pictures of the frames of a tile animation, not only the tile's own", () => {
    const map = {
      type: "map",
      orientation: "isometric",
      width: 1,
      height: 1,
      tilewidth: 64,
      tileheight: 32,
      layers: [
        {
          type: "tilelayer",
          name: "boden",
          visible: true,
          width: 1,
          height: 1,
          data: [1],
          encoding: "csv",
        },
      ],
      tilesets: [
        {
          firstgid: 1,
          name: "gebaeude",
          columns: 0,
          tilecount: 2,
          tilewidth: 64,
          tileheight: 32,
          tiles: [
            {
              id: 0,
              image: "../tilesets/brunnen-1.png",
              imagewidth: 32,
              imageheight: 32,
              animation: [
                { tileid: 0, duration: 100 },
                { tileid: 1, duration: 100 },
              ],
            },
            { id: 1, image: "../tilesets/brunnen-2.png", imagewidth: 32, imageheight: 32 },
          ],
        },
      ],
    };
    const world = prepareWorld({
      summary: {
        version: "import-1",
        name: "Test world",
        startMap: "courtyard",
        tileWidth: 64,
        tileHeight: 32,
        maps: ["courtyard"],
        figures: [],
      },
      maps: new Map([["courtyard", map]]),
      atlas: EMPTY_ATLAS,
      resolveAsset: (path) => `/preview/${path}`,
    });
    expect(world.images.get("tileset:brunnen-1")).toBe("/preview/tilesets/brunnen-1.png");
    expect(world.images.get("tileset:brunnen-2")).toBe("/preview/tilesets/brunnen-2.png");
  });

  it("[GAME-47] the finds of the guest come with the world, as <map>/<object>", () => {
    const map = {
      type: "map",
      orientation: "isometric",
      width: 1,
      height: 1,
      tilewidth: 64,
      tileheight: 32,
      layers: [],
      tilesets: [],
    };
    const base = {
      version: "import-1",
      name: "Test world",
      startMap: "garten",
      tileWidth: 64,
      tileHeight: 32,
      maps: ["garten"],
      figures: [],
    };
    const prepare = (collected?: { map: string; object: string }[]) =>
      prepareWorld({
        summary: { ...base, ...(collected === undefined ? {} : { collected }) },
        maps: new Map([["garten", map]]),
        atlas: EMPTY_ATLAS,
        resolveAsset: (path) => path,
      });
    expect(prepare().collected.size).toBe(0);
    expect(prepare([{ map: "garten", object: "ring-1" }]).collected).toEqual(
      new Set(["garten/ring-1"]),
    );
  });

  it("[GAME-48][MAP-27] reads the sounds and the music of a map of version 3 and the URL of each MP3", () => {
    const point = (
      id: number,
      name: string,
      properties: { name: string; type: string; value: unknown }[],
    ) => ({ id, name, type: "sound", x: 64, y: 32, point: true, properties });
    const map = {
      type: "map",
      orientation: "isometric",
      width: 4,
      height: 4,
      tilewidth: 64,
      tileheight: 32,
      properties: [
        { name: "music", type: "string", value: "musik.mp3" },
        { name: "musicVolume", type: "float", value: 0.5 },
      ],
      layers: [
        {
          type: "objectgroup",
          name: "Gameplay",
          objects: [
            point(1, "brunnen", [
              { name: "file", type: "string", value: "brunnen.mp3" },
              { name: "radius", type: "int", value: 4 },
            ]),
            point(2, "glocke", [
              { name: "file", type: "string", value: "glocke.mp3" },
              { name: "radius", type: "float", value: 1.5 },
              { name: "loop", type: "bool", value: false },
              { name: "volume", type: "float", value: 0.3 },
            ]),
          ],
        },
      ],
      tilesets: [],
    };
    const world = prepareWorld({
      summary: {
        version: "import-1",
        name: "Test world",
        startMap: "garten",
        tileWidth: 64,
        tileHeight: 32,
        maps: ["garten"],
        figures: [],
      },
      maps: new Map([["garten", map]]),
      atlas: EMPTY_ATLAS,
      resolveAsset: (path) => `/files/${path}`,
    });
    const garten = world.maps.get("garten");
    expect(garten?.music).toEqual({ file: "musik.mp3", volume: 0.5 });
    expect(
      garten?.sounds.map(({ name, radius, loop, volume }) => ({ name, radius, loop, volume })),
    ).toEqual([
      { name: "brunnen", radius: 4, loop: true, volume: 1 },
      { name: "glocke", radius: 1.5, loop: false, volume: 0.3 },
    ]);
    expect(world.audio).toEqual(
      new Map([
        ["musik.mp3", "/files/audio/musik.mp3"],
        ["brunnen.mp3", "/files/audio/brunnen.mp3"],
        ["glocke.mp3", "/files/audio/glocke.mp3"],
      ]),
    );
  });

  it("[GAME-36] reads the wave of a figure from the atlas index, and loads its frames", () => {
    const world = prepareWorld({
      summary: {
        version: "import-1",
        name: "Test world",
        startMap: "courtyard",
        tileWidth: 64,
        tileHeight: 32,
        maps: ["courtyard"],
        figures: [
          {
            id: "herold",
            type: "other",
            tier: "npc",
            wave: "waving",
            metadata: "herold/metadata.json",
          },
          { id: "guest", type: "other", tier: "tier1", metadata: "guest/metadata.json" },
        ],
      },
      maps: new Map([
        [
          "courtyard",
          {
            type: "map",
            orientation: "isometric",
            width: 1,
            height: 1,
            tilewidth: 64,
            tileheight: 32,
            layers: [],
            tilesets: [],
          },
        ],
      ]),
      atlas: {
        ...EMPTY_ATLAS,
        figures: {
          herold: figureFrames("avatar/herold", (d) => [`wave-${d}-0.png`, `wave-${d}-1.png`]),
          guest: figureFrames("avatar/guest"),
        },
      },
      resolveAsset: (path) => `/preview/${path}`,
    });
    const herold = world.figures.find((figure) => figure.id === "herold");
    expect(herold?.wave?.east).toEqual([
      "frame:herold:wave-east-0.png",
      "frame:herold:wave-east-1.png",
    ]);
    expect(world.images.get("frame:herold:wave-south-1.png")).toBe(
      "/preview/avatar/herold/wave-south-1.png",
    );
    // A figure that names no wave has none (the packer lists a wave only for a figure that names one).
    expect(world.figures.find((figure) => figure.id === "guest")?.wave).toBeUndefined();
  });

  it("[GAME-41] the showIndicator the admin set for objects and NPCs is listed by map and name", () => {
    const world = prepareWorld({
      summary: {
        version: "import-1",
        name: "Test world",
        startMap: "courtyard",
        tileWidth: 64,
        tileHeight: 32,
        maps: ["courtyard"],
        figures: [],
        indicators: [{ map: "courtyard", object: "altar", showIndicator: false }],
      },
      maps: new Map([
        [
          "courtyard",
          {
            type: "map",
            orientation: "isometric",
            width: 1,
            height: 1,
            tilewidth: 64,
            tileheight: 32,
            layers: [],
            tilesets: [],
          },
        ],
      ]),
      atlas: EMPTY_ATLAS,
      resolveAsset: (path) => path,
    });
    expect(world.showIndicator).toEqual(new Map([["courtyard/altar", false]]));
  });

  it("[GAME-50][GAME-56] names the URLs of the loading animation and its still image, as far as the world has them", () => {
    const base = {
      version: "import-1",
      name: "Test world",
      startMap: "courtyard",
      tileWidth: 64,
      tileHeight: 32,
      maps: [],
      figures: [],
    };
    const prepareWorldOf = (loading?: {
      frames: { file: string; duration: number }[];
      still: boolean;
      sound?: boolean;
    }) =>
      prepareWorld({
        summary: {
          ...base,
          ...(loading === undefined ? {} : { loading: { sound: false, ...loading } }),
        },
        maps: new Map(),
        atlas: EMPTY_ATLAS,
        resolveAsset: (path) => `/world/${path}`,
      });
    const prepare = (loading?: Parameters<typeof prepareWorldOf>[0]) =>
      prepareWorldOf(loading).loading;
    const frames = [
      { file: "loading/frames/a.png", duration: 100 },
      { file: "loading/frames/b.png", duration: 250 },
    ];
    expect(prepare({ frames, still: true })).toEqual({
      frames: [
        { url: "/world/loading/frames/a.png", duration: 100 },
        { url: "/world/loading/frames/b.png", duration: 250 },
      ],
      still: "/world/loading/still.png",
    });
    expect(prepare({ frames: [], still: false })).toEqual({ frames: [] });
    expect(prepare()).toEqual({ frames: [] });
    // The loading sound (MAP-38, GAME-56) is a file of the world's sounds under its package path.
    expect(prepare({ frames: [], still: false, sound: true })).toEqual({
      frames: [],
      sound: "loading/sound.mp3",
    });
    expect(
      prepareWorldOf({ frames: [], still: false, sound: true }).audio.get("loading/sound.mp3"),
    ).toBe("/world/loading/sound.mp3");
    expect(prepareWorldOf({ frames: [], still: false }).audio.size).toBe(0);
  });
  it("[MAP-30] with the atlas index, the frames come from the index and packed pictures are frames of their atlas pages", () => {
    const map = {
      type: "map",
      orientation: "isometric",
      width: 2,
      height: 1,
      tilewidth: 64,
      tileheight: 32,
      layers: [
        {
          type: "tilelayer",
          name: "boden",
          visible: true,
          width: 2,
          height: 1,
          data: [1, 2],
          encoding: "csv",
        },
      ],
      tilesets: [
        {
          firstgid: 1,
          name: "sammlung",
          columns: 0,
          tilecount: 1,
          tilewidth: 64,
          tileheight: 32,
          tiles: [{ id: 0, image: "../tilesets/brunnen.png", imagewidth: 32, imageheight: 32 }],
        },
        {
          firstgid: 2,
          name: "boden",
          image: "../tilesets/boden.png",
          imagewidth: 64,
          imageheight: 32,
          columns: 1,
          tilecount: 1,
          tilewidth: 64,
          tileheight: 32,
        },
      ],
    };
    const lists = (prefix: string) =>
      Object.fromEntries(
        directions.map((direction) => [direction, [`${prefix}-${direction}.png`]]),
      );
    const rect = (atlas: string, x: number) => ({ atlas, x, y: 1, width: 16, height: 24 });
    const atlas = {
      atlases: [
        { file: "atlas/figure-guest-1.png", width: 200, height: 26 },
        { file: "atlas/bird-1.png", width: 40, height: 10 },
        { file: "atlas/tiles-1.png", width: 34, height: 34 },
        { file: "atlas/figure-unused-1.png", width: 18, height: 26 },
      ],
      pictures: {
        "avatar/guests/south.png": rect("atlas/figure-guest-1.png", 1),
        "avatar/guests/walk-south.png": rect("atlas/figure-guest-1.png", 19),
        "ambient/flyers/bird/fly-east.png": {
          atlas: "atlas/bird-1.png",
          x: 1,
          y: 1,
          width: 8,
          height: 8,
        },
        "tilesets/brunnen.png": { atlas: "atlas/tiles-1.png", x: 1, y: 1, width: 32, height: 32 },
      },
      figures: {
        guest: {
          size: { width: 16, height: 24 },
          standing: Object.fromEntries(
            directions.map((direction) => [direction, `avatar/guests/${direction}.png`]),
          ),
          walk: lists("avatar/guests/walk"),
        },
      },
      flyers: {
        // An animated bird, and a still airplane that flies to the west only.
        bird: {
          size: { width: 8, height: 8 },
          east: ["ambient/flyers/bird/fly-east.png"],
          west: ["ambient/flyers/bird/fly-west.png"],
          sound: true,
          soundRadius: 6,
          soundVolume: 0.5,
        },
        airplane: {
          size: { width: 48, height: 16 },
          east: [],
          west: ["ambient/flyers/airplane/west.png"],
          path: "grid" as const,
        },
      },
    };
    const world = prepareWorld({
      summary: {
        version: "import-1",
        name: "Test world",
        startMap: "courtyard",
        tileWidth: 64,
        tileHeight: 32,
        maps: ["courtyard"],
        figures: [{ id: "guest", type: "other", tier: "tier1", metadata: "guests/metadata.json" }],
        formatVersion: 4,
        flyers: true,
      },
      maps: new Map([["courtyard", map]]),
      atlas,
      resolveAsset: (path) => `/w/${path}`,
    });

    // The figure and the bird keep their texture keys; no metadata file is needed.
    expect(world.figures[0]?.standing.south).toBe("frame:guest:south.png");
    expect(world.figures[0]?.walk.south).toEqual(["frame:guest:walk-south.png"]);
    expect(world.flyers).toHaveLength(2);
    const [airplane, bird] = world.flyers;
    expect(bird?.flying.east).toEqual(["frame:$flyer/bird:fly-east.png"]);
    expect(airplane).toEqual({
      size: { width: 48, height: 16 },
      flying: { east: [], west: ["frame:$flyer/airplane:west.png"] },
      path: "grid",
      soundRadius: 10,
      soundVolume: 1,
    });
    expect(bird?.path).toBe("level");
    // The bird has a sound (6.4s): a key of its own among the audio files, resolved like them; the airplane is silent.
    expect(bird?.sound).toBe("ambient/flyers/bird/sound.mp3");
    expect(airplane?.sound).toBeUndefined();
    expect(bird?.soundRadius).toBe(6);
    expect(airplane?.soundRadius).toBe(10);
    expect(bird?.soundVolume).toBe(0.5);
    expect(airplane?.soundVolume).toBe(1);
    expect(world.audio.get("ambient/flyers/bird/sound.mp3")).toBe(
      "/w/ambient/flyers/bird/sound.mp3",
    );
    // Packed pictures are frames of their pages; the pages they use are loaded, an unused one is not.
    expect(world.atlases.frames.get("frame:guest:walk-south.png")).toEqual({
      texture: "atlas:atlas/figure-guest-1.png",
      x: 19,
      y: 1,
      width: 16,
      height: 24,
    });
    expect(world.atlases.frames.get("tileset:brunnen")?.texture).toBe("atlas:atlas/tiles-1.png");
    expect([...world.atlases.pages.keys()].sort()).toEqual([
      "atlas:atlas/bird-1.png",
      "atlas:atlas/figure-guest-1.png",
      "atlas:atlas/tiles-1.png",
    ]);
    expect(world.atlases.pages.get("atlas:atlas/tiles-1.png")).toBe("/w/atlas/tiles-1.png");
    // A sheet and a picture the index does not list stay single files.
    expect(world.images.get("tileset:boden")).toBe("/w/tilesets/boden.png");
    expect(world.images.get("frame:$flyer/bird:fly-west.png")).toBe(
      "/w/ambient/flyers/bird/fly-west.png",
    );
    expect(world.images.get("frame:$flyer/airplane:west.png")).toBe(
      "/w/ambient/flyers/airplane/west.png",
    );
    expect(world.images.has("frame:guest:south.png")).toBe(false);
    expect(world.images.has("tileset:brunnen")).toBe(false);
  });

  it("[MAP-30] a figure the atlas index does not list is refused", () => {
    expect(() =>
      prepareWorld({
        summary: {
          version: "import-1",
          name: "Test world",
          startMap: "courtyard",
          tileWidth: 64,
          tileHeight: 32,
          maps: [],
          figures: [
            { id: "guest", type: "other", tier: "tier1", metadata: "guests/metadata.json" },
          ],
        },
        maps: new Map(),
        atlas: { atlases: [], pictures: {}, figures: {} },
        resolveAsset: (path) => path,
      }),
    ).toThrow("Missing frames of figure guest");
  });
});
