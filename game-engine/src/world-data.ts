// Common preparation for production and preview adapters: validated public data becomes the plain data the scene
// draws. Transport and the mapping from asset paths to URLs belong to the host.
import {
  pixelLabBirdSchema,
  pixelLabDirectionsSchema,
  pixelLabMetadataSchema,
  publicWorldSchema,
  worldAtlasIndexSchema,
  WORLD_DIRECTIONS,
  WORLD_AUDIO_DIR,
  WORLD_LOADING_STILL,
  type PublicNpc,
  type PublicWorld,
  type WorldAtlasFigure,
  type WorldAtlasIndex,
  type WorldObjectAction,
} from "@zappaloo/shared";
import type { Direction } from "./movement.ts";
import { parseMap, type ParsedMap } from "./map-model.ts";
import type { TileSize } from "./geometry.ts";

/** A figure the guest can be: its frames, by direction, as texture keys. */
export interface FigureData {
  id: string;
  label?: string;
  /** The canvas of every frame, in pixels. */
  size: { width: number; height: number };
  standing: Record<Direction, string>;
  walk: Record<Direction, string[]>;
  /** The wave an NPC plays while it stands (format version 3), when the figure has one. */
  wave?: Record<Direction, string[]>;
}

/** The bird of the world (format version 3, GAME-32): the flying frames to the east and the west, as texture keys. */
export interface BirdData {
  /** The canvas of every frame, in pixels. */
  size: { width: number; height: number };
  flying: { east: string[]; west: string[] };
}

