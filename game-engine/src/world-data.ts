// Common preparation for production and preview adapters: validated public data becomes the plain data the scene
// draws. Transport and the mapping from asset paths to URLs belong to the host.
import {
  publicWorldSchema,
  worldAtlasIndexSchema,
  WORLD_DIRECTIONS,
  WORLD_AUDIO_DIR,
  WORLD_FLYER_SOUND,
  WORLD_LOADING_SOUND,
  WORLD_LOADING_STILL,
  type PublicNpc,
  type PublicWorld,
  type WorldFigureBody,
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
  /** The shape of the body and the offset of the shadow, as the package names them (format version 4, MAP-34). */
  body?: WorldFigureBody;
  shadow?: { offsetX: number; offsetY: number };
  /** The wave an NPC plays while it stands (format version 3), when the figure has one. */
  wave?: Record<Direction, string[]>;
}

/**
 * A flyer of the world (format version 4, GAME-32): the frames of its flight to the east and to the west as texture
 * keys. A still flyer has one frame per direction; a direction it does not fly has none.
 */
export interface FlyerData {
  /** The canvas of every frame, in pixels. */
  size: { width: number; height: number };
  flying: { east: string[]; west: string[] };
  /** How it flies (story 6.4o): straight across the view, or along the map's grid axis. */
  path: "level" | "grid";
  /** The key of its sound in `LoadedWorld.audio` (story 6.4s): its `sound.mp3`; none for a silent flyer. */
  sound?: string;
  /** How far its sound carries, in tiles (story 6.4s). */
  soundRadius: number;
  /** How loud its sound is at the flyer, 0 to 1. */
  soundVolume: number;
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
  /** The flyers of the world; without one there are no flyers. */
  flyers: FlyerData[];
  /** The loading animation of the world (MAP-29, GAME-50), as URLs: the frames in order; the still image is missing when the world has none. */
  loading: {
    frames: { url: string; duration: number }[];
    still?: string;
    /** The key of the loading sound in `audio` (MAP-38, GAME-56); missing when the world has none. */
    sound?: string;
  };
  /** Every image the world draws that is not packed into an atlas (a sheet tileset, a picture larger than a page), by its texture key, with its URL. */
  images: Map<string, string>;
  /** The atlases the pictures are drawn from (MAP-30). */
  atlases: AtlasPictures;
  /** The URL of every MP3 the maps name (their sounds and music, GAME-48), by its name in `audio/`. */
  audio: Map<string, string>;
  /** The collectibles the guest has picked up, as `<map id>/<object name>`; they are not drawn (GAME-47). */
  collected: Set<string>;
  /**
   * The collectibles of quests the guest has not reached, as `<map id>/<object name>`: they are not drawn and cannot be
   * picked up until a start talk or a completed stage shows them (QST-06). The game removes a key when it is shown.
   */
  hidden: Set<string>;
  /** The actions the admin assigned to clickable objects, by `<map id>/<object name>` (MAP-15). */
  actions: Map<string, WorldObjectAction>;
  /** The NPCs whose action is a dialogue, by `<map id>/<NPC name>` (MAP-21, CNT-09): figure name, greeting and portrait. */
  npcs: Map<string, PublicNpc>;
  /** The figure names of the dialogues by their ids; they name the objects and NPCs that show one (GAME-40). */
  dialogues: Map<string, string>;
  /** The greetings of the clickable objects that show a dialogue, by `<map id>/<object name>` (GAME-37, CNT-09). */
  greetings: Map<string, string>;
  /**
   * The `showIndicator` the admin set for objects, NPCs and portals, by `<map id>/<name>`; one that is not listed shows its edge
   * indicator and label (GAME-26, GAME-41).
   */
  showIndicator: Map<string, boolean>;
}

/** Inputs already loaded by a host adapter; the same path prepares authenticated and local packages. */
export interface WorldSource {
  summary: unknown;
  maps: ReadonlyMap<string, unknown>;
  /** The atlas index of the world (`atlas/v<n>/index.json`, MAP-30): the figures' and the flyers' frame lists and the packed pictures. */
  atlas: unknown;
  resolveAsset: (path: string) => string;
}

