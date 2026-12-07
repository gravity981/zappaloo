// The map as the game draws and checks it (sw-architecture.md 14.1, 14.2, 14.4, MAP-02, GAME-02, GAME-03, GAME-19):
// the visible ground layers in order, bottom-aligned unscaled tile objects, collisions, spawn points and portals.
// Pure: it takes the parsed Tiled map and returns plain data.
import {
  presetActionOf,
  tiledMapSchema,
  WORLD_SPECIAL_ANIMATION_TYPES,
  WORLD_SPECIAL_ANIMATIONS,
  type WorldSpecialAnimation,
  type WorldObjectAction,
  type TiledLayer,
  type TiledObject,
  type TiledTile,
  type TiledTileset,
} from "@zappaloo/shared";
import {
  rectangleToPolygon,
  type Point,
  type TileSize,
  tiledTileObjectToWorld,
  tileToPixel,
} from "./geometry.ts";
import type { Obstacles } from "./collision.ts";
import type { CloudBankKind, CloudBankLayer, ClearCell } from "./cloud-bank.ts";
import { TOP_BANK_DEPTH, type Occluder } from "./draw-order.ts";
import type { MusicSpec, SoundSpec } from "./sound-mix.ts";

/** A picture of a tile: the texture it comes from, the part of it to draw, and its guides in its own pixels. */
export interface TileImage {
  /** The texture key of the image file (`tileset:<name>`, resolved by world-data.ts). */
  key: string;
  /** The image's size in pixels. */
  width: number;
  height: number;
  /** The part of the image that is the tile (a sheet's cell); the whole image otherwise. */
  crop: { x: number; y: number; width: number; height: number };
  /** Whether this is a standalone image from an image-collection tileset. */
  collection: boolean;
  /** Collision polygons of the tile, in the image's pixels. */
  collision: Point[][];
  /** For each collision polygon whether it has the property `visible: true` and shows a marker when hit (GAME-49). */
  collisionMarked?: boolean[];
  /** The trigger area of a portal tile (its polygon named `trigger`), in the image's pixels. */
  trigger?: Point[];
  /** The occlusion polyline of the tile, in the image's pixels. */
  occlusion?: Point[];
  /** The frames of the tile's animation (format version 3), each with its picture's texture key; the first frame is the tile itself. */
  animation?: TileAnimationFrame[];
}

/** One frame of a tile animation: the texture of its picture and how long it stays, in milliseconds. */
export interface TileAnimationFrame {
  key: string;
  duration: number;
}

/** A tall tile of a face layer (MAP-37): a picture sorted with the objects of the pass it joins. */
export interface FaceTile {
  /** The picture; its `depth` is set from its guide by `applyFaceGuides`. */
  draw: TileDraw;
  /** The cell of the tile and the y of its bottom corner. */
  column: number;
  row: number;
  cellBottom: number;
  /** The depth added to a y of the pass the tile joins. */
  passBase: number;
  /** Whether the pass is the one the figures are sorted into: only then does the face take part in their order. */
  figures: boolean;
}

/** One drawn tile: its image and where it goes, the top-left corner in the map's pixel space. */
export interface TileDraw {
  image: TileImage;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The depth of the object (the y of its bottom edge), or of the ground layer (below everything). */
  depth: number;
  /** The Tiled id of a tile object (not of a ground tile): the effects of portals and clickables find it by this. */
  objectId?: number;
  /** The object property `specialAnimation` (MAP-24, GAME-46): a `cloud` bobs, a `ring` hovers, glows and sparkles. */
  special?: WorldSpecialAnimation;
}

/** A clickable object (14.2, GAME-05): where it is, where the avatar stops, and the preset of its action. */
export interface ClickableArea {
  name: string;
  /** The label for the prompt, if the object has one. */
  label?: string;
  /** An easter egg: it does not sparkle (GAME-08). */
  hidden: boolean;
  /** The Tiled id of a tile object (its drawn sprite shines, GAME-15); undefined for a rectangle or polygon. */
  objectId?: number;
  /** The shape of the object in the map's pixel space. */
  polygon: Point[];
  /** Where the avatar stops: the `approach` point, or below the object's bottom edge (14.2). */
  approach: Point;
  /** The preset of the Tiled file; the admin's assignment replaces it (MAP-15). */
  preset?: WorldObjectAction;
  /**
   * Set on a portal of format version 3 (story 6.2c.2, 14.2): it is clicked like a clickable object, and taking it
   * leads to `targetMap` at `targetSpawn`; a portal without a target does nothing.
   */
  portal?: { targetMap?: string; targetSpawn?: string };
  /**
   * Set on a collectible (format version 3, story 6.2d, 14.4): it belongs to `set`, has no sparkle, shine, label or
   * indicator, and is picked up by walking onto it or by a tap and the walk to it (GAME-47).
   */
  collectible?: {
    set: string;
    /** The sound of the pickup (format version 3, GAME-47, GAME-48): an MP3 of `audio/` and its volume. */
    sound?: MusicSpec;
  };
}