/** A picture packed into an atlas (MAP-30): the texture of its page and its rectangle there. */
export interface AtlasFrame {
  texture: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The atlases of a world (MAP-30): the pages to load, and where each packed picture is, by its texture key. */
export interface AtlasPictures {
  /** The URL of every page, by its texture key (`atlas:<path in the import>`). */
  pages: Map<string, string>;
  /** The packed pictures by their texture keys; the frame of a picture in its page has the picture's key as name. */
  frames: Map<string, AtlasFrame>;
}

export interface LoadedWorld {
  version: string;
  name: string;
  startMap: string;
  tileSize: TileSize;
  maps: Map<string, ParsedMap>;
  figures: FigureData[];
  /** The bird, when the world has one; without it there are no birds. */
  bird?: BirdData;
  /** The loading animation of the world (MAP-29, GAME-50), as URLs: the frames in order; the still image is missing when the world has none. */
  loading: { frames: { url: string; duration: number }[]; still?: string };
  /** Every image the world draws that is not packed into an atlas (a sheet tileset, a picture larger than a page), by its texture key, with its URL. */
  images: Map<string, string>;
  /** The atlases the pictures are drawn from (MAP-30). */
  atlases: AtlasPictures;
  /** The URL of every MP3 the maps name (their sounds and music, GAME-48), by its name in `audio/`. */
  audio: Map<string, string>;
  /** The collectibles the guest has picked up, as `<map id>/<object name>`; they are not drawn (GAME-47). */
  collected: Set<string>;
  /** The actions the admin assigned to clickable objects, by `<map id>/<object name>` (MAP-15). */
  actions: Map<string, WorldObjectAction>;
  /** The NPCs whose action is a dialogue, by `<map id>/<NPC name>` (MAP-21, CNT-09): figure name, greeting and portrait. */
  npcs: Map<string, PublicNpc>;
  /** The figure names of the dialogues by their ids; they name the objects and NPCs that show one (GAME-40). */
  dialogues: Map<string, string>;
  /** The greetings of the clickable objects that show a dialogue, by `<map id>/<object name>` (GAME-37, CNT-09). */
  greetings: Map<string, string>;
  /**
   * The `showIndicator` the admin set for objects and NPCs, by `<map id>/<name>`; one that is not listed shows its edge
   * indicator and label (GAME-26, GAME-41).
   */
  showIndicator: Map<string, boolean>;
}

/** Inputs already loaded by a host adapter; the same path prepares authenticated and local packages. */
export interface WorldSource {
  summary: unknown;
  maps: ReadonlyMap<string, unknown>;
  /** The atlas index of the world (`atlas/index.json`, MAP-30): the figures' frame lists and the packed pictures. */
  atlas?: unknown;
  /**
   * Without an atlas index, the figures' PixelLab metadata by their paths in `avatar/`, and the bird's: the game
   * preview reads them until it packs its packages too (story 6.2k.3).
   */
  figureMetadata?: ReadonlyMap<string, unknown>;
  /** The bird's PixelLab metadata (`ambient/bird/metadata.json`), when the summary says the world has a bird. */
  birdMetadata?: unknown;
  resolveAsset: (path: string) => string;
}

/** The texture key prefix of the bird's frames: a figure id is a valid id, so `$bird` cannot clash with one. */
const BIRD_ID = "$bird";
/** The folder of the bird's frames in the package. */
const BIRD_FOLDER = "ambient/bird";

/** The texture key of an atlas page, by its path in the import. */
export function atlasTextureKey(file: string): string {
  return `atlas:${file}`;
}

/** The texture key of a frame by its path in the package, for the figure (or the bird) whose frames lie in `folder`. */
function keyIn(owner: string, folder: string): (path: string) => string {
  return (path) => {
    if (!path.startsWith(`${folder}/`)) throw new Error(`The frame ${path} is outside ${folder}`);
    return `frame:${owner}:${path.slice(folder.length + 1)}`;
  };
}

/** The frame lists of a figure from its PixelLab metadata, as paths in the package (as the atlas index has them). */
function framesOfMetadata(
  figure: PublicWorld["figures"][number],
  metadata: ReadonlyMap<string, unknown> | undefined,
): WorldAtlasFigure | undefined {
  if (!metadata?.has(figure.metadata))
    throw new Error(`Missing figure metadata ${figure.metadata}`);
  const state = pixelLabMetadataSchema.parse(metadata.get(figure.metadata)).states[0];
  if (state === undefined) return undefined;
  const folder = figure.metadata.includes("/")
    ? `avatar/${figure.metadata.slice(0, figure.metadata.lastIndexOf("/"))}`
    : "avatar";
  const path = (frame: string) => `${folder}/${frame}`;
  const byDirection = <T>(of: (direction: Direction) => T) =>
    Object.fromEntries(WORLD_DIRECTIONS.map((direction) => [direction, of(direction)])) as Record<
      Direction,
      T
    >;
  // The animation the figure names as its wave, in the four directions (validated on import).
  const wave =
    figure.wave === undefined
      ? undefined
      : pixelLabDirectionsSchema.safeParse(
          (state.frames.animations as Record<string, unknown>)[figure.wave],
        );
  return {
    size: { width: state.character.size.width, height: state.character.size.height },
    standing: byDirection((direction) => path(state.frames.rotations[direction])),
    walk: byDirection((direction) => state.frames.animations.walking[direction].map(path)),
    ...(wave?.success ? { wave: byDirection((direction) => wave.data[direction].map(path)) } : {}),
  };
}

/** The flight of the bird to the east and the west, as paths in the package: from the atlas index, or its metadata. */
function birdFlight(
  atlas: WorldAtlasIndex | undefined,
  metadata: unknown,
): { size: { width: number; height: number }; east: string[]; west: string[] } | undefined {
  if (atlas !== undefined) {
    return atlas.bird === undefined
      ? undefined
      : { size: atlas.bird.size, east: atlas.bird.flying.east, west: atlas.bird.flying.west };
  }
  if (metadata === undefined) return undefined;
  const state = pixelLabBirdSchema.parse(metadata).states[0];
  if (state === undefined) return undefined;
  const path = (frame: string) => `${BIRD_FOLDER}/${frame}`;
  return {
    size: { width: state.character.size.width, height: state.character.size.height },
    east: state.frames.animations.flying.east.map(path),
    west: state.frames.animations.flying.west.map(path),
  };
}

function assetPathOf(key: string, folders: Map<string, string>): string | undefined {
  if (key.startsWith("tileset:")) return `tilesets/${key.slice("tileset:".length)}.png`;
  if (key.startsWith("frame:")) {
    const [, owner, ...rest] = key.split(":");
    const folder = owner === undefined ? undefined : folders.get(owner);
    if (folder === undefined) return undefined;
    return `${folder}/${rest.join(":")}`;
  }
  return undefined;
}

/** Validates and prepares public world data without knowing how it was loaded or where its assets live. */
export function prepareWorld(source: WorldSource): LoadedWorld {
  const summary: PublicWorld = publicWorldSchema.parse(source.summary);
  const maps = new Map<string, ParsedMap>();
  for (const id of summary.maps) {
    if (!source.maps.has(id)) throw new Error(`Missing map ${id}`);
    maps.set(
      id,
      parseMap(id, source.maps.get(id), {
        clickablePortals: summary.formatVersion >= 3,
        // Sound is a part of format version 3 (MAP-27); version 2 reports the properties as unknown.
        sound: summary.formatVersion >= 3,
      }),
    );
  }

  const atlas = source.atlas === undefined ? undefined : worldAtlasIndexSchema.parse(source.atlas);
  // The folder of the frames of each figure and of the bird, as the path in the package.
  const figureFolders = new Map<string, string>();
  const figures: FigureData[] = [];
  for (const figure of summary.figures) {
    const folder = figure.metadata.includes("/")
      ? `avatar/${figure.metadata.slice(0, figure.metadata.lastIndexOf("/"))}`
      : "avatar";
    figureFolders.set(figure.id, folder);
    const frames =
      atlas === undefined
        ? framesOfMetadata(figure, source.figureMetadata)
        : atlas.figures[figure.id];
    if (frames === undefined) throw new Error(`Missing frames of figure ${figure.id}`);
    const key = keyIn(figure.id, folder);
    const byDirection = <T, U>(lists: Record<Direction, T>, of: (value: T) => U) =>
      Object.fromEntries(
        WORLD_DIRECTIONS.map((direction) => [direction, of(lists[direction])]),
      ) as Record<Direction, U>;
    const many = (paths: string[]) => paths.map(key);
    figures.push({
      id: figure.id,
      ...(figure.label === undefined ? {} : { label: figure.label }),
      size: frames.size,
      standing: byDirection(frames.standing, key),
      walk: byDirection(frames.walk, many),
      ...(frames.wave === undefined ? {} : { wave: byDirection(frames.wave, many) }),
    });
  }

  // The bird: only the frames of its flight to the east and the west are drawn.
  let bird: BirdData | undefined;
  const flight = summary.bird ? birdFlight(atlas, source.birdMetadata) : undefined;
  if (flight !== undefined) {
    figureFolders.set(BIRD_ID, BIRD_FOLDER);
    const key = keyIn(BIRD_ID, BIRD_FOLDER);
    bird = {
      size: flight.size,
      flying: { east: flight.east.map(key), west: flight.west.map(key) },
    };
  }

  const images = new Map<string, string>();
  const keys = new Set<string>();
  for (const map of maps.values()) {
    for (const draw of [...map.ground, ...map.objects]) {
      keys.add(draw.image.key);
      // The pictures of the frames of a tile animation (GAME-35).
      for (const frame of draw.image.animation ?? []) keys.add(frame.key);
    }
  }
  for (const figure of figures) {
    for (const key of Object.values(figure.standing)) keys.add(key);
    for (const list of Object.values(figure.walk)) for (const key of list) keys.add(key);
    for (const list of Object.values(figure.wave ?? {})) for (const key of list) keys.add(key);
  }
  for (const key of [...(bird?.flying.east ?? []), ...(bird?.flying.west ?? [])]) keys.add(key);
  const atlases: AtlasPictures = { pages: new Map(), frames: new Map() };
  for (const page of atlas?.atlases ?? []) {
    atlases.pages.set(atlasTextureKey(page.file), source.resolveAsset(page.file));
  }
  for (const key of keys) {
    const path = assetPathOf(key, figureFolders);
    if (path === undefined) continue;
    const packed = atlas?.pictures[path];
    if (packed === undefined) {
      images.set(key, source.resolveAsset(path));
      continue;
    }
    const { atlas: file, ...rectangle } = packed;
    atlases.frames.set(key, { texture: atlasTextureKey(file), ...rectangle });
  }
  // A packed page that no picture of the world uses is not loaded.
  const used = new Set([...atlases.frames.values()].map((frame) => frame.texture));
  for (const texture of atlases.pages.keys()) if (!used.has(texture)) atlases.pages.delete(texture);

  return {
    version: summary.version,
    name: summary.name,
    startMap: summary.startMap,
    tileSize: { width: summary.tileWidth, height: summary.tileHeight },
    maps,
    figures,
    ...(bird === undefined ? {} : { bird }),
    loading: {
      frames: summary.loading.frames.map((frame) => ({
        url: source.resolveAsset(frame.file),
        duration: frame.duration,
      })),
      ...(summary.loading.still ? { still: source.resolveAsset(WORLD_LOADING_STILL) } : {}),
    },
    images,
    atlases,
    audio: new Map(
      [...maps.values()]
        .flatMap((map) => [
          ...(map.music === undefined ? [] : [map.music.file]),
          ...map.sounds.map((sound) => sound.file),
          ...map.collectibles.flatMap((item) =>
            item.collectible?.sound === undefined ? [] : [item.collectible.sound.file],
          ),
        ])
        .map((name) => [name, source.resolveAsset(`${WORLD_AUDIO_DIR}${name}`)]),
    ),
    collected: new Set(summary.collected.map((item) => `${item.map}/${item.object}`)),
    actions: new Map(summary.actions.map((item) => [`${item.map}/${item.object}`, item.action])),
    npcs: new Map(summary.npcs.map((item) => [`${item.map}/${item.name}`, item])),
    dialogues: new Map(summary.dialogues.map((item) => [item.id, item.name])),
    greetings: new Map(
      summary.greetings.map((item) => [`${item.map}/${item.object}`, item.greeting]),
    ),
    showIndicator: new Map(
      summary.indicators.map((item) => [`${item.map}/${item.object}`, item.showIndicator]),
    ),
  };
}
