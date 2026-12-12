// Builds the test world (sw-architecture.md 14.4, step 5d.1): three isometric maps with generated placeholder
// art, group layers, a sheet tileset and an image-collection tileset with collision and trigger guides,
// every object type, a portal tile with its trigger area, and two figures in the PixelLab layout with generated
// frames. It passes every rule of the validator with no finding. The tests use it as their valid package,
// and the script `scripts/build-test-world.ts` writes it for development. The art is generated, not drawn:
// it is for checks, not for the game.
import { buildArchive, encodePng, encodePngPixels } from "../packages/build.ts";

export const TEST_WORLD_NAME = "Testwelt";

/** The tile size of the test world: isometric tiles are twice as wide as high (2:1). */
export const TILE_WIDTH = 64;
export const TILE_HEIGHT = 32;

/** Four placeholder tile colours, one per tile of a tileset. */
const TILE_COLOURS: [number, number, number][] = [
  [0x9c, 0xb8, 0x6e],
  [0x7a, 0x9e, 0x55],
  [0xc9, 0xb0, 0x7a],
  [0x6f, 0x6f, 0x78],
];

/**
 * A sheet image of `columns` × `rows` tiles. Each tile is a diamond of the isometric grid, transparent outside it;
 * the tiles alternate in colour, so they are told apart.
 */
function tilesetPng(columns: number, rows: number, transparent: boolean): Buffer {
  return encodePngPixels(columns * TILE_WIDTH, rows * TILE_HEIGHT, (x, y) => {
    const column = (x / TILE_WIDTH) | 0;
    const row = (y / TILE_HEIGHT) | 0;
    const index = column + row * columns;
    const [r, g, b] = TILE_COLOURS[index % TILE_COLOURS.length] ?? [0, 0, 0];
    const lx = (x % TILE_WIDTH) - TILE_WIDTH / 2;
    const ly = (y % TILE_HEIGHT) - TILE_HEIGHT / 2;
    const inside = Math.abs(lx) / (TILE_WIDTH / 2) + Math.abs(ly) / (TILE_HEIGHT / 2) <= 1;
    const hidden = transparent && index % TILE_COLOURS.length === 1;
    return [r, g, b, inside && !hidden ? 255 : 0];
  });
}

/** Tile data of a Tiled layer as CSV: the ids of `width` × `height` tiles, row by row. */
function csv(width: number, height: number, tile: (x: number, y: number) => number): number[] {
  const data: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.push(tile(x, y));
  }
  return data;
}

/** Tile data as Base64 of little-endian 32-bit ids (Tiled's uncompressed Base64 format). */
function base64(width: number, height: number, tile: (x: number, y: number) => number): string {
  const bytes = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) bytes.writeUInt32LE(tile(x, y), (y * width + x) * 4);
  }
  return bytes.toString("base64");
}

/** The gid of the portal tile: an arrow of 64 × 32 whose trigger area is its diamond (14.2, changed 2026-11-16). */
const PORTAL = 80;

/**
 * The image-collection tileset `portale`: the portal tile. A portal is clicked like a clickable object, so the tile
 * has no guide (story 6.2c.2, 14.2).
 */
function portals() {
  return {
    firstgid: PORTAL,
    name: "portale",
    objectalignment: "bottom",
    columns: 0,
    tilecount: 1,
    tilewidth: TILE_WIDTH,
    tileheight: TILE_HEIGHT,
    tiles: [
      {
        id: 0,
        image: "../tilesets/portal.png",
        imagewidth: TILE_WIDTH,
        imageheight: TILE_HEIGHT,
      },
    ],
  };
}

/**
 * The cliff of the garden (MAP-32): a sheet tileset `fels` of two tall tiles of 64 × 96 px (three world tiles high), the
 * first gid `CLIFF`. Three cells of the layer `fels` hold it, in the row `CLIFF_ROW`; the row after it is a gap, and the
 * walkable ground lies in front of it.
 */
export const CLIFF = 100;
export const CLIFF_HEIGHT = 3 * TILE_HEIGHT;
export const CLIFF_ROW = 5;
export const CLIFF_COLUMNS = { from: 4, to: 6 };
const isCliff = (x: number, y: number) =>
  y === CLIFF_ROW && x >= CLIFF_COLUMNS.from && x <= CLIFF_COLUMNS.to;
/** The rear cliff of the garden (GAME-54): two tall tiles of the same tileset in the row `REAR_CLIFF_ROW`, whose top gets a bank. */
export const REAR_CLIFF_ROW = 1;
export const REAR_CLIFF_COLUMNS = { from: 10, to: 11 };
const isRearCliff = (x: number, y: number) =>
  y === REAR_CLIFF_ROW && x >= REAR_CLIFF_COLUMNS.from && x <= REAR_CLIFF_COLUMNS.to;