/** An NPC (14.2, GAME-36): a figure at a point of the map, standing or walking along a path. */
export interface NpcSpec {
  name: string;
  /** The Tiled id of the object, which the glow of the NPC is kept under. */
  objectId: number;
  /** The id of the figure it is drawn as. */
  figure: string;
  label?: string;
  /** Where it stands, in the map's pixel space; with a path, where the path starts. */
  position: Point;
  /** The points of its path in the map's pixel space, from the first to the last. */
  path?: Point[];
  /** The preset of its action; the admin's assignment (by `<map>/<name>`) replaces it (MAP-15). */
  preset?: WorldObjectAction;
}

export interface PortalArea {
  name: string;
  /** The Tiled id of the portal's tile object: its arrow, which wobbles (GAME-15). */
  objectId: number;
  polygon: Point[];
  targetMap?: string;
  targetSpawn?: string;
}

/** The map properties `clouds` and `flyers` (14.2): an effect is on unless its property is `false`. */
export interface MapAtmosphere {
  clouds: boolean;
  flyers: boolean;
}

export interface ParsedMap {
  id: string;
  name: string;
  columns: number;
  rows: number;
  size: TileSize;
  /** The validated Tiled map, also used by Phaser's native sheet tile-layer renderer. */
  source: ReturnType<typeof tiledMapSchema.parse>;
  /** The ground tiles, in layer order. */
  ground: TileDraw[];
  /**
   * The cells of the tall tiles of the layers with `role` = `face` (MAP-37): they are in `objects` and `faces`, sorted
   * with the objects of the next object layer by the foot of their paint, and left out of `ground`.
   */
  faceCells: { layerId: number; column: number; row: number }[];
  /** The tall tiles of the face layers, which `applyFaceGuides` gives their depth and, among the figures, their guide. */
  faces: FaceTile[];
  /**
   * What is added to a figure's depth (the y of its feet, sorted with the objects) so that it lies in the sort pass of
   * the first object layer after the walking layer (MAP-37); 0 on a map without a walking layer.
   */
  figureBase: number;
  /** The place (among all leaf layers) of the object layer the figures are sorted into; undefined without a walking layer. */
  figureLayer?: number;
  /** The depth of each tile layer by its id when the map has a walking layer (the layers are drawn in the file's order). */
  layerDepths: Map<number, number>;
  /** The depth of the mist at the top of rear cliffs: over the pass its face layer joins, under the layers after it. */
  topBankDepth: number;
  /** The tile objects, drawn in depth order with the figures. */
  objects: TileDraw[];
  /** The occlusion lines of visible tile objects, translated to world pixel coordinates. */
  occluders: Occluder[];
  obstacles: Obstacles;
  /** The collision polygons with the property `visible: true` (a subset of the solids), which mark a hit (GAME-49). */
  wallMarks: Point[][];
  spawns: Map<string, Point>;
  portals: PortalArea[];
  /** The wander areas (`type = wander`) in the map's pixel space, where guest figures walk (PRES-02). */
  wanders: Point[][];
  clickables: ClickableArea[];
  /** The collectibles of the map (format version 3), apart from the clickable objects: they have no effects (GAME-47). */
  collectibles: ClickableArea[];
  /** The NPCs of the map (format version 3, GAME-36). */
  npcs: NpcSpec[];
  /** Which effects the map has (format version 3, GAME-34): each is on unless the map property says `false`. */
  atmosphere: MapAtmosphere;
  /** The `sound` objects of the map (format version 3, GAME-48). */
  sounds: SoundSpec[];
  /** The music that loops under the map (format version 3, the map property `music`), when it has one. */
  music?: MusicSpec;
  /** The tile layers marked `cloudbank` (MAP-35, GAME-54) and the cells of each that hold a tile. */
  cloudBanks: CloudBankLayer[];
  /** The cells of the tile layers marked `cloudbank` = `clear` that hold a tile: no cloud bank lies over them (MAP-35). */
  cloudClear: ClearCell[];
  /** The number of tile layers that are drawn (for the tests and the test hook). */
  drawnLayers: number;
}

/** The tile ids of the flattened layers, group layers read recursively, in the order of the file. */
function flatten(
  layers: TiledLayer[],
): Extract<TiledLayer, { type: "tilelayer" | "objectgroup" }>[] {
  return layers.flatMap((layer) => (layer.type === "group" ? flatten(layer.layers) : [layer]));
}

