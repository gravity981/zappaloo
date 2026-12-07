import { describe, expect, it } from "vitest";
import { applyFaceGuides, parseMap, walkLayerOrder } from "./map-model.ts";

/** A 3 × 3 isometric map of 64 × 32 tiles, written the way Tiled exports it. */
function tiledMap(
  extra: {
    layers?: unknown[];
    objects?: unknown[];
    properties?: unknown[];
    tilesets?: Record<string, unknown>[];
  } = {},
) {
  return {
    type: "map",
    orientation: "isometric",
    width: 3,
    height: 3,
    tilewidth: 64,
    tileheight: 32,
    properties: extra.properties ?? [{ name: "name", type: "string", value: "Kirche" }],
    tilesets: extra.tilesets ?? [
      {
        firstgid: 1,
        name: "boden",
        image: "../tilesets/boden.png",
        imagewidth: 256,
        imageheight: 128,
        margin: 0,
        spacing: 0,
        tilewidth: 64,
        tileheight: 32,
        tilecount: 16,
        columns: 4,
      },
      {
        firstgid: 30,
        name: "gebaeude",
        columns: 0,
        tilecount: 2,
        tilewidth: 64,
        tileheight: 32,
        tiles: [
          {
            id: 0,
            image: "../tilesets/haus.png",
            imagewidth: 128,
            imageheight: 96,
            objectgroup: {
              type: "objectgroup",
              name: "",
              objects: [
                {
                  id: 1,
                  name: "collision",
                  x: 0,
                  y: 0,
                  polygon: [
                    { x: 8, y: 80 },
                    { x: 120, y: 80 },
                    { x: 64, y: 60 },
                  ],
                },
                {
                  id: 4,
                  name: "trigger",
                  x: 3,
                  y: 4,
                  polygon: [
                    { x: 0, y: 0 },
                    { x: 8, y: 0 },
                    { x: 8, y: 8 },
                  ],
                },
                {
                  id: 5,
                  name: "occlusion",
                  x: 4,
                  y: 2,
                  polyline: [
                    { x: 20, y: 12 },
                    { x: 108, y: 12 },
                  ],
                },
              ],
            },
          },
          {
            id: 1,
            image: "../tilesets/portal.png",
            imagewidth: 64,
            imageheight: 32,
            objectgroup: {
              type: "objectgroup",
              name: "",
              objects: [
                {
                  id: 3,
                  name: "trigger",
                  x: 0,
                  y: 0,
                  polygon: [
                    { x: 0, y: 0 },
                    { x: 20, y: 0 },
                    { x: 20, y: 20 },
                  ],
                },
              ],
            },
          },
        ],
      },
    ],
    layers: extra.layers ?? [
      {
        type: "group",
        name: "Terrain",
        visible: true,
        layers: [
          {
            type: "tilelayer",
            name: "boden",
            visible: true,
            width: 3,
            height: 3,
            data: [1, 2, 3, 4, 0, 0, 0, 0, 0],
          },
        ],
      },
      {
        type: "tilelayer",
        name: "versteckt",
        visible: false,
        width: 3,
        height: 3,
        data: [1, 1, 1, 1, 1, 1, 1, 1, 1],
      },
      {
        type: "tilelayer",
        name: "collision",
        visible: false,
        width: 3,
        height: 3,
        data: [0, 0, 0, 0, 1, 0, 0, 0, 0],
      },
      {
        type: "objectgroup",
        name: "Objekte",
        visible: true,
        objects: extra.objects ?? [
          { id: 10, name: "start", type: "spawn", x: 96, y: 64, point: true, properties: [] },
          {
            id: 11,
            name: "zum-garten",
            type: "portal",
            gid: 31,
            x: 0,
            y: 128,
            width: 64,
            height: 32,
            rotation: 0,
            properties: [
              { name: "targetMap", type: "string", value: "garten" },
              { name: "targetSpawn", type: "string", value: "start" },
            ],
          },
          {
            id: 12,
            name: "",
            type: "decoration",
            gid: 30,
            x: 160,
            y: 160,
            width: 128,
            height: 96,
            rotation: 0,
            properties: [],
          },
          {
            id: 13,
            name: "",
            type: "border",
            x: 0,
            y: 0,
            polygon: [
              { x: 0, y: 0 },
              { x: 50, y: 0 },
              { x: 50, y: 50 },
            ],
            properties: [],
          },
        ],
      },
    ],
  };
}