/** The edge of a map as walls: the collision tile on the edge, nothing inside. */
const border = (width: number, height: number) => (x: number, y: number) =>
  x === 0 || y === 0 || x === width - 1 || y === height - 1 ? 1 : 0;

interface TiledProperty {
  name: string;
  type?: string;
  value: string | number | boolean;
}

function property(name: string, value: string | number | boolean): TiledProperty {
  const type =
    typeof value === "boolean"
      ? "bool"
      : typeof value === "number"
        ? Number.isInteger(value)
          ? "int"
          : "float"
        : "string";
  return { name, type, value };
}

/**
 * Tiled stores the positions of an isometric map's objects in tile space, scaled by the tile size (x is the column
 * times the tile width). The helpers below describe positions on screen, as the game draws them, and convert them.
 */
function tiledVector(dx: number, dy: number): { x: number; y: number } {
  // The inverse of the game's projection: the tile of a screen vector, scaled by half the tile width.
  const tileX = (dx / (TILE_WIDTH / 2) + dy / (TILE_HEIGHT / 2)) / 2;
  const tileY = (dy / (TILE_HEIGHT / 2) - dx / (TILE_WIDTH / 2)) / 2;
  return { x: tileX * (TILE_WIDTH / 2), y: tileY * (TILE_WIDTH / 2) };
}

/** A Tiled object; `kind` is the object's type. Extra fields carry the shape (polygon, point, gid). */
function object(
  id: number,
  name: string,
  kind: string,
  box: { x: number; y: number; width?: number; height?: number },
  properties: TiledProperty[] = [],
  extra: Record<string, unknown> = {},
) {
  return {
    id,
    name,
    type: kind,
    // Tiled's object frame lies half a tile width to the right of the game's projection (GAME-20): a tile object's
    // anchor has that offset built in, the position of every other object is moved back by it.
    ...tiledVector("gid" in extra ? box.x : box.x - TILE_WIDTH / 2, box.y),
    width: box.width ?? 0,
    height: box.height ?? 0,
    rotation: 0,
    visible: true,
    properties,
    ...extra,
  };
}

/** A point object; a point without a type (an approach point) has `kind` = "". */
function point(
  id: number,
  name: string,
  kind: string,
  x: number,
  y: number,
  properties: TiledProperty[] = [],
) {
  return object(id, name, kind, { x, y }, properties, { point: true });
}

/** A tile object: the tile's global id, drawn from the tileset that holds it. */
function tileObject(
  id: number,
  name: string,
  kind: string,
  box: { x: number; y: number; width: number; height: number },
  gid: number,
  properties: TiledProperty[] = [],
) {
  return object(id, name, kind, box, properties, { gid });
}

/** A polyline from screen points; the object stands at the first point, the others are relative to it. */
const polyline = (points: [number, number][]) => ({
  polyline: points.map(([x, y]) =>
    tiledVector(x - (points[0]?.[0] ?? 0), y - (points[0]?.[1] ?? 0)),
  ),
});

/** A polygon, with its points relative to the object's position (Tiled's convention). */
const polygon = (points: [number, number][]) => ({
  polygon: points.map(([x, y]) => tiledVector(x, y)),
});

function tiledLayer(
  id: number,
  name: string,
  width: number,
  height: number,
  data: number[] | string,
  encoding?: "csv" | "base64",
  visible = true,
  properties: TiledProperty[] = [],
) {
  return {
    id,
    type: "tilelayer",
    name,
    width,
    height,
    x: 0,
    y: 0,
    opacity: 1,
    visible,
    data,
    ...(encoding === undefined ? {} : { encoding }),
    ...(properties.length === 0 ? {} : { properties }),
  };
}

function objectLayer(id: number, name: string, objects: unknown[], visible = true) {
  return {
    id,
    type: "objectgroup",
    name,
    objects,
    x: 0,
    y: 0,
    opacity: 1,
    visible,
    draworder: "topdown",
  };
}

function groupLayer(id: number, name: string, layers: unknown[]) {
  return { id, type: "group", name, layers, x: 0, y: 0, opacity: 1, visible: true };
}

/** An embedded sheet tileset of one image in `tilesets/`; `tileHeight` is more than the world's for tall tiles (MAP-32). */
function sheet(
  firstgid: number,
  name: string,
  columns: number,
  rows: number,
  tiles?: unknown[],
  tileHeight = TILE_HEIGHT,
) {
  return {
    firstgid,
    name,
    objectalignment: "bottom",
    image: `../tilesets/${name}.png`,
    imagewidth: columns * TILE_WIDTH,
    imageheight: rows * tileHeight,
    margin: 0,
    spacing: 0,
    tilewidth: TILE_WIDTH,
    tileheight: tileHeight,
    tilecount: columns * rows,
    columns,
    ...(tiles === undefined ? {} : { tiles }),
  };
}