/**
 * The order (the position among all leaf layers in the file, counted as the scene does) of the tile layer that carries
 * `role` = `ground` (MAP-37): the layer figures walk on. Tile layers after it cover figures, those before lie under them.
 * With several such layers the last one counts; without one it is undefined.
 */
export function walkLayerOrder(layers: TiledLayer[]): number | undefined {
  let found: number | undefined;
  flatten(layers).forEach((layer, index) => {
    if (layer.type !== "tilelayer") return;
    if (layer.properties?.find((property) => property.name === "role")?.value === "ground")
      found = index;
  });
  return found;
}

/** The values of a tile layer: an array, or Base64 of little-endian 32-bit ids. */
function tileValues(data: number[] | string, encoding: "csv" | "base64" | undefined): number[] {
  if (Array.isArray(data)) return data;
  if (encoding !== "base64") return [];
  const bytes = atob(data);
  const values: number[] = [];
  for (let offset = 0; offset + 4 <= bytes.length; offset += 4) {
    values.push(
      (bytes.charCodeAt(offset) |
        (bytes.charCodeAt(offset + 1) << 8) |
        (bytes.charCodeAt(offset + 2) << 16) |
        (bytes.charCodeAt(offset + 3) << 24)) >>>
        0,
    );
  }
  return values;
}

const GID_MASK = 0x1fffffff;