describe("the map as the game draws it (MAP-02, GAME-19)", () => {
  it("[MAP-02] the ground is drawn from the visible tile layers, group layers read recursively, hidden layers not", () => {
    const map = parseMap("kirche", tiledMap());
    expect(map.ground).toHaveLength(4);
    expect(map.drawnLayers).toBe(1);
    expect(map.name).toBe("Kirche");
  });

  it("[MAP-35] the tiles of a layer marked cloudbank are kept with their kind and picture height; other layers are not", () => {
    const json = tiledMap() as { layers: { layers?: { properties?: unknown }[] }[] };
    const boden = json.layers[0]?.layers?.[0];
    if (boden === undefined) throw new Error("no layer");
    expect(parseMap("kirche", json).cloudBanks).toEqual([]);
    boden.properties = [{ name: "cloudbank", type: "string", value: "foot" }];
    const [bank, ...others] = parseMap("kirche", json).cloudBanks;
    expect(others).toEqual([]);
    expect(bank?.kind).toBe("foot");
    // The layer has four tiles at the start of its data (the others are empty).
    expect(bank?.cells.map(({ column, row }) => [column, row])).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [0, 1],
    ]);
    boden.properties = [{ name: "cloudbank", type: "string", value: "sideways" }];
    expect(parseMap("kirche", json).cloudBanks).toEqual([]);
  });

  it("[MAP-35] the cells of a layer marked cloudbank clear are kept, also when the layer is hidden, and make no bank", () => {
    const json = tiledMap() as {
      layers: { layers?: { properties?: unknown; visible?: boolean }[] }[];
    };
    const boden = json.layers[0]?.layers?.[0];
    if (boden === undefined) throw new Error("no layer");
    expect(parseMap("kirche", json).cloudClear).toEqual([]);
    boden.properties = [{ name: "cloudbank", type: "string", value: "clear" }];
    const shown = parseMap("kirche", json);
    expect(shown.cloudBanks).toEqual([]);
    expect(shown.cloudClear.map(({ column, row }) => [column, row])).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [0, 1],
    ]);
    expect(shown.ground).toHaveLength(4);
    // Each cell keeps its tile's picture, so that the picture's pixels can be cut out of the bank too.
    expect(shown.cloudClear.every((cell) => cell.image !== undefined)).toBe(true);
    boden.visible = false;
    const hidden = parseMap("kirche", json);
    expect(hidden.cloudClear).toHaveLength(4);
    expect(hidden.ground).toHaveLength(0);
  });

  it("[MAP-02] the collision layer blocks its cells and is not drawn", () => {
    const map = parseMap("kirche", tiledMap());
    expect([...map.obstacles.blockedCells]).toEqual(["1,1"]);
    expect(map.ground.every((draw) => draw.image.key === "tileset:boden")).toBe(true);
  });

  it("[GAME-16][GAME-15] a portal is a clickable object with a target, not a walk-in trigger area with an arrow", () => {
    const map = parseMap("kirche", tiledMap());
    expect(map.portals).toHaveLength(0);
    const portal = map.clickables.find((area) => area.name === "zum-garten");
    expect(portal).toMatchObject({
      hidden: false,
      objectId: 11,
      portal: { targetMap: "garten", targetSpawn: "start" },
    });
    // Its shape is the picture's rectangle (64 × 32 here), and it has an approach point like any clickable object.
    expect(portal?.polygon).toHaveLength(4);
    expect(portal?.approach).toBeDefined();
    // The picture is still drawn.
    expect(map.objects.map((draw) => draw.objectId)).toContain(11);
  });

  it("[MAP-02] the spawn points and the border are read from the objects", () => {
    const map = parseMap("kirche", tiledMap());
    // The point lies half a tile width to the right of the projected tile corner, as Tiled shows it.
    expect(map.spawns.get("start")).toEqual({ x: 64, y: 80 });
    expect(map.obstacles.borders).toHaveLength(1);
  });

  it("[GAME-05][GAME-08][MAP-03] clickable objects are read with their label, preset, easter-egg flag and approach point", () => {
    const property = (name: string, value: unknown) => ({ name, type: "string", value });
    const map = parseMap(
      "kirche",
      tiledMap({
        objects: [
          { id: 1, name: "start", type: "spawn", x: 96, y: 64, point: true, properties: [] },
          {
            id: 2,
            name: "altar",
            type: "clickable",
            x: 64,
            y: 64,
            width: 32,
            height: 16,
            properties: [
              property("label", "Programm"),
              property("action", "page"),
              property("page", "programme"),
              property("approach", "davor"),
            ],
          },
          { id: 3, name: "davor", x: 128, y: 160, point: true, properties: [] },
          {
            id: 4,
            name: "osterei",
            type: "clickable",
            x: 32,
            y: 32,
            width: 16,
            height: 16,
            properties: [{ name: "hidden", type: "bool", value: true }],
          },
        ],
      }),
    );
    expect(map.clickables.map((item) => item.name)).toEqual(["altar", "osterei"]);
    const [altar, egg] = map.clickables;
    expect(altar).toMatchObject({
      label: "Programm",
      hidden: false,
      preset: { kind: "page", page: "programme" },
    });
    // The named approach point, in the map's pixel space.
    expect(altar?.approach).toEqual({ x: 0, y: 144 });
    expect(egg?.hidden).toBe(true);
    expect(egg?.preset).toBeUndefined();
    // Without an approach point: below the object's bottom edge (14.2).
    const bottom = Math.max(...(egg?.polygon.map((point) => point.y) ?? []));
    expect(egg?.approach.y).toBe(bottom + 16);
  });

  it("[GAME-20] a bottom-aligned tile object shares its image transform with collision and trigger guides", () => {
    const map = parseMap("kirche", tiledMap());
    // The portal is a tile object too; the decoration is the one at (160, 160).
    expect(map.objects).toHaveLength(2);
    const anchor = { x: 0, y: 160 };
    const topLeft = { x: -32, y: 64 };
    const object = map.objects.find((item) => item.x === topLeft.x);
    expect(object).toMatchObject({
      x: topLeft.x,
      y: topLeft.y,
      width: 128,
      height: 96,
      depth: anchor.y,
    });
    expect(map.obstacles.solids).toHaveLength(1);
    expect(map.obstacles.solids[0]?.[0]).toEqual({ x: topLeft.x + 8, y: topLeft.y + 80 });
    expect(map.occluders).toEqual([
      {
        depth: anchor.y,
        line: [
          { x: topLeft.x + 24, y: topLeft.y + 14 },
          { x: topLeft.x + 112, y: topLeft.y + 14 },
        ],
        // The picture of the object, which decides whether a figure overlaps it (GAME-19).
        bounds: { x: topLeft.x, y: topLeft.y, width: 128, height: 96 },
      },
    ]);
  });

  it("[GAME-20] an oversized collection tile uses its cell's bottom edge", () => {
    const layers = [
      {
        type: "tilelayer",
        name: "boden",
        visible: true,
        width: 3,
        height: 3,
        data: [30, 0, 0, 0, 0, 0, 0, 0, 0],
        encoding: "csv",
      },
    ];
    const map = parseMap("kirche", tiledMap({ layers }));
    expect(map.ground[0]).toMatchObject({
      x: 0,
      y: -64,
      width: 128,
      height: 96,
    });
  });

  it("[GAME-36] the NPCs of the map: their figure, label and preset, their position, and the path they walk (it starts at its first point)", () => {
    const npc = (id: number, name: string, properties: unknown[]) => ({
      id,
      name,
      type: "npc",
      x: 96,
      y: 64,
      point: true,
      properties,
    });
    const text = (name: string, value: string) => ({ name, type: "string", value });
    const map = parseMap(
      "kirche",
      tiledMap({
        objects: [
          {
            id: 20,
            name: "runde",
            type: "path",
            x: 0,
            y: 0,
            polyline: [
              { x: 0, y: 0 },
              { x: 64, y: 0 },
              { x: 64, y: 64 },
            ],
            properties: [],
          },
          npc(21, "kuester", [
            text("figure", "herold"),
            text("label", "Küster"),
            text("action", "page"),
            text("page", "programme"),
          ]),
          npc(22, "gaertner", [text("figure", "kid"), text("path", "runde")]),
          npc(23, "ohne-figur", []),
          npc(24, "falscher-weg", [text("figure", "kid"), text("path", "nirgends")]),
        ],
      }),
    );
    expect(map.npcs.map((item) => item.name)).toEqual(["kuester", "gaertner", "falscher-weg"]);
    expect(map.npcs[0]).toEqual({
      name: "kuester",
      objectId: 21,
      figure: "herold",
      label: "Küster",
      position: { x: 64, y: 80 },
      preset: { kind: "page", page: "programme" },
    });
    // On a path the NPC starts at the polyline's first point and walks the points in order.
    expect(map.npcs[1]?.position).toEqual({ x: 32, y: 0 });
    expect(map.npcs[1]?.path).toEqual([
      { x: 32, y: 0 },
      { x: 96, y: 32 },
      { x: 32, y: 64 },
    ]);
    // A path of another name is no path: the NPC stands where its point is.
    expect(map.npcs[2]?.path).toBeUndefined();
    expect(map.npcs[2]?.position).toEqual({ x: 64, y: 80 });
    // NPCs are no clickable objects of the map: they have neither sparkles nor an edge indicator.
    expect(map.clickables).toEqual([]);
  });

  it("[GAME-35] an animated collection tile lists the textures and durations of its frames; a still tile has none", () => {
    const base = tiledMap();
    const tilesets = base.tilesets.map((set) =>
      set.name === "gebaeude"
        ? {
            ...set,
            tiles: [
              {
                id: 0,
                image: "../tilesets/brunnen-1.png",
                imagewidth: 32,
                imageheight: 32,
                animation: [
                  { tileid: 0, duration: 150 },
                  { tileid: 1, duration: 250 },
                ],
              },
              { id: 1, image: "../tilesets/brunnen-2.png", imagewidth: 32, imageheight: 32 },
              { id: 2, image: "../tilesets/stein.png", imagewidth: 32, imageheight: 32 },
            ],
          }
        : set,
    );
    const layers = [
      {
        type: "tilelayer",
        name: "boden",
        visible: true,
        width: 3,
        height: 3,
        data: [30, 31, 32, 0, 0, 0, 0, 0, 0],
        encoding: "csv",
      },
    ];
    const map = parseMap("kirche", tiledMap({ layers, tilesets }));
    expect(map.ground[0]?.image.animation).toEqual([
      { key: "tileset:brunnen-1", duration: 150 },
      { key: "tileset:brunnen-2", duration: 250 },
    ]);
    expect(map.ground[1]?.image.animation).toBeUndefined();
    expect(map.ground[2]?.image.animation).toBeUndefined();
  });

  it("[GAME-20] sheet crops derive columns from dimensions and include margin and spacing", () => {
    const base = tiledMap();
    const tilesets = base.tilesets.map((set, index) =>
      index === 0 ? { ...set, margin: 2, spacing: 3, imagewidth: 271, imageheight: 143 } : set,
    );
    const layers = [
      {
        type: "tilelayer",
        name: "boden",
        visible: true,
        width: 3,
        height: 3,
        data: [1, 2, 0, 0, 0, 0, 0, 0, 0],
        encoding: "csv",
      },
    ];
    const map = parseMap("kirche", tiledMap({ layers, tilesets }));
    expect(map.ground[0]?.image.crop).toEqual({ x: 2, y: 2, width: 64, height: 32 });
    expect(map.ground[1]?.image.crop).toEqual({ x: 69, y: 2, width: 64, height: 32 });
  });

  it("[GAME-20] a sheet with per-tile properties from Tiled still takes its tiles from the sheet", () => {
    const base = tiledMap();
    const tilesets = base.tilesets.map((set, index) =>
      index === 0
        ? {
            ...set,
            tiles: [{ id: 1, properties: [{ name: "kind", type: "string", value: "wand" }] }],
          }
        : set,
    );
    const layers = [
      {
        type: "tilelayer",
        name: "boden",
        visible: true,
        width: 3,
        height: 3,
        data: [2, 0, 0, 0, 0, 0, 0, 0, 0],
        encoding: "csv",
      },
    ];
    const map = parseMap("kirche", tiledMap({ layers, tilesets }));
    expect(map.ground[0]?.image.crop).toEqual({ x: 64, y: 0, width: 64, height: 32 });
  });

  it("[MAP-02] the tiles of a Base64 layer are read like the array of a CSV layer", () => {
    const values = [1, 2, 3, 4, 0, 0, 0, 0, 0];
    const bytes = new Uint8Array(values.length * 4);
    const view = new DataView(bytes.buffer);
    values.forEach((value, index) => {
      view.setUint32(index * 4, value, true);
    });
    const base64 = btoa(bytes.reduce((binary, byte) => binary + String.fromCharCode(byte), ""));
    const layers = [
      {
        type: "tilelayer",
        name: "boden",
        visible: true,
        width: 3,
        height: 3,
        data: base64,
        encoding: "base64",
      },
    ];
    expect(parseMap("kirche", tiledMap({ layers })).ground).toHaveLength(4);
  });
});