/** How long a frame of the animated ground of the garden shows in the test world, in milliseconds (MAP-23). */
export const GROUND_FRAME_MS = 300;

/** How long a frame of the fountain shows in the test world, in milliseconds. */
export const FOUNTAIN_FRAME_MS = 150;

/**
 * The image-collection tileset `gebaeude`: one PNG per tile, with gaps in the tile ids. Tile 0 is a house
 * with a collision polygon, tile 3 a sign with a collision rectangle only. Tile 6 is a fountain
 * that plays the pictures of the tiles 6, 7 and 8 (GAME-35).
 */
function collection(firstgid: number) {
  const fountain = (id: number, animation = false) => ({
    id,
    image: `../tilesets/gebaeude-brunnen-${String(id - 5)}.png`,
    imagewidth: 32,
    imageheight: 32,
    ...(animation
      ? {
          animation: [6, 7, 8].map((tileid) => ({ tileid, duration: FOUNTAIN_FRAME_MS })),
        }
      : {}),
  });
  return {
    firstgid,
    name: "gebaeude",
    objectalignment: "bottom",
    columns: 0,
    tilecount: 5,
    tilewidth: TILE_WIDTH,
    tileheight: TILE_HEIGHT,
    tiles: [
      {
        id: 0,
        image: "../tilesets/gebaeude-haus.png",
        imagewidth: 128,
        imageheight: 96,
        properties: [property("category", "building")],
        objectgroup: {
          type: "objectgroup",
          name: "",
          draworder: "topdown",
          objects: [
            {
              id: 1,
              name: "collision",
              x: 0,
              y: 0,
              // The walls of the house show a marker when the player runs into them (MAP-28).
              properties: [property("visible", true)],
              polygon: [
                { x: 8, y: 80 },
                { x: 64, y: 96 },
                { x: 120, y: 80 },
                { x: 120, y: 56 },
                { x: 64, y: 40 },
                { x: 8, y: 56 },
              ],
            },
          ],
        },
      },
      {
        id: 3,
        image: "../tilesets/gebaeude-schild.png",
        imagewidth: 32,
        imageheight: 48,
        objectgroup: {
          type: "objectgroup",
          name: "",
          draworder: "index",
          objects: [{ id: 1, name: "collision", x: 4, y: 40, width: 24, height: 8 }],
        },
      },
      fountain(6, true),
      fountain(7),
      fountain(8),
    ],
  };
}

/** A Tiled map of `width` × `height` tiles around its tilesets and layers, isometric. */
function tiledMap(
  width: number,
  height: number,
  tilesets: unknown[],
  layers: unknown[],
  properties: TiledProperty[] = [],
) {
  return {
    type: "map",
    version: "1.10",
    tiledversion: "1.10.2",
    orientation: "isometric",
    renderorder: "right-down",
    infinite: false,
    width,
    height,
    tilewidth: TILE_WIDTH,
    tileheight: TILE_HEIGHT,
    nextlayerid: 100,
    nextobjectid: 100,
    properties,
    tilesets,
    layers,
  };
}

const json = (value: unknown): Buffer => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);

/**
 * The corners, in map pixels (what `polygon` takes), of a border along the edge of a map of this many tiles: the
 * diamond the ground tiles are drawn in, as the map's bounds have it. Inside it the guests walk, outside it the mist
 * lies (GAME-55).
 */
const mapEdge = (columns: number, rows: number): [number, number][] => [
  [32, 0],
  [(columns - 1) * 32 + TILE_WIDTH, (columns - 1) * 16 + 16],
  [(columns - rows) * 32 + 32, (columns + rows - 2) * 16 + TILE_HEIGHT],
  [-(rows - 1) * 32, (rows - 1) * 16 + 16],
];