/** The texture key prefix of a flyer's frames, `$flyer/<name>`: a figure id is a valid id, so it cannot clash with one. */
const flyerId = (name: string): string => `$flyer/${name}`;
/** The key of a flyer's sound among the audio files: its path in the package (a name in `audio/` has no slash, so no clash). */
const flyerSoundId = (name: string): string => `${FLYER_FOLDER}/${name}/${WORLD_FLYER_SOUND}`;
/** The folder of the flyers in the package. */
const FLYER_FOLDER = "ambient/flyers";

/** The texture key of an atlas page, by its path in the import. */
export function atlasTextureKey(file: string): string {
  return `atlas:${file}`;
}

/** The texture key of a frame by its path in the package, for the figure (or the flyer) whose frames lie in `folder`. */
function keyIn(owner: string, folder: string): (path: string) => string {
  return (path) => {
    if (!path.startsWith(`${folder}/`)) throw new Error(`The frame ${path} is outside ${folder}`);
    return `frame:${owner}:${path.slice(folder.length + 1)}`;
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
    maps.set(id, parseMap(id, source.maps.get(id)));
  }

  const atlas = worldAtlasIndexSchema.parse(source.atlas);
  // The folder of the frames of each figure and of the flyers, as the path in the package.
  const figureFolders = new Map<string, string>();
  const figures: FigureData[] = [];
  for (const figure of summary.figures) {
    const folder = figure.metadata.includes("/")
      ? `avatar/${figure.metadata.slice(0, figure.metadata.lastIndexOf("/"))}`
      : "avatar";
    figureFolders.set(figure.id, folder);
    const frames = atlas.figures[figure.id];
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
      ...(figure.body === undefined ? {} : { body: figure.body }),
      ...(figure.shadow === undefined ? {} : { shadow: figure.shadow }),
      size: frames.size,
      standing: byDirection(frames.standing, key),
      walk: byDirection(frames.walk, many),
      ...(frames.wave === undefined ? {} : { wave: byDirection(frames.wave, many) }),
    });
  }

  // The flyers: only the frames of the flight to the east and the west are drawn.
  const flyers: FlyerData[] = [];
  if (summary.flyers) {
    for (const [name, frames] of Object.entries(atlas.flyers).sort(([a], [b]) =>
      a < b ? -1 : 1,
    )) {
      const folder = `${FLYER_FOLDER}/${name}`;
      figureFolders.set(flyerId(name), folder);
      const key = keyIn(flyerId(name), folder);
      flyers.push({
        size: frames.size,
        flying: { east: frames.east.map(key), west: frames.west.map(key) },
        path: frames.path,
        soundRadius: frames.soundRadius,
        soundVolume: frames.soundVolume,
        ...(frames.sound ? { sound: flyerSoundId(name) } : {}),
      });
    }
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
  for (const flyer of flyers) {
    for (const key of [...flyer.flying.east, ...flyer.flying.west]) keys.add(key);
  }
  const atlases: AtlasPictures = { pages: new Map(), frames: new Map() };
  for (const page of atlas.atlases) {
    atlases.pages.set(atlasTextureKey(page.file), source.resolveAsset(page.file));
  }
  for (const key of keys) {
    const path = assetPathOf(key, figureFolders);
    if (path === undefined) continue;
    const packed = atlas.pictures[path];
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
    flyers,
    loading: {
      frames: summary.loading.frames.map((frame) => ({
        url: source.resolveAsset(frame.file),
        duration: frame.duration,
      })),
      ...(summary.loading.still ? { still: source.resolveAsset(WORLD_LOADING_STILL) } : {}),
      ...(summary.loading.sound ? { sound: WORLD_LOADING_SOUND } : {}),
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
        .map((name): [string, string] => [name, source.resolveAsset(`${WORLD_AUDIO_DIR}${name}`)])
        .concat(
          summary.loading.sound
            ? [[WORLD_LOADING_SOUND, source.resolveAsset(WORLD_LOADING_SOUND)] as [string, string]]
            : [],
          flyers.flatMap((flyer): [string, string][] =>
            flyer.sound === undefined ? [] : [[flyer.sound, source.resolveAsset(flyer.sound)]],
          ),
        ),
    ),
    collected: new Set(summary.collected.map((item) => `${item.map}/${item.object}`)),
    hidden: new Set(summary.hiddenCollectibles.map((item) => `${item.map}/${item.object}`)),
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