describe("special animations of objects (MAP-24, GAME-46)", () => {
  const decoration = (id: number, properties: unknown[], type = "decoration", gid = 30) => ({
    id,
    name: "",
    type,
    gid,
    x: 160,
    y: 160,
    width: 128,
    height: 96,
    rotation: 0,
    properties,
  });
  const special = (value: unknown) => [{ name: "specialAnimation", type: "string", value }];
  const withObjects = (objects: unknown[]) => tiledMap({ objects });

  it("[GAME-46] a ring and a cloud object stay among the depth-sorted objects, with their guides, and are marked", () => {
    const map = parseMap(
      "kirche",
      withObjects([
        decoration(20, special("ring")),
        decoration(21, special("cloud")),
        decoration(22, []),
      ]),
    );
    expect(map.objects.map((draw) => draw.special)).toEqual(["ring", "cloud", undefined]);
    // The collision of the house's tile applies to all three.
    expect(map.obstacles.solids).toHaveLength(3);
  });

  it("[MAP-24] the property of another type or with an unknown value is ignored", () => {
    const map = parseMap(
      "kirche",
      withObjects([
        decoration(20, special("spin")),
        decoration(21, special("ring"), "clickable"),
        decoration(22, special(true)),
      ]),
    );
    expect(map.objects.map((draw) => draw.special)).toEqual([undefined, undefined, undefined]);
  });
});