/** The maps of the test world, by their ids. */
function maps(): Record<string, unknown> {
  // Kirche: the start map. Every object type is placed here or in the other maps.
  const kirche = tiledMap(
    12,
    10,
    [
      sheet(1, "boden", 4, 4),
      sheet(17, "dekor", 4, 2),
      sheet(25, "objekte", 3, 1),
      collection(30),
      portals(),
    ],
    [
      groupLayer(1, "Terrain", [
        tiledLayer(
          2,
          "boden",
          12,
          10,
          base64(12, 10, (x, y) => 1 + ((x + y) % 4)),
          "base64",
        ),
        tiledLayer(
          3,
          "dekor",
          12,
          10,
          csv(12, 10, (x, y) => (x === 5 && y === 5 ? 17 : 0)),
        ),
      ]),
      groupLayer(4, "Entities", [
        objectLayer(5, "Gebaeude", [
          tileObject(6, "", "decoration", { x: 320, y: 96, width: 128, height: 96 }, 30),
          tileObject(7, "", "decoration", { x: 480, y: 160, width: 32, height: 48 }, 33),
        ]),
      ]),
      groupLayer(8, "Gameplay", [
        objectLayer(
          9,
          "Gameplay",
          [
            point(1, "start", "spawn", 160, 200),
            // The edge of the world: the border along the map, inside which the guests walk and which they cannot
            // leave. This one is marked: a red line and a stripe outside it when the player is near (MAP-36).
            object(
              90,
              "",
              "border",
              { x: 0, y: 0 },
              [property("visible", true)],
              polygon(mapEdge(12, 10)),
            ),
            // A low wall to the right of the start that shows a red line and a stripe when the player is near (MAP-28).
            object(40, "", "collision", { x: 260, y: 184, width: 32, height: 32 }, [
              property("visible", true),
            ]),
            // The sexton stands in a quiet corner and waves now and then; a tap on him opens the programme (GAME-36).
            object(
              20,
              "kuester",
              "npc",
              { x: 256, y: 176 },
              [
                property("figure", "herold"),
                property("label", "Küster"),
                property("action", "page"),
                property("page", "programme"),
              ],
              { point: true },
            ),
            // A dog stands near the start, without an action: its shadow is the quadruped's (MAP-34).
            object(23, "hund", "npc", { x: 200, y: 200 }, [property("figure", "hund")], {
              point: true,
            }),
            point(2, "eingang", "spawn", 160, 40),
            tileObject(3, "zum-garten", "portal", { x: 0, y: 192, width: 64, height: 32 }, PORTAL, [
              property("targetMap", "garten"),
              property("targetSpawn", "start"),
            ]),
            tileObject(4, "altar", "clickable", { x: 96, y: 96, width: 64, height: 32 }, 25, [
              property("label", "Programm"),
              property("action", "page"),
              property("page", "programme"),
            ]),
            object(
              5,
              "schild",
              "clickable",
              { x: 128, y: 128, width: 16, height: 16 },
              [
                property("action", "content"),
                property("contentId", "anreise"),
                property("approach", "anfahrt"),
              ],
              polygon([
                [0, 0],
                [16, 0],
                [16, 16],
                [0, 16],
              ]),
            ),
            point(6, "anfahrt", "", 128, 152),
            object(7, "pastor", "clickable", { x: 64, y: 112, width: 16, height: 16 }, [
              property("label", "Pfarrer"),
              property("action", "dialog"),
              property("contentId", "pfarrer-keller"),
            ]),
            object(8, "osterei", "clickable", { x: 32, y: 32, width: 16, height: 16 }, [
              property("hidden", true),
            ]),
            object(10, "", "collision", { x: 64, y: 64, width: 32, height: 16 }),
            object(
              13,
              "",
              "border",
              { x: 200, y: 40 },
              [],
              polygon([
                [0, 0],
                [120, 0],
                [120, 60],
                [0, 60],
              ]),
            ),
            object(11, "sakristei", "protected", { x: 256, y: 32, width: 32, height: 32 }),
          ],
          true,
        ),
      ]),
    ],
    [
      property("name", "Kirche"),
      // The same music as the garden: it plays on through the portal (GAME-48).
      property("music", "musik.mp3"),
    ],
  );

  // Garten: portals to the church and the hall, a wander area with a polygon, a minigame.
  const garten = tiledMap(
    14,
    10,
    [
      // The first ground tile of the garden is animated: it plays the tiles 0, 1 and 2 (MAP-23).
      sheet(1, "boden", 4, 4, [
        {
          id: 0,
          animation: [0, 1, 2].map((tileid) => ({ tileid, duration: GROUND_FRAME_MS })),
        },
      ]),
      sheet(17, "dekor", 4, 2),
      collection(30),
      portals(),
      sheet(CLIFF, "fels", 2, 1, undefined, CLIFF_HEIGHT),
    ],
    [
      // A gorge (MAP-37): an object in an object layer before the walking layer, which the ground in front covers.
      objectLayer(30, "Schlucht", [
        tileObject(50, "", "decoration", { x: 96, y: 224, width: 64, height: 32 }, 17),
      ]),
      // The layer figures walk on: the layers are drawn in the order of the file (MAP-37).
      tiledLayer(
        1,
        "boden",
        14,
        10,
        csv(14, 10, (x, y) => 1 + ((x * 2 + y) % 4)),
        undefined,
        true,
        [property("role", "ground")],
      ),
      // The cliff of tall tiles stands on the ground: its faces are sorted with the objects (MAP-37, MAP-32); its
      // footprint blocks.
      tiledLayer(
        20,
        "fels",
        14,
        10,
        csv(14, 10, (x, y) => (isCliff(x, y) ? CLIFF + (x % 2) : 0)),
        undefined,
        true,
        // Clouds lie along the foot of the front cliff (MAP-35, GAME-54). Not a face (role): a front cliff does not stand on
        // a level, and a foot bank on a face layer is refused (W2).
        [property("cloudbank", "foot")],
      ),
      // The rear cliff: clouds lie along its top.
      tiledLayer(
        21,
        "fels-hinten",
        14,
        10,
        csv(14, 10, (x, y) => (isRearCliff(x, y) ? CLIFF + (x % 2) : 0)),
        undefined,
        true,
        [property("role", "face"), property("cloudbank", "top")],
      ),
      tiledLayer(
        2,
        "collision",
        14,
        10,
        csv(14, 10, (x, y) => border(14, 10)(x, y) || (isCliff(x, y) || isRearCliff(x, y) ? 1 : 0)),
      ),
      objectLayer(3, "Gameplay", [
        point(1, "start", "spawn", 64, 64),
        // Behind the front cliff, where its face covers a figure, and in front of it (MAP-37).
        point(60, "hinter-fels", "spawn", 144, 144),
        point(61, "vor-fels", "spawn", 240, 240),
        object(90, "", "border", { x: 0, y: 0 }, [], polygon(mapEdge(14, 10))),
        // A fountain that is heard around the start, and a bell that rings once when the player comes near
        // (MAP-27, GAME-48).
        point(40, "brunnen", "sound", 64, 96, [
          property("file", "brunnen.mp3"),
          property("radius", 4),
          property("volume", 0.8),
        ]),
        point(41, "glocke", "sound", 256, 256, [
          property("file", "glocke.mp3"),
          property("radius", 2),
          property("loop", false),
        ]),
        // The gardener walks to and fro along a path (GAME-36).
        object(
          21,
          "gaertner-runde",
          "path",
          { x: 0, y: 230 },
          [],
          polyline([
            [0, 230],
            [120, 230],
          ]),
        ),
        object(
          22,
          "gaertner",
          "npc",
          { x: 0, y: 230 },
          [property("figure", "male-guest"), property("path", "gaertner-runde")],
          { point: true },
        ),
        tileObject(2, "zur-kirche", "portal", { x: 0, y: 32, width: 64, height: 32 }, PORTAL, [
          property("targetMap", "kirche"),
          property("targetSpawn", "eingang"),
        ]),
        tileObject(3, "zum-saal", "portal", { x: 304, y: 232, width: 64, height: 32 }, PORTAL, [
          property("targetMap", "saal"),
          property("targetSpawn", "start"),
        ]),
        object(
          4,
          "wiese",
          "wander",
          { x: 100, y: 100 },
          [],
          polygon([
            [0, 0],
            [200, 0],
            [200, 100],
            [0, 100],
          ]),
        ),
        object(5, "spiel", "clickable", { x: 160, y: 96, width: 16, height: 16 }, [
          property("action", "minigame"),
          property("minigameId", "quiz-01"),
        ]),
        object(6, "bank", "clickable", { x: 200, y: 48, width: 16, height: 16 }, [
          property("label", "Bank"),
        ]),
        tileObject(7, "", "decoration", { x: 96, y: 160, width: 64, height: 32 }, 17),
        // The fountain plays its animation (GAME-35). A cloud drifts across the map and a ring
        // bobs and glints (GAME-46); the property is read from the object (MAP-24).
        tileObject(8, "", "decoration", { x: 224, y: 160, width: 32, height: 32 }, 36),
        tileObject(30, "", "decoration", { x: 64, y: 112, width: 64, height: 32 }, 17, [
          property("specialAnimation", "cloud"),
        ]),
        tileObject(31, "", "decoration", { x: 256, y: 96, width: 64, height: 32 }, 17, [
          property("specialAnimation", "ring"),
        ]),
        // Two items of the set `ringe` (MAP-25, GAME-47): a plain one, and one that is a ring.
        tileObject(32, "ring-1", "collectible", { x: 120, y: 208, width: 64, height: 32 }, 17, [
          property("set", "ringe"),
          // The sound of the pickup (GAME-47, GAME-48).
          property("sound", "fund.mp3"),
          property("volume", 0.7),
        ]),
        tileObject(33, "ring-2", "collectible", { x: 176, y: 144, width: 64, height: 32 }, 17, [
          property("set", "ringe"),
          property("specialAnimation", "ring"),
        ]),
      ]),
      // A high ground after the figures' pass, which covers what is under it, and an object on it in an object layer
      // after it, drawn over it (MAP-37).
      tiledLayer(
        22,
        "hoehe",
        14,
        10,
        csv(14, 10, (x, y) => (x >= 11 && x <= 12 && y >= 5 && y <= 6 ? 1 + (x % 4) : 0)),
      ),
      objectLayer(31, "Hoehe-Objekte", [
        tileObject(51, "", "decoration", { x: 352, y: 192, width: 64, height: 32 }, 17),
      ]),
    ],
    [property("name", "Garten"), property("music", "musik.mp3"), property("musicVolume", 0.5)],
  );

  // Saal: the banquet hall (an indoor map: no clouds or flyers), a wander area and a dialogue sign.
  const saal = tiledMap(
    12,
    10,
    [sheet(1, "boden", 4, 4), sheet(17, "dekor", 4, 2), portals()],
    [
      tiledLayer(
        1,
        "boden",
        12,
        10,
        base64(12, 10, (x, y) => 1 + ((x + y) % 4)),
        "base64",
      ),
      tiledLayer(2, "collision", 12, 10, csv(12, 10, border(12, 10))),
      objectLayer(3, "Gameplay", [
        point(1, "start", "spawn", 160, 160),
        tileObject(2, "zum-garten", "portal", { x: 0, y: 192, width: 64, height: 32 }, PORTAL, [
          property("targetMap", "garten"),
          property("targetSpawn", "start"),
        ]),

        object(5, "tanzflaeche", "wander", { x: 64, y: 64, width: 96, height: 64 }),
        object(6, "sprecher", "clickable", { x: 240, y: 96, width: 16, height: 16 }, [
          property("action", "content"),
          property("contentId", "anreise"),
        ]),
      ]),
    ],
    [
      property("name", "Saal"),
      // An indoor map: no cloud shadows and no flyers (GAME-34).
      property("clouds", false),
      property("flyers", false),
    ],
  );

  return { kirche, garten, saal };
}