/** The file name of a tileset image: `../tilesets/<name>.png` → `tileset:<name>`. */
export function tilesetImageKey(path: string): string {
  const name = path.replace(/^.*\//, "").replace(/\.png$/, "");
  return `tileset:${name}`;
}

interface TileSource {
  firstgid: number;
  lastgid: number;
  /** Resolves a global tile id (without flip bits) to its image, or undefined. */
  image: (gid: number) => TileImage | undefined;
}

/** The tilesets of a map as sources of tile images, in order of their first id. */
function tileSources(tilesets: TiledTileset[]): TileSource[] {
  const sources: TileSource[] = [];
  for (const set of tilesets) {
    // A tileset with an image is a sheet, even when Tiled wrote per-tile data (properties) into it.
    if (set.image === undefined && set.tiles !== undefined) {
      const byGid = new Map<number, TiledTile>();
      for (const tile of set.tiles) byGid.set(set.firstgid + tile.id, tile);
      const gids = [...byGid.keys()];
      sources.push({
        firstgid: Math.min(...gids),
        lastgid: Math.max(...gids),
        image: (gid) => {
          const tile = byGid.get(gid);
          if (tile?.image === undefined) return undefined;
          const width = tile.imagewidth ?? set.tilewidth;
          const height = tile.imageheight ?? set.tileheight;
          return {
            key: tilesetImageKey(tile.image),
            width,
            height,
            crop: { x: 0, y: 0, width, height },
            collection: true,
            ...collisionOf(tile),
            trigger: triggerOf(tile),
            occlusion: occlusionOf(tile),
            ...animationOf(tile, byGid, set.firstgid),
          };
        },
      });
      continue;
    }
    const margin = set.margin ?? 0;
    const spacing = set.spacing ?? 0;
    const derivedColumns =
      set.imagewidth === undefined
        ? 0
        : Math.floor((set.imagewidth - margin * 2 + spacing) / (set.tilewidth + spacing));
    const columns = set.columns !== undefined && set.columns > 0 ? set.columns : derivedColumns;
    const rows =
      set.imageheight === undefined
        ? 0
        : Math.floor((set.imageheight - margin * 2 + spacing) / (set.tileheight + spacing));
    const count = set.tilecount ?? columns * rows;
    sources.push({
      firstgid: set.firstgid,
      lastgid: set.firstgid + count - 1,
      image: (gid) => {
        if (set.image === undefined || columns <= 0) return undefined;
        const id = gid - set.firstgid;
        const column = id % columns;
        const row = Math.floor(id / columns);
        return {
          key: tilesetImageKey(set.image),
          width: set.tilewidth,
          height: set.tileheight,
          crop: {
            x: margin + column * (set.tilewidth + spacing),
            y: margin + row * (set.tileheight + spacing),
            width: set.tilewidth,
            height: set.tileheight,
          },
          collection: false,
          collision: [],
        };
      },
    });
  }
  return sources.sort((a, b) => a.firstgid - b.firstgid);
}

/** The animation of a collection tile as frames with texture keys; frames without a picture are left out. */
function animationOf(
  tile: TiledTile,
  byGid: ReadonlyMap<number, TiledTile>,
  firstgid: number,
): { animation: TileAnimationFrame[] } | undefined {
  const frames: TileAnimationFrame[] = [];
  for (const frame of tile.animation ?? []) {
    const image = byGid.get(firstgid + frame.tileid)?.image;
    if (image !== undefined) frames.push({ key: tilesetImageKey(image), duration: frame.duration });
  }
  return frames.length > 1 ? { animation: frames } : undefined;
}

/**
 * The collision polygons of a collection tile: guides named `collision`, polygons or rectangles, and for each whether
 * it has the property `visible: true` (MAP-28).
 */
function collisionOf(tile: TiledTile): { collision: Point[][]; collisionMarked: boolean[] } {
  const collision: Point[][] = [];
  const collisionMarked: boolean[] = [];
  for (const guide of tile.objectgroup?.objects ?? []) {
    if (guide.name !== "collision") continue;
    let shape: Point[] | undefined;
    if (guide.polygon !== undefined)
      shape = guide.polygon.map((p) => ({ x: guide.x + p.x, y: guide.y + p.y }));
    else if (guide.width !== undefined && guide.height !== undefined) {
      shape = rectangleToPolygon(guide.x, guide.y, guide.width, guide.height);
    }
    if (shape === undefined) continue;
    collision.push(shape);
    collisionMarked.push(propertyOf(guide, "visible") === true);
  }
  return { collision, collisionMarked };
}

/** The trigger area of a portal tile: its polygon named `trigger` (14.2, changed 2026-11-16). */
function triggerOf(tile: TiledTile): Point[] | undefined {
  const guide = tile.objectgroup?.objects.find((item) => item.name === "trigger");
  if (guide === undefined) return undefined;
  if (guide.polygon !== undefined)
    return guide.polygon.map((p) => ({ x: guide.x + p.x, y: guide.y + p.y }));
  if (guide.width === undefined || guide.height === undefined) return undefined;
  return rectangleToPolygon(guide.x, guide.y, guide.width, guide.height);
}

/** The occlusion polyline of a collection tile, in its image's pixel coordinates. */
function occlusionOf(tile: TiledTile): Point[] | undefined {
  const guide = tile.objectgroup?.objects.find((item) => item.name === "occlusion");
  if (guide?.polyline === undefined) return undefined;
  return guide.polyline.map((point) => ({
    x: guide.x + point.x,
    y: guide.y + point.y,
  }));
}

function propertyOf(object: TiledObject, name: string): unknown {
  return object.properties?.find((property) => property.name === name)?.value;
}

/** Parses and prepares a map of the world. `json` is the Tiled JSON as the server sends it. */
export function parseMap(id: string, json: unknown): ParsedMap {
  const map = tiledMapSchema.parse(json);
  const size: TileSize = { width: map.tilewidth, height: map.tileheight };
  const sources = tileSources(map.tilesets);
  const imageOf = (flagged: number): TileImage | undefined => {
    const gid = flagged & GID_MASK;
    const source = sources.find((item) => gid >= item.firstgid && gid <= item.lastgid);
    return source?.image(gid);
  };
  const layers = flatten(map.layers);

  const ground: TileDraw[] = [];
  const faceDraws: TileDraw[] = [];
  const faces: FaceTile[] = [];
  const faceCells: { layerId: number; column: number; row: number }[] = [];
  const walk = walkLayerOrder(map.layers);
  const plan = levelPlan(map, layers, walk);
  const blockedCells = new Set<string>();
  let drawnLayers = 0;
  let order = 0;
  const cloudBanks: CloudBankLayer[] = [];
  const cloudClear: ClearCell[] = [];
  for (const [layerIndex, layer] of layers.entries()) {
    if (layer.type !== "tilelayer") continue;
    const values = tileValues(layer.data, layer.encoding);
    const isCollision = layer.name === "collision";
    if (isCollision) {
      values.forEach((value, index) => {
        if ((value & GID_MASK) === 0) return;
        const column = index % layer.width;
        const row = Math.floor(index / layer.width);
        blockedCells.add(`${String(column)},${String(row)}`);
      });
      continue;
    }
    // A layer marked `clear` counts hidden or not; a drawn one shows its tiles as any layer does.
    if (cloudClearOf(layer)) {
      values.forEach((value, index) => {
        if ((value & GID_MASK) === 0) return;
        const image = imageOf(value);
        cloudClear.push({
          column: index % layer.width,
          row: Math.floor(index / layer.width),
          ...(image === undefined ? {} : { image }),
        });
      });
    }
    if (layer.visible === false) continue;
    drawnLayers += 1;
    order += 1;
    const bank = cloudBankOf(layer);
    const bankLayer: CloudBankLayer | undefined =
      bank === undefined ? undefined : { kind: bank, cells: [] };
    if (bankLayer !== undefined) cloudBanks.push(bankLayer);
    values.forEach((value, index) => {
      const image = imageOf(value);
      if (image === undefined) return;
      const column = index % layer.width;
      const row = Math.floor(index / layer.width);
      bankLayer?.cells.push({ column, row, height: image.height, image });
      // A tile's image sits with its bottom centre at the bottom corner of its cell (Tiled's isometric rule).
      // Like Phaser's isometric tile layers, a tile is drawn with its top-left at the top corner of its cell.
      const top = tileToPixel({ x: column, y: row }, size);
      const draw = {
        image,
        x: top.x,
        y: top.y + size.height - image.height,
        width: image.width,
        height: image.height,
      };
      // The tiles of a layer above the walking layer (and before the object layers) stand in the depth order of the
      // figures and the objects (MAP-37): a tall tile by the bottom of its cell, so a figure behind it is covered and
      // one in front of it is not; a flat tile by the top corner of its cell, so what stands on it is in front. Among
      // themselves the tiles keep Tiled's order, far to near, the layer order deciding a tie, so high ground still
      // covers the foot of a cliff in front of it.
      // A tall tile of a face layer joins the sort pass of the next object layer (MAP-37), by the foot of its paint
      // (`applyFaceGuides`; until then by the bottom corner of its cell). A flat tile is drawn at its layer's place.
      const join =
        plan === undefined || layer.id === undefined ? undefined : plan.faceJoins.get(layerIndex);
      if (
        plan !== undefined &&
        join !== undefined &&
        layer.id !== undefined &&
        image.height > size.height
      ) {
        const face = { ...draw, depth: join.base + top.y + size.height };
        faceDraws.push(face);
        faces.push({
          draw: face,
          column,
          row,
          cellBottom: top.y + size.height,
          passBase: join.base,
          figures: join.figures,
        });
        faceCells.push({ layerId: layer.id, column, row });
        return;
      }
      ground.push({
        ...draw,
        depth:
          plan === undefined
            ? -1_000_000 + order * 1000 + row * 0.001 + column * 0.000001
            : plan.layerBase(layerIndex) + row * 0.001 + column * 0.000001,
      });
    });
  }

  const objects: TileDraw[] = [...faceDraws];
  const occluders: Occluder[] = [];
  const solids: Point[][] = [];
  const wallMarks: Point[][] = [];
  const borders: Point[][] = [];
  const wanders: Point[][] = [];
  const spawns = new Map<string, Point>();
  const portals: PortalArea[] = [];
  const clickables: (Omit<ClickableArea, "approach"> & { approachName?: string })[] = [];
  const collectibles: (Omit<ClickableArea, "approach"> & { approachName?: string })[] = [];
  const npcObjects: { object: TiledObject; position: Point }[] = [];
  const sounds: SoundSpec[] = [];
  const paths = new Map<string, Point[]>();
  const points = new Map<string, Point>();
  // Tiled's object frame is half a tile width to the right of the projected tile corner, for every object: the
  // anchor of a tile object has that offset too (below). Points, polylines and polygons (spawns, NPCs, paths, the
  // border, wander areas) use it, so that they lie where Tiled shows them against the tile objects and the terrain.
  const toScreen = (x: number, y: number): Point => tiledTileObjectToWorld({ x, y }, size);
  for (const [layerIndex, layer] of layers.entries()) {
    if (layer.type !== "objectgroup") continue;
    // The objects of an object layer are a sort pass at the layer's place (MAP-37).
    const passBase = plan === undefined ? 0 : plan.passBase(layerIndex);
    for (const object of layer.objects) {
      const type = object.type ?? object.class ?? "";
      if (object.gid !== undefined) {
        const image = imageOf(object.gid);
        if (image === undefined) continue;
        const anchor = tiledTileObjectToWorld({ x: object.x, y: object.y }, size);
        const x = anchor.x - image.width / 2;
        const y = anchor.y - image.height;
        const toPixel = (p: Point): Point => ({ x: x + p.x, y: y + p.y });
        const special = specialAnimationOf(object, type);
        if (layer.visible !== false) {
          objects.push({
            image,
            x,
            y,
            width: image.width,
            height: image.height,
            depth: passBase + anchor.y,
            objectId: object.id,
            ...(special === undefined ? {} : { special }),
          });
          if (image.occlusion !== undefined) {
            // Only the figures' pass takes part in their order; another pass lies over or under them as a whole.
            if (layerIndex === plan?.figureLayer || plan === undefined)
              occluders.push({
                depth: anchor.y,
                line: image.occlusion.map(toPixel),
                bounds: { x, y, width: image.width, height: image.height },
              });
          }
        }
        if (type === "portal") {
          // A portal is clicked like a clickable object, with no arrow and no trigger area (14.2).
          const targetMap = stringOf(propertyOf(object, "targetMap"));
          const targetSpawn = stringOf(propertyOf(object, "targetSpawn"));
          clickables.push({
            ...clickableOf(object, rectangleToPolygon(x, y, image.width, image.height)),
            objectId: object.id,
            portal: {
              ...(targetMap === undefined ? {} : { targetMap }),
              ...(targetSpawn === undefined ? {} : { targetSpawn }),
            },
          });
        }
        if (type === "collectible") {
          // A collectible without a set belongs to nothing and is not picked up (the validator refuses it).
          const set = stringOf(propertyOf(object, "set"));
          if (set !== undefined) {
            // No action: a collectible takes only the label and the approach point (decision 5).
            const area = clickableOf(object, rectangleToPolygon(x, y, image.width, image.height));
            delete area.preset;
            const sound = pickupSoundOf(object);
            collectibles.push({
              ...area,
              objectId: object.id,
              collectible: { set, ...(sound === undefined ? {} : { sound }) },
            });
          }
        }
        if (type === "clickable") {
          clickables.push({
            ...clickableOf(object, rectangleToPolygon(x, y, image.width, image.height)),
            objectId: object.id,
          });
        }
        for (const [index, shape] of image.collision.entries()) {
          const placed = shape.map(toPixel);
          solids.push(placed);
          if (image.collisionMarked?.[index] === true) wallMarks.push(placed);
        }
        continue;
      }
      const polygon = polygonOf(object, toScreen);
      if (type === "spawn") {
        spawns.set(object.name ?? "", toScreen(object.x, object.y));
      } else if (type === "" && object.point === true && object.name !== undefined) {
        // An untyped point is the approach point of a clickable object (14.2).
        points.set(object.name, toScreen(object.x, object.y));
      } else if (type === "npc" && object.point === true) {
        npcObjects.push({ object, position: toScreen(object.x, object.y) });
      } else if (type === "sound" && object.point === true) {
        const sound = soundOf(object, toScreen(object.x, object.y));
        if (sound !== undefined) sounds.push(sound);
      } else if (type === "path" && object.polyline !== undefined) {
        paths.set(
          object.name ?? "",
          object.polyline.map((p) => toScreen(object.x + p.x, object.y + p.y)),
        );
      } else if (type === "clickable" && polygon !== undefined) {
        clickables.push(clickableOf(object, polygon));
      } else if (type === "wander" && polygon !== undefined) {
        wanders.push(polygon);
      } else if (type === "border" && polygon !== undefined) {
        borders.push(polygon);
        if (propertyOf(object, "visible") === true) wallMarks.push(polygon);
      } else if (type === "collision" && polygon !== undefined) {
        solids.push(polygon);
        if (propertyOf(object, "visible") === true) wallMarks.push(polygon);
      }
    }
  }

  const withApproach = ({
    approachName,
    ...area
  }: Omit<ClickableArea, "approach"> & { approachName?: string }): ClickableArea => ({
    ...area,
    approach:
      (approachName === undefined ? undefined : points.get(approachName)) ??
      belowOf(area.polygon, size),
  });

  return {
    id,
    name: stringOf(map.properties?.find((property) => property.name === "name")?.value) ?? id,
    columns: map.width,
    rows: map.height,
    size,
    source: map,
    ground,
    objects,
    occluders,
    obstacles: { size, columns: map.width, rows: map.height, blockedCells, solids, borders },
    wallMarks,
    spawns,
    portals,
    wanders,
    clickables: clickables.map(withApproach),
    collectibles: collectibles.map(withApproach),
    npcs: npcObjects.flatMap(({ object, position }) => {
      const figure = stringOf(propertyOf(object, "figure"));
      if (figure === undefined) return [];
      const label = stringOf(propertyOf(object, "label"));
      const route = paths.get(stringOf(propertyOf(object, "path")) ?? "");
      const preset = presetActionOf(object.properties);
      const first = route?.[0];
      return [
        {
          name: object.name ?? "",
          objectId: object.id,
          figure,
          ...(label === undefined ? {} : { label }),
          // On a path the NPC starts at the polyline's first point (14.2).
          position: first ?? position,
          ...(route !== undefined && route.length >= 2 ? { path: route } : {}),
          ...(preset === undefined ? {} : { preset }),
        },
      ];
    }),
    atmosphere: atmosphereOf(map),
    sounds,
    ...musicOf(map),
    cloudBanks,
    cloudClear,
    faceCells,
    faces,
    figureBase: plan === undefined ? 0 : plan.passBase(plan.figureLayer),
    ...(plan === undefined ? {} : { figureLayer: plan.figureLayer }),
    layerDepths: new Map(
      layers.flatMap((layer, index) =>
        layer.type === "tilelayer" && layer.id !== undefined && plan !== undefined
          ? [[layer.id, plan.layerBase(index)] as const]
          : [],
      ),
    ),
    topBankDepth: plan === undefined ? TOP_BANK_DEPTH : topBankDepthOf(plan, layers),
    drawnLayers,
  };
}

/** How far above and below the y of a figure or object the depth of a sort pass reaches. */
const PASS_MARGIN = 2048;

/**
 * Whether an object layer is a sort pass (decision 24): visible and holding tile objects. A layer with only points or
 * shapes (spawns, paths, the border) and a hidden layer are no pass, so they do not take the figures' place.
 */
function isSortPass(layer: TiledLayer): boolean {
  return (
    layer.type === "objectgroup" &&
    layer.visible !== false &&
    layer.objects.some((object) => object.gid !== undefined)
  );
}

/** The depth plan of a map with a walking layer (MAP-37): the layers are drawn in the order of the file. */
interface LevelPlan {
  /** The places of the sort passes (decision 24), in the order of the file, after the walking layer. */
  passes: number[];
  /** The place of the object layer the figures are sorted into. */
  figureLayer: number;
  /** The depth of a layer's place; objects and tiles of a sort pass add their y. */
  layerBase: (index: number) => number;
  /** What the y of an object or figure in the object layer at `index` is added to. */
  passBase: (index: number) => number;
  /** The face layers (by place): the base and whether the pass is the figures' one, of the next object layer. */
  faceJoins: Map<number, { base: number; figures: boolean }>;
}

/**
 * Plans the depths: the layers before the figures' pass lie below the foot clouds (-500 000) and the target marker,
 * the others from 0 up, each a stride apart (more than the map is high), so every layer is wholly over the one before.
 */
function levelPlan(
  map: { width: number; height: number; tilewidth: number; tileheight: number },
  layers: ReturnType<typeof flatten>,
  walk: number | undefined,
): LevelPlan | undefined {
  if (walk === undefined) return undefined;
  const stride = Math.ceil(((map.width + map.height) * map.tileheight) / 2) + 2 * PASS_MARGIN;
  const passes = layers.flatMap((layer, index) =>
    index > walk && isSortPass(layer) ? [index] : [],
  );
  const figureLayer = passes[0] ?? walk + 1;
  const layerBase = (index: number): number =>
    index < figureLayer ? -1_000_000 + index * stride : (index - figureLayer) * stride;
  const faceJoins = new Map<number, { base: number; figures: boolean }>();
  layers.forEach((layer, index) => {
    if (layer.type !== "tilelayer" || index <= walk) return;
    if (layer.properties?.find((property) => property.name === "role")?.value !== "face") return;
    const next = passes.find((candidate) => candidate > index);
    if (next === undefined) return;
    faceJoins.set(index, { base: layerBase(next) + PASS_MARGIN, figures: next === figureLayer });
  });
  return {
    passes,
    figureLayer,
    layerBase,
    passBase: (index) => layerBase(index) + PASS_MARGIN,
    faceJoins,
  };
}

/** The mist at the top of rear cliffs lies over the pass its layer joins and under the layer after that pass. */
function topBankDepthOf(plan: LevelPlan, layers: ReturnType<typeof flatten>): number {
  const depths = layers.flatMap((layer, index) => {
    if (layer.type !== "tilelayer" || cloudBankOf(layer) !== "top") return [];
    const next = plan.passes.find((pass) => pass > index);
    const afterPass = next === undefined ? layers.length : next + 1;
    return [plan.layerBase(afterPass) - 0.5];
  });
  return depths.length === 0 ? TOP_BANK_DEPTH : Math.max(...depths);
}

/**
 * Gives the tall tiles of the face layers their depth from the foot of their paint (MAP-37, decision 24): the lowest
 * point of the guide, the lower outline of the tile's opaque pixels in the picture's own pixels (`outlineOf`). A face
 * in the figures' pass also takes part in their order, with its guide as occlusion line. Without an outline (a picture
 * that cannot be read) the bottom corner of the cell stays the foot. Safe to call again for the same map.
 */
export function applyFaceGuides(
  map: ParsedMap,
  outlineOf: (image: TileImage) => Point[] | undefined,
): void {
  map.occluders = map.occluders.filter((occluder) => occluder.face !== true);
  for (const face of map.faces) {
    const { draw } = face;
    const outline = outlineOf(draw.image);
    if (outline === undefined || outline.length === 0) continue;
    const scaleX = draw.width / draw.image.crop.width;
    const scaleY = draw.height / draw.image.crop.height;
    const line = outline.map((point) => ({
      x: draw.x + point.x * scaleX,
      y: draw.y + point.y * scaleY,
    }));
    const foot = Math.max(...line.map((point) => point.y));
    draw.depth = face.passBase + foot;
    if (face.figures)
      map.occluders.push({
        face: true,
        depth: foot,
        line,
        bounds: { x: draw.x, y: draw.y, width: draw.width, height: draw.height },
      });
  }
}

/** A volume set in Tiled (a sound's `volume`, the map's `musicVolume`): 0 to 1, default 1 (MAP-27). */
function volumeOf(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1;
}

/** The sound a collectible plays when it is picked up (`sound`, `volume`; decided 2026-12-01). */
function pickupSoundOf(object: TiledObject): MusicSpec | undefined {
  const file = stringOf(propertyOf(object, "sound"));
  return file === undefined ? undefined : { file, volume: volumeOf(propertyOf(object, "volume")) };
}

/** A `sound` object (MAP-27): its file, radius, loop and volume; without a file or a radius it plays nothing. */
function soundOf(object: TiledObject, position: Point): SoundSpec | undefined {
  const file = stringOf(propertyOf(object, "file"));
  const radius = propertyOf(object, "radius");
  if (file === undefined || typeof radius !== "number" || !(radius > 0)) return undefined;
  return {
    name: object.name ?? "",
    file,
    position,
    radius,
    loop: propertyOf(object, "loop") !== false,
    volume: volumeOf(propertyOf(object, "volume")),
  };
}

/** The map's music (MAP-27): the map property `music` and its `musicVolume`. */
function musicOf(map: { properties?: { name: string; value: unknown }[] | undefined }): {
  music?: MusicSpec;
} {
  const value = (name: string): unknown =>
    map.properties?.find((property) => property.name === name)?.value;
  const file = stringOf(value("music"));
  return file === undefined ? {} : { music: { file, volume: volumeOf(value("musicVolume")) } };
}

/**
 * The special animation of a tile object (MAP-24): read from the object, not from its tile, and only on a decoration
 * or a collectible. Another type or an unknown value gives none (the validator warns).
 */
function specialAnimationOf(object: TiledObject, type: string): WorldSpecialAnimation | undefined {
  if (!(WORLD_SPECIAL_ANIMATION_TYPES as readonly string[]).includes(type)) return undefined;
  const value = propertyOf(object, "specialAnimation");
  return WORLD_SPECIAL_ANIMATIONS.find((item) => item === value);
}

/** The layer property `cloudbank` of a tile layer (MAP-35): `foot` or `top`; anything else marks no bank. */
function cloudBankOf(layer: {
  properties?: { name: string; value: unknown }[] | undefined;
}): CloudBankKind | undefined {
  const value = layer.properties?.find((property) => property.name === "cloudbank")?.value;
  return value === "foot" || value === "top" ? value : undefined;
}

/** Whether a tile layer carries `cloudbank` = `clear` (MAP-35): the cells it holds stay free of cloud banks. */
function cloudClearOf(layer: {
  properties?: { name: string; value: unknown }[] | undefined;
}): boolean {
  return layer.properties?.find((property) => property.name === "cloudbank")?.value === "clear";
}

/** The effects a map has: each is on unless the map property of the same name is `false` (GAME-34). */
function atmosphereOf(map: {
  properties?: { name: string; value: unknown }[] | undefined;
}): MapAtmosphere {
  const on = (name: string): boolean =>
    map.properties?.find((property) => property.name === name)?.value !== false;
  return { clouds: on("clouds"), flyers: on("flyers") };
}

/** A clickable object before its approach point is resolved: the point has a name, which may come later. */
function clickableOf(
  object: TiledObject,
  polygon: Point[],
): Omit<ClickableArea, "approach"> & { approachName?: string } {
  const label = stringOf(propertyOf(object, "label"));
  const approachName = stringOf(propertyOf(object, "approach"));
  const preset = presetActionOf(object.properties);
  return {
    name: object.name ?? "",
    ...(label === undefined ? {} : { label }),
    hidden: propertyOf(object, "hidden") === true,
    polygon,
    ...(approachName === undefined ? {} : { approachName }),
    ...(preset === undefined ? {} : { preset }),
  };
}

/** The default approach point (14.2): below the object's bottom edge, half a tile height under its centre. */
function belowOf(polygon: readonly Point[], size: TileSize): Point {
  const xs = polygon.map((point) => point.x);
  const ys = polygon.map((point) => point.y);
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: Math.max(...ys) + size.height / 2,
  };
}

/** The polygon of a rectangle or polygon object, in the map's pixel space. Undefined for other shapes. */
function polygonOf(
  object: TiledObject,
  toScreen: (x: number, y: number) => Point,
): Point[] | undefined {
  if (object.polygon !== undefined)
    return object.polygon.map((p) => toScreen(object.x + p.x, object.y + p.y));
  if (object.point === true || object.gid !== undefined) return undefined;
  if (object.width === undefined || object.height === undefined) return undefined;
  return rectangleToPolygon(object.x, object.y, object.width, object.height).map((p) =>
    toScreen(p.x, p.y),
  );
}

function stringOf(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}