describe("walls that mark a hit (MAP-28, GAME-49)", () => {
  const wall = (id: number, properties: unknown[]) => ({
    id,
    name: "",
    type: "collision",
    x: 0,
    y: 0,
    width: 32,
    height: 32,
    properties,
  });
  const visible = (value: unknown) => [{ name: "visible", type: "bool", value }];

  it("[MAP-28] only collision objects with visible: true are marked; all of them still block", () => {
    const map = parseMap(
      "kirche",
      tiledMap({
        objects: [
          wall(1, visible(true)),
          wall(2, []),
          wall(3, visible(false)),
          wall(4, visible("yes")),
        ],
      }),
    );
    expect(map.obstacles.solids).toHaveLength(4);
    expect(map.wallMarks).toHaveLength(1);
    expect(map.wallMarks[0]).toBe(map.obstacles.solids[0]);
  });

  it("[MAP-28] a collision guide of a tile with visible: true marks the placed tile's wall", () => {
    const json = tiledMap();
    const house = json.tilesets.find((set) => set.name === "gebaeude") as {
      tiles: { objectgroup: { objects: { properties?: unknown[] }[] } }[];
    };
    const guide = house.tiles[0]?.objectgroup.objects[0];
    if (guide === undefined) throw new Error("no guide");
    guide.properties = visible(true);
    const map = parseMap("kirche", json);
    // The decoration at (160, 160) is the house, with its one collision polygon.
    expect(map.wallMarks).toHaveLength(1);
    expect(map.obstacles.solids).toContain(map.wallMarks[0]);
  });

  it("[MAP-36] a border with visible: true is marked; one without it, or with another value, is not; all of them still bound", () => {
    const border = (id: number, properties: unknown[]) => ({
      id,
      name: "",
      type: "border",
      x: 0,
      y: 0,
      polygon: [
        { x: 0, y: 0 },
        { x: 80, y: 0 },
        { x: 80, y: 80 },
        { x: 0, y: 80 },
      ],
      properties,
    });
    const map = parseMap(
      "kirche",
      tiledMap({
        objects: [
          border(21, visible(true)),
          border(22, []),
          border(23, visible(false)),
          border(24, visible("yes")),
        ],
      }),
    );
    expect(map.obstacles.borders).toHaveLength(4);
    expect(map.wallMarks).toHaveLength(1);
    expect(map.obstacles.borders).toContain(map.wallMarks[0]);
    expect(map.obstacles.solids).toHaveLength(0);
  });

  it("[MAP-28] without the property nothing is marked", () => {
    expect(parseMap("kirche", tiledMap()).wallMarks).toHaveLength(0);
  });
});