/** The frames of a figure: the standing pose of four directions and a walk of three frames each. */
const WALK_FRAMES = 3;
export const FIGURE_SIDE = 16;

/** A figure's frame: a head and a body in its colour, transparent around them. */
function figureFrame(colour: [number, number, number]): Buffer {
  return encodePngPixels(FIGURE_SIDE, FIGURE_SIDE, (x, y) => {
    const head = (x - 8) ** 2 + (y - 4) ** 2 <= 9;
    const body = x >= 4 && x < 12 && y >= 8 && y < 16;
    const [r, g, b] = colour;
    return [r, g, b, head || body ? 255 : 0];
  });
}

/** One figure's PixelLab metadata, its frames and the folder they sit in. */
/** The frames of the wave of the NPC figure of the test world. */
const WAVE_FRAMES = 3;

function figure(
  folder: string,
  colour: [number, number, number],
  /** The name of an extra animation, which an NPC waves with. */
  wave?: string,
): Record<string, Buffer> {
  const frame = () => figureFrame(colour);
  const directions = ["south", "west", "east", "north"] as const;
  const rotations = Object.fromEntries(directions.map((d) => [d, `Idle/rotations/${d}.png`]));
  const walking = Object.fromEntries(
    directions.map((d) => [
      d,
      Array.from(
        { length: WALK_FRAMES },
        (_, index) => `Idle/animations/walking/${d}/frame_${String(index).padStart(3, "0")}.png`,
      ),
    ]),
  );
  const frameNames = (animation: string, count: number) =>
    Object.fromEntries(
      directions.map((d) => [
        d,
        Array.from(
          { length: count },
          (_, index) =>
            `Idle/animations/${animation}/${d}/frame_${String(index).padStart(3, "0")}.png`,
        ),
      ]),
    );
  const metadata = {
    group_id: `${folder}-group`,
    states: [
      {
        character: {
          id: `${folder}-character`,
          name: "Idle",
          prompt: "A wedding guest, full body, standing pose.",
          size: { width: FIGURE_SIDE, height: FIGURE_SIDE },
          template_id: "mannequin",
          directions: 4,
          view: "high top-down",
        },
        folder: "Idle",
        frames: {
          rotations,
          animations: {
            walking,
            ...(wave === undefined ? {} : { [wave]: frameNames(wave, WAVE_FRAMES) }),
          },
        },
      },
    ],
    export_version: "1",
  };
  const files: Record<string, Buffer> = {
    [`avatar/${folder}/metadata.json`]: json(metadata),
  };
  for (const d of directions) {
    files[`avatar/${folder}/Idle/rotations/${d}.png`] = frame();
    for (let index = 0; index < WALK_FRAMES; index++) {
      files[
        `avatar/${folder}/Idle/animations/walking/${d}/frame_${String(index).padStart(3, "0")}.png`
      ] = frame();
    }
  }
  if (wave !== undefined) {
    for (const names of Object.values(frameNames(wave, WAVE_FRAMES))) {
      for (const name of names) files[`avatar/${folder}/${name}`] = frame();
    }
  }
  return files;
}