describe("collectibles (MAP-25, GAME-47)", () => {
  const item = (id: number, name: string, properties: unknown[]) => ({
    id,
    name,
    type: "collectible",
    gid: 30,
    x: 160,
    y: 160,
    width: 128,
    height: 96,
    rotation: 0,
    properties,
  });
  const prop = (name: string, value: string) => ({ name, type: "string", value });

  it("[GAME-47] a collectible is no clickable object: it has a set, no indicator or effects, and its picture is drawn", () => {
    const map = parseMap(
      "kirche",
      tiledMap({ objects: [item(20, "ring-1", [prop("set", "ringe")])] }),
    );
    expect(map.clickables.find((area) => area.name === "ring-1")).toBeUndefined();
    expect(map.collectibles).toHaveLength(1);
    expect(map.collectibles[0]).toMatchObject({
      name: "ring-1",
      objectId: 20,
      collectible: { set: "ringe" },
    });
    expect(map.collectibles[0]?.approach).toBeDefined();
    expect(map.objects.map((draw) => draw.objectId)).toContain(20);
  });

  it("[MAP-25] the item takes a label and an approach point, and no action", () => {
    const map = parseMap(
      "kirche",
      tiledMap({
        objects: [
          item(20, "ring-1", [
            prop("set", "ringe"),
            prop("label", "Ring"),
            prop("action", "dialog"),
            prop("contentId", "ring-gefunden"),
          ]),
        ],
      }),
    );
    expect(map.collectibles[0]).toMatchObject({ label: "Ring" });
    expect(map.collectibles[0]?.preset).toBeUndefined();
  });

  it("[GAME-47][GAME-48] an item reads the sound of its pickup and its volume (default 1)", () => {
    const objects = [
      item(20, "ring-1", [
        prop("set", "ringe"),
        prop("sound", "fund.mp3"),
        { name: "volume", type: "float", value: 0.7 },
      ]),
      item(21, "ring-2", [prop("set", "ringe"), prop("sound", "fund.mp3")]),
      item(22, "ring-3", [prop("set", "ringe")]),
    ];
    const map = parseMap("kirche", tiledMap({ objects }));
    expect(map.collectibles.map((area) => area.collectible)).toEqual([
      { set: "ringe", sound: { file: "fund.mp3", volume: 0.7 } },
      { set: "ringe", sound: { file: "fund.mp3", volume: 1 } },
      { set: "ringe" },
    ]);
  });

  it("[GAME-47] an item without a set belongs to nothing and is left out", () => {
    const map = parseMap("kirche", tiledMap({ objects: [item(20, "ring-1", [])] }));
    expect(map.collectibles).toEqual([]);
  });
});