/** The side of one frame of the bird of the test world. */
export const BIRD_SIDE = 8;

/** The bird, an animated flyer: PixelLab metadata like a figure's, with the animation `flying`. */
function bird(): Record<string, Buffer> {
  const frame = () =>
    encodePngPixels(BIRD_SIDE, BIRD_SIDE, (x, y) => [
      40,
      40,
      50,
      Math.abs(x - 4) + y < 6 ? 255 : 0,
    ]);
  const directions = ["south", "west", "east", "north"] as const;
  const rotations = Object.fromEntries(directions.map((d) => [d, `Idle/rotations/${d}.png`]));
  const flying = Object.fromEntries(
    directions.map((d) => [
      d,
      [0, 1].map(
        (index) => `Idle/animations/flying/${d}/frame_${String(index).padStart(3, "0")}.png`,
      ),
    ]),
  );
  const files: Record<string, Buffer> = {
    "ambient/flyers/bird/metadata.json": json({
      group_id: "bird-group",
      states: [
        {
          character: {
            id: "bird-character",
            name: "Idle",
            prompt: "A small bird in flight.",
            size: { width: BIRD_SIDE, height: BIRD_SIDE },
            template_id: "bird",
            directions: 4,
            view: "high top-down",
          },
          folder: "Idle",
          frames: { rotations, animations: { flying } },
        },
      ],
      export_version: "1",
    }),
  };
  for (const d of directions) {
    files[`ambient/flyers/bird/Idle/rotations/${d}.png`] = frame();
    for (const index of [0, 1]) {
      files[
        `ambient/flyers/bird/Idle/animations/flying/${d}/frame_${String(index).padStart(3, "0")}.png`
      ] = frame();
    }
  }
  return files;
}

/** The size of the pictures of the still airplane of the test world: larger than 256 × 128 (6.4o), with room for the banner. */
export const AIRPLANE_SIZE = { width: 256, height: 160 };

/**
 * The airplane with a banner, a still flyer (6.4f.2): a picture to the west and, to the east, two frames in a folder
 * (6.4o, the propeller turns); `flyer.json` makes it fly along the grid; `sound.mp3` is its engine (6.4s).
 */
function airplane(): Record<string, Buffer> {
  const picture = (flip: boolean, propeller: boolean) =>
    encodePngPixels(AIRPLANE_SIZE.width, AIRPLANE_SIZE.height, (x, y) => {
      const at = flip ? AIRPLANE_SIZE.width - 1 - x : x;
      // The plane at the front, the banner behind it, and the propeller at the very nose.
      const plane = at >= 200 && at < 244 && y >= 70 && y < 90;
      const banner = at < 196 && y >= 60 && y < 100;
      const blade = at >= 244 && (propeller ? y >= 60 && y < 100 : y >= 76 && y < 84);
      return [
        plane || blade ? 180 : 250,
        plane || blade ? 60 : 240,
        plane || blade ? 60 : 200,
        plane || banner || blade ? 255 : 0,
      ];
    });
  return {
    "ambient/flyers/airplane/flyer.json": json({ path: "grid", radius: 12, volume: 0.8 }),
    // A silent MP3 (6.4s): the airplane has a sound, the bird does not.
    "ambient/flyers/airplane/sound.mp3": silentMp3(1),
    "ambient/flyers/airplane/east/0.png": picture(false, false),
    "ambient/flyers/airplane/east/1.png": picture(false, true),
    "ambient/flyers/airplane/west.png": picture(true, false),
  };
}