describe("the layer figures walk on (MAP-37)", () => {
  const tileLayer = (name: string, role?: string): unknown => ({
    type: "tilelayer",
    name,
    ...(role === undefined ? {} : { properties: [{ name: "role", type: "string", value: role }] }),
  });

  it("[MAP-37] the order of the tile layer with role ground counts leaf layers across groups, in file order", () => {
    const layers = [
      { type: "group", name: "Terrain", layers: [tileLayer("a"), tileLayer("b", "ground")] },
      tileLayer("c"),
    ] as unknown as Parameters<typeof walkLayerOrder>[0];
    expect(walkLayerOrder(layers)).toBe(1);
  });

  it("[MAP-37] the last layer with role ground counts; other roles and no role count for nothing", () => {
    const two = [tileLayer("a", "ground"), tileLayer("b", "details"), tileLayer("c", "ground")];
    expect(walkLayerOrder(two as Parameters<typeof walkLayerOrder>[0])).toBe(2);
    const none = [tileLayer("a", "details"), tileLayer("b")];
    expect(walkLayerOrder(none as Parameters<typeof walkLayerOrder>[0])).toBeUndefined();
  });
});

describe("terrain levels in the order of the layers (MAP-37)", () => {
  const layer = (
    id: number,
    name: string,
    data: number[],
    role?: string,
    extra: unknown[] = [],
  ) => ({
    type: "tilelayer",
    id,
    name,
    visible: true,
    width: 3,
    height: 3,
    data,
    encoding: "csv",
    properties: [
      ...(role === undefined ? [] : [{ name: "role", type: "string", value: role }]),
      ...extra,
    ],
  });
  const objectLayer = (id: number, name: string, objects: unknown[] = []) => ({
    type: "objectgroup",
    id,
    name,
    visible: true,
    objects,
  });
  const house = {
    id: 12,
    name: "",
    type: "decoration",
    gid: 30,
    x: 160,
    y: 160,
    width: 128,
    height: 96,
    rotation: 0,
    properties: [],
  };

  const faceMap = () =>
    parseMap(
      "kirche",
      tiledMap({
        layers: [
          layer(1, "vorher", [30, 0, 0, 0, 0, 0, 0, 0, 0]),
          layer(2, "boden", [1, 1, 1, 1, 1, 1, 1, 1, 1], "ground"),
          layer(3, "fels", [0, 30, 1, 0, 0, 0, 0, 0, 0], "face"),
          objectLayer(9, "Objekte", [house]),
        ],
      }),
    );

  it("[MAP-37] only the tall tiles of a face layer join the next pass; a flat tile and a tall tile of another layer stay in their layers", () => {
    const map = faceMap();
    expect(map.faceCells).toEqual([{ layerId: 3, column: 1, row: 0 }]);
    expect(map.faces).toHaveLength(1);
    expect(map.objects.filter((draw) => draw.objectId === undefined)).toHaveLength(1);
    // The tall tile before the walking layer and the flat tile of the face layer are ground tiles.
    expect(map.ground).toHaveLength(1 + 9 + 1);
  });

  it("[MAP-37] a face before the figures' object layer is in the figures' pass: the cell's bottom corner is its foot until its guide is measured", () => {
    const map = faceMap();
    const [face] = map.faces;
    expect(map.figureLayer).toBe(3);
    expect(face?.figures).toBe(true);
    // The top corner of cell (1, 0) is at y = 16, its bottom corner a tile height lower.
    expect(face?.draw.depth).toBe(map.figureBase + 16 + 32);
    expect(face?.passBase).toBe(map.figureBase);
  });

  it("[MAP-37] the guide of a face is the lower outline of its paint: its lowest point is the face's depth and, in the figures' pass, its occlusion line", () => {
    const map = faceMap();
    applyFaceGuides(map, () => [
      { x: 0, y: 80 },
      { x: 64, y: 90 },
    ]);
    // The picture's top is at y = 16 + 32 - 96 = -48.
    expect(map.faces[0]?.draw.depth).toBe(map.figureBase + 42);
    const guides = map.occluders.filter((occluder) => occluder.face === true);
    expect(guides).toHaveLength(1);
    expect(guides[0]?.depth).toBe(42);
    expect(guides[0]?.line.map((point) => point.y)).toEqual([32, 42]);
    // Again: the guide is replaced, not added.
    applyFaceGuides(map, () => [{ x: 0, y: 96 }]);
    expect(map.occluders.filter((occluder) => occluder.face === true)).toHaveLength(1);
    expect(map.faces[0]?.draw.depth).toBe(map.figureBase + 48);
  });

  it("[MAP-37] a face before a later object layer joins that pass: over the figures, and no part of their order", () => {
    const map = parseMap(
      "kirche",
      tiledMap({
        layers: [
          layer(1, "boden", [1, 1, 1, 1, 1, 1, 1, 1, 1], "ground"),
          objectLayer(7, "Figuren", [house]),
          layer(2, "hoehe", [0, 30, 0, 0, 0, 0, 0, 0, 0], "face"),
          objectLayer(8, "Oben", [house]),
        ],
      }),
    );
    const [face] = map.faces;
    expect(map.figureLayer).toBe(1);
    expect(face?.figures).toBe(false);
    expect(face?.passBase).toBeGreaterThan(map.figureBase + 100_000 * 0);
    applyFaceGuides(map, () => [{ x: 0, y: 90 }]);
    expect(map.occluders.filter((occluder) => occluder.face === true)).toHaveLength(0);
    // Over every figure and object of the figures' pass.
    expect(face?.draw.depth).toBeGreaterThan(map.figureBase + 1000);
  });

  it("[MAP-37] the layers are drawn in the file's order: before the figures' pass under the foot clouds, after it over it, each over the one before", () => {
    const map = parseMap(
      "kirche",
      tiledMap({
        layers: [
          layer(1, "tief", [1, 1, 1, 1, 1, 1, 1, 1, 1]),
          layer(2, "boden", [1, 1, 1, 1, 1, 1, 1, 1, 1], "ground"),
          objectLayer(9, "Objekte", [house]),
          layer(3, "ueber", [1, 0, 0, 0, 0, 0, 0, 0, 0]),
        ],
      }),
    );
    // The layers 1 and 2, then the objects layer (the figures' pass, place 2), then the layer 3 (place 3).
    const low = map.layerDepths.get(1) ?? 0;
    const walk = map.layerDepths.get(2) ?? 0;
    const over = map.layerDepths.get(3) ?? 0;
    expect(low).toBeLessThan(walk);
    expect(walk).toBeLessThan(-500_000);
    expect(over).toBeGreaterThan(map.figureBase);
    expect(map.figureLayer).toBe(2);
  });

  it("[MAP-37] the objects of the figures' pass are sorted by their y plus the pass's depth", () => {
    const ground = layer(1, "boden", [1, 1, 1, 1, 1, 1, 1, 1, 1]);
    const flat = parseMap(
      "kirche",
      tiledMap({ layers: [ground, objectLayer(9, "Objekte", [house])] }),
    );
    const levels = parseMap(
      "kirche",
      tiledMap({
        layers: [
          layer(1, "boden", [1, 1, 1, 1, 1, 1, 1, 1, 1], "ground"),
          objectLayer(9, "Objekte", [house]),
        ],
      }),
    );
    const depthOf = (map: ReturnType<typeof parseMap>) =>
      map.objects.find((draw) => draw.objectId === 12)?.depth ?? 0;
    expect(depthOf(levels) - depthOf(flat)).toBe(levels.figureBase);
    expect(levels.figureBase).toBeGreaterThan(0);
  });

  it("[MAP-37] an object layer with only points and a hidden one before the props are no pass: the props keep the figures' pass", () => {
    const spawn = {
      id: 10,
      name: "start",
      type: "spawn",
      x: 96,
      y: 64,
      point: true,
      properties: [],
    };
    const reference = parseMap(
      "kirche",
      tiledMap({
        layers: [
          layer(1, "boden", [1, 1, 1, 1, 1, 1, 1, 1, 1], "ground"),
          objectLayer(9, "Objekte", [house]),
        ],
      }),
    );
    const withNoise = parseMap(
      "kirche",
      tiledMap({
        layers: [
          layer(1, "boden", [1, 1, 1, 1, 1, 1, 1, 1, 1], "ground"),
          objectLayer(8, "Punkte", [spawn]),
          { ...objectLayer(7, "Versteckt", [house]), visible: false },
          objectLayer(9, "Objekte", [house]),
        ],
      }),
    );
    expect(withNoise.figureLayer).toBe(3);
    const depthOf = (map: ReturnType<typeof parseMap>) =>
      map.objects.find((draw) => draw.objectId === 12)?.depth;
    expect(depthOf(withNoise)).toBe(depthOf(reference));
    expect(withNoise.figureBase).toBe(reference.figureBase);
  });

  it("[MAP-37] a face before a points-only layer joins the next pass with tile objects, not the points", () => {
    const map = parseMap(
      "kirche",
      tiledMap({
        layers: [
          layer(1, "boden", [1, 1, 1, 1, 1, 1, 1, 1, 1], "ground"),
          layer(2, "fels", [0, 30, 0, 0, 0, 0, 0, 0, 0], "face"),
          objectLayer(8, "Punkte", [
            { id: 10, name: "start", type: "spawn", x: 96, y: 64, point: true, properties: [] },
          ]),
          objectLayer(9, "Objekte", [house]),
        ],
      }),
    );
    expect(map.figureLayer).toBe(3);
    expect(map.faces[0]?.figures).toBe(true);
  });

  it("[MAP-37] a map without a role ground layer keeps the standard stack: nothing is a face, figures sort by their y", () => {
    const map = parseMap(
      "kirche",
      tiledMap({ layers: [layer(1, "boden", [30, 0, 0, 0, 0, 0, 0, 0, 0], undefined)] }),
    );
    expect(map.faceCells).toEqual([]);
    expect(map.faces).toEqual([]);
    expect(map.figureBase).toBe(0);
    expect(map.figureLayer).toBeUndefined();
    expect(map.layerDepths.size).toBe(0);
  });

  it("[MAP-37] the mist at the top of rear cliffs lies over the pass its layer joins and under the layers after it", () => {
    const map = parseMap(
      "kirche",
      tiledMap({
        layers: [
          layer(1, "boden", [1, 1, 1, 1, 1, 1, 1, 1, 1], "ground"),
          layer(2, "fels", [0, 30, 0, 0, 0, 0, 0, 0, 0], "face", [
            { name: "cloudbank", type: "string", value: "top" },
          ]),
          objectLayer(9, "Objekte", [house]),
        ],
      }),
    );
    // The face joins the figures' pass (the objects layer, place 2); the next layer would be at place 3.
    const pass = map.faces[0]?.passBase ?? 0;
    expect(map.topBankDepth).toBeGreaterThan(pass + 100);
    expect(map.topBankDepth).toBeLessThan(pass + 4192);
  });
});