/** The files of the test world, by their paths in the archive. */
export function testWorldFiles(): Record<string, Buffer> {
  const files: Record<string, Buffer> = {
    "manifest.json": json({
      kind: "zappaloo-world",
      formatVersion: 4,
      name: TEST_WORLD_NAME,
      startMap: "kirche",
      tileWidth: TILE_WIDTH,
      tileHeight: TILE_HEIGHT,
    }),
    "tilesets/boden.png": tilesetPng(4, 4, false),
    "tilesets/fels.png": encodePng(2 * TILE_WIDTH, CLIFF_HEIGHT, [0x8a, 0x7a, 0x6a]),
    "tilesets/dekor.png": tilesetPng(4, 2, true),
    "tilesets/objekte.png": tilesetPng(3, 1, false),
    "tilesets/gebaeude-haus.png": encodePng(128, 96, [0xb0, 0x6a, 0x4a]),
    "tilesets/gebaeude-schild.png": encodePng(32, 48, [0xf2, 0xd3, 0x8a]),
    "tilesets/portal.png": encodePng(64, 32, [0xe0, 0x4a, 0x9c]),
    "tilesets/gebaeude-brunnen-1.png": encodePng(32, 32, [0x4a, 0x90, 0xd9]),
    "tilesets/gebaeude-brunnen-2.png": encodePng(32, 32, [0x7f, 0xb8, 0xee]),
    "tilesets/gebaeude-brunnen-3.png": encodePng(32, 32, [0xb4, 0xd8, 0xf7]),
    "avatar/figures.json": json({
      figures: [
        {
          id: "wedding-guest",
          label: "Gast",
          type: "female",
          tier: "tier1",
          metadata: "wedding-guest/metadata.json",
        },
        { id: "male-guest", type: "male", tier: "tier1", metadata: "male-guest/metadata.json" },
        // A child whose shadow lies two pixels lower than the default (MAP-34).
        {
          id: "kid",
          label: "Kind",
          type: "child",
          tier: "tier1",
          shadow: { offsetX: -3, offsetY: 2 },
          metadata: "kid/metadata.json",
        },
        {
          id: "crew",
          label: "Team",
          type: "other",
          tier: "tier2",
          metadata: "crew/metadata.json",
        },
        {
          id: "pastor",
          label: "Pfarrer",
          type: "male",
          tier: "tier3",
          metadata: "pastor/metadata.json",
        },
        // The figure only NPCs use, which waves (GAME-36).
        {
          id: "herold",
          label: "Herold",
          type: "other",
          tier: "npc",
          wave: "waving",
          metadata: "herold/metadata.json",
        },
        // The four-legged figure only NPCs use, with the longer shadow of a quadruped (MAP-34).
        {
          id: "hund",
          label: "Hund",
          type: "other",
          tier: "npc",
          body: "quadruped",
          metadata: "hund/metadata.json",
        },
      ],
    }),
    "door/door.json": json({
      frameWidth: 32,
      frameHeight: 32,
      frames: 4,
      fps: 4,
      gap: { x: 0.35, y: 0.2, width: 0.3, height: 0.6 },
    }),
    "door/door.png": encodePng(128, 32, [0x8a, 0x5a, 0x3a]),
    "door/door-glimpse.png": encodePng(64, 64, [0xf2, 0xd3, 0x8a]),
    ...figure("wedding-guest", [0xb0, 0x2a, 0x3a]),
    ...figure("male-guest", [0x2a, 0x3a, 0xb0]),
    ...figure("kid", [0xe0, 0xa0, 0x2a]),
    ...figure("crew", [0x2a, 0xa0, 0x6a]),
    ...figure("pastor", [0x30, 0x30, 0x30]),
    ...figure("herold", [0xd0, 0x90, 0x20], "waving"),
    ...figure("hund", [0x80, 0x60, 0x40]),
    ...bird(),
    ...airplane(),
    // The loading animation (MAP-29).
    ...loadingFiles(),
    ...collectibles(),
    ...audioFiles(),
  };
  for (const [id, map] of Object.entries(maps())) {
    files[`maps/${id}.json`] = json(map);
  }
  return files;
}

/**
 * `seconds` of silence as an MP3 (MPEG-1 layer III, 128 kbit/s, 44.1 kHz, mono): frames whose side information is all
 * zero, which every decoder plays as silence. The test world has no encoder; a real sound is checked by hand.
 */
export function silentMp3(seconds = 1): Buffer {
  const frameBytes = Math.floor((144 * 128_000) / 44_100);
  const frames = Math.ceil((seconds * 44_100) / 1152);
  const frame = Buffer.alloc(frameBytes);
  frame.set([0xff, 0xfb, 0x90, 0xc0]);
  return Buffer.concat(Array.from({ length: frames }, () => frame));
}

/** The sound files (MAP-27): the music of the church and the garden, the fountain, the bell and a find. */
function audioFiles(): Record<string, Buffer> {
  return {
    "audio/musik.mp3": silentMp3(2),
    "audio/brunnen.mp3": silentMp3(1),
    "audio/glocke.mp3": silentMp3(1),
    "audio/fund.mp3": silentMp3(1),
  };
}

/** The collectible set and its icon (MAP-25). */
function collectibles(): Record<string, Buffer> {
  return {
    "collectibles/collectibles.json": json({
      sets: [{ id: "ringe", kind: "items", label: "Ringe", icon: "collectibles/ringe/icon.png" }],
    }),
    "collectibles/ringe/icon.png": encodePng(16, 16, [0xf2, 0xd3, 0x8a]),
  };
}

/** The loading animation: `frames` PNG frames (default two) of `side` pixels, and its still image. */
export function loadingFiles(side = 16, frames = 2): Record<string, Buffer> {
  const names = Array.from({ length: frames }, (_, index) => `frame-${String(index + 1)}.png`);
  return {
    "loading/animation.json": json({
      frames: names.map((file) => ({ file, duration: 300 })),
    }),
    ...Object.fromEntries(
      names.map((file, index) => [
        `loading/frames/${file}`,
        encodePng(side, side, [0xf2 - index * 8, 0xd3, 0x8a]),
      ]),
    ),
    "loading/still.png": encodePng(16, 16, [0xf2, 0xd3, 0x8a]),
    // The sound of the loading screen (MAP-38).
    "loading/sound.mp3": silentMp3(1),
  };
}

/** The test world as a `tar.gz` package. The same bytes on every run. */
export function buildTestWorld(): Buffer {
  return buildArchive(testWorldFiles());
}
