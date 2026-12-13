// The world package (sw-architecture.md 14.4, MAP-16, MAP-17): the format version 4 of `manifest.json`
// and `avatar/figures.json`, the figures' PixelLab metadata, the subset of Tiled's JSON that the platform
// accepts, and the limits of the validator. Shared, so the validator, the JSON Schemas and the admin
// area read the same rules.
import { z } from "zod";
import type { Role } from "./account.ts";
import { doorSheetSchema } from "./waiting.ts";
import { unlockedAchievementSchema } from "./achievements.ts";

/**
 * The format versions the platform reads (14.4, MAP-20, MAP-31, MAP-33). Version 1 was never released and is not read; version 2
 * was read next to version 3 from v3.0.0 on and is dropped in v4.0.0 (epic 6.3); version 3 is replaced by version 4 (epic 6.4,
 * decided 2026-12-02), which is the only version read.
 */
export const WORLD_FORMAT_VERSIONS = [4] as const;
export type WorldFormatVersion = (typeof WORLD_FORMAT_VERSIONS)[number];

export const WORLD_KIND = "zappaloo-world";

/** The limits of a package (14.4). */
export const WORLD_LIMITS = {
  archiveBytes: 40 * 1024 * 1024,
  unpackedBytes: 100 * 1024 * 1024,
  files: 3000,
  jsonBytes: 5 * 1024 * 1024,
  imageBytes: 8 * 1024 * 1024,
  imageSide: 4096,
  /** The largest map, in tiles, along each side. */
  mapSide: 200,
  /** The size of one tile in pixels, width and height separately (isometric tiles are 2:1). */
  tileSide: { min: 8, max: 128 },
  /** A sheet tile may be this many world tiles high (vertical terrain; format version 4, MAP-32). */
  tallTileFactor: 8,
  /** The shadow of a figure may be moved this many map pixels along each axis, either way (format version 4, MAP-34). */
  shadowOffset: 32,
  /** The number of figures a world offers; the extra ones, beyond the first 50, are `npc` (MAP-22, decided 2026-11-29). */
  figuresV3: 100,
  /** The side of one frame of a figure in pixels (its canvas, from PixelLab's `character.size`). */
  figureFrameSide: { min: 8, max: 256 },
  /** The walk frames of one direction of a figure. */
  walkFrames: { min: 1, max: 16 },
  /** The flying frames of one direction of an animated flyer (format version 3). */
  flyFrames: { min: 1, max: 16 },
  /** The size of a picture of a still flyer, at most (format version 4, stories 6.4f.2 and 6.4o); all pictures of one flyer are the same size. */
  stillFlyer: { width: 256, height: 256 },
  /** The frames of one direction of a still flyer that has a folder of frames instead of one picture (story 6.4o). */
  stillFlyerFrames: { min: 1, max: 16 },
  /** The frames of a tile animation and the duration of one frame in milliseconds (format version 3). */
  tileAnimationFrames: { min: 1, max: 32 },
  tileAnimationDuration: { min: 20, max: 10_000 },
  /** The loading animation of a map change (format version 3, MAP-29): PNG frames and a still PNG, 300 × 300 px at most. */
  loading: {
    side: 300,
    /** The still image, at most. */
    bytes: 300 * 1024,
    /** All frames together, at most. */
    framesBytes: 600 * 1024,
    /** All frames together over this size are a warning: the game loads them before the first portal is taken. */
    warnBytes: 300 * 1024,
    frames: 60,
    /** The time one frame is shown, in milliseconds. */
    duration: { min: 20, max: 10_000 },
  },
  /** The side of a collectible set's icon in pixels, at most (format version 3, MAP-25). */
  collectibleIconSide: 64,
  /** The sound of format version 3 (MAP-27, decision 6 of epic 6.2): MP3 files, each and together at most; the radius of a `sound` in tiles (decided 2026-12-01). */
  audio: {
    /** At most 3 MB per file (changed 2026-12-01 at the project owner's request; decision 6 had 2 MB). */
    fileBytes: 3 * 1024 * 1024,
    totalBytes: 15 * 1024 * 1024,
    radius: { min: 1, max: 64 },
    /** A sound's `volume` and a map's `musicVolume`, set in Tiled (decided 2026-12-01): the gain, default 1. */
    volume: { min: 0, max: 1 },
  },
  /** Length of the names: the id of a map, an object, a figure; the label of a figure. */
  idLength: 40,
  labelLength: 30,
  nameLength: 60,
  /** The longest short dialog of an NPC, in characters (MAP-21). */
  /** The longest text of a map object's property (a content id, a table, a page). */
  propertyLength: 60,
} as const;

/** Map ids, object names, figure ids: `a–z 0–9 -`, 1–40 characters (14.4). */
export const WORLD_ID_PATTERN = /^[a-z0-9-]{1,40}$/;

/** The names of files in the package: a PNG name without folders, e.g. `frame_000.png`. */
export const WORLD_PNG_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.png$/;

/**
 * One folder or file name inside a package, as the world file route serves it: letters, digits, `.`, `_` and `-`,
 * starting with a letter or a digit. A name outside this pattern is not served, so the validator refuses it.
 */
export const WORLD_FILE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** The pages a clickable object can open as a built-in overlay (14.2). */
export const WORLD_BUILTIN_PAGES = ["programme", "rsvp", "profile", "seating"] as const;

/** The object types of the map (14.2, 14.4). An untyped point (an `approach` point) is allowed too. */
export const WORLD_OBJECT_TYPES = [
  "spawn",
  "portal",
  "clickable",
  "decoration",
  "seat",
  "wander",
  "border",
  "collision",
  "protected",
] as const;
export type WorldObjectType = (typeof WORLD_OBJECT_TYPES)[number];

/** The values of the object property `specialAnimation` (14.2, MAP-24). */
export const WORLD_SPECIAL_ANIMATIONS = ["cloud", "ring"] as const;
export type WorldSpecialAnimation = (typeof WORLD_SPECIAL_ANIMATIONS)[number];

/** The object types that may carry `specialAnimation` (MAP-24). */
export const WORLD_SPECIAL_ANIMATION_TYPES = ["decoration", "collectible"] as const;

/** The actions a clickable object can carry as preset (14.2). */
export const WORLD_ACTIONS = ["page", "content", "dialog", "minigame"] as const;
export type WorldAction = (typeof WORLD_ACTIONS)[number];

/** The directions of a figure, as PixelLab names them. */
export const WORLD_DIRECTIONS = ["south", "west", "east", "north"] as const;

const idSchema = z.string().regex(WORLD_ID_PATTERN, "1–40 characters of a–z, 0–9 and -");

/** The collectibles of format version 3 (MAP-25): the sets file and the folder of their icons. */
export const WORLD_COLLECTIBLES_FILE = "collectibles/collectibles.json";
export const WORLD_COLLECTIBLES_DIR = "collectibles/";

/** One set of `collectibles.json`: the items of a map belong to it by its id (14.4). `stamps` is not read. */
export const worldCollectibleSetSchema = z.strictObject({
  id: idSchema,
  kind: z.literal("items"),
  label: z.string().trim().min(1).max(WORLD_LIMITS.labelLength),
  /** The path of a PNG in the set's folder, e.g. `collectibles/wedding-rings/icon.png`. */
  icon: z
    .string()
    .regex(
      /^collectibles\/[A-Za-z0-9][A-Za-z0-9._-]*(?:\/[A-Za-z0-9][A-Za-z0-9._-]*)*\.png$/,
      "the path of a PNG below collectibles/",
    ),
});
export type WorldCollectibleSet = z.infer<typeof worldCollectibleSetSchema>;

/** `collectibles/collectibles.json`: the sets of collectibles of the world; a set carries no reward (decision 5, epic 6.2). */
export const worldCollectiblesSchema = z.strictObject({
  $schema: z.string().optional(),
  sets: z.array(worldCollectibleSetSchema).min(1),
});
export type WorldCollectibles = z.infer<typeof worldCollectiblesSchema>;

/** `manifest.json`: exactly these fields (14.4). `$schema` only names the schema. */
export const worldManifestSchema = z.strictObject({
  $schema: z.string().optional(),
  kind: z.literal(WORLD_KIND),
  formatVersion: z.literal(4),
  name: z.string().trim().min(1).max(WORLD_LIMITS.nameLength),
  startMap: idSchema,
  tileWidth: z.number().int().min(WORLD_LIMITS.tileSide.min).max(WORLD_LIMITS.tileSide.max),
  tileHeight: z.number().int().min(WORLD_LIMITS.tileSide.min).max(WORLD_LIMITS.tileSide.max),
});
export type WorldManifest = z.infer<typeof worldManifestSchema>;

/** The kinds of figure the avatar editor asks for first (7.3, decided 2026-11-17). */
export const WORLD_FIGURE_TYPES = ["male", "female", "child", "other"] as const;
export type WorldFigureType = (typeof WORLD_FIGURE_TYPES)[number];

/** The tiers of a figure: `tier1` for vip, `tier2` for staff, `tier3` for admin (7.3, decided 2026-11-17). */
export const WORLD_FIGURE_TIERS = ["tier1", "tier2", "tier3"] as const;
/** The tier of the figures that only NPCs use (format version 3, story 6g): no role and no companion chooses it. */
export const WORLD_NPC_TIER = "npc";
/** The bodies a figure can have (format version 4): `humanoid` is the default. */
export const WORLD_FIGURE_BODIES = ["humanoid", "quadruped"] as const;
export type WorldFigureBody = (typeof WORLD_FIGURE_BODIES)[number];

/** Every tier a figure can have in the newest format version: the tier of a role, or `npc`. */
export const WORLD_FIGURE_TIERS_V3 = [...WORLD_FIGURE_TIERS, WORLD_NPC_TIER] as const;
export type WorldFigureTier = (typeof WORLD_FIGURE_TIERS_V3)[number];

/** The tier each role may choose from; exact, not cumulative (7.3). */
export const WORLD_ROLE_TIERS = { vip: "tier1", staff: "tier2", admin: "tier3" } as const;

/**
 * One figure of `avatar/figures.json`: an id, an optional label, the kind, the mandatory tier and its PixelLab metadata,
 * and the optional `wave`, the name of an animation of the metadata that an NPC plays while it stands (14.4).
 */
export const worldFigureV3Schema = z.strictObject({
  id: idSchema,
  label: z.string().trim().min(1).max(WORLD_LIMITS.labelLength).optional(),
  /** The kind the editor asks for first. `other` is a kind of its own, so every figure names one. */
  type: z.enum(WORLD_FIGURE_TYPES),
  /** Who may choose the figure: `tier1` vip, `tier2` staff, `tier3` admin; `npc` for the figures only NPCs use. */
  tier: z.enum(WORLD_FIGURE_TIERS_V3),
  /** The metadata file, relative to `avatar/figures.json`, e.g. `wedding-guest/metadata.json`. */
  metadata: z
    .string()
    .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}\.json$/, "the path of a JSON file in avatar/"),
  /** The shape of the body, which the shadow follows (format version 4, MAP-34): a quadruped has a longer shadow. */
  body: z.enum(WORLD_FIGURE_BODIES).optional(),
  /** Moves the shadow from the feet, in whole map pixels, the same in every direction (format version 4, MAP-34). */
  shadow: z
    .strictObject({
      offsetX: z.number().int().min(-WORLD_LIMITS.shadowOffset).max(WORLD_LIMITS.shadowOffset),
      offsetY: z.number().int().min(-WORLD_LIMITS.shadowOffset).max(WORLD_LIMITS.shadowOffset),
    })
    .optional(),
  /** The animation of the metadata an NPC waves with, e.g. `waving`. */
  wave: z
    .string()
    .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/, "the name of an animation of the metadata")
    .optional(),
});
export type WorldFigure = z.infer<typeof worldFigureV3Schema>;

/** `avatar/figures.json`: the complete figures a guest can choose from (14.4, 7.3). */
export const worldFiguresV3Schema = z.strictObject({
  $schema: z.string().optional(),
  figures: z.array(worldFigureV3Schema).min(1).max(WORLD_LIMITS.figuresV3),
});
export type WorldFigures = z.infer<typeof worldFiguresV3Schema>;

/** An animation of a figure's metadata: the frames of each of the four directions. */
export const pixelLabDirectionsSchema = z.object({
  south: z.array(z.string()),
  west: z.array(z.string()),
  east: z.array(z.string()),
  north: z.array(z.string()),
});

/**
 * The PixelLab metadata of a figure (`metadata.json`). Only the fields the platform uses are named; all
 * other fields are ignored, which is the one exception to the rule that unknown fields are refused
 * (14.4). The first entry of `states` is the figure.
 */
export const pixelLabMetadataSchema = z.looseObject({
  states: z
    .array(
      z.looseObject({
        character: z.looseObject({
          size: z.looseObject({ width: z.number().int(), height: z.number().int() }),
        }),
        frames: z.looseObject({
          rotations: z.looseObject({
            south: z.string(),
            west: z.string(),
            east: z.string(),
            north: z.string(),
          }),
          animations: z.looseObject({
            walking: z.looseObject({
              south: z.array(z.string()),
              west: z.array(z.string()),
              east: z.array(z.string()),
              north: z.array(z.string()),
            }),
          }),
        }),
      }),
    )
    .min(1),
});
export type PixelLabMetadata = z.infer<typeof pixelLabMetadataSchema>;

/**
 * The PixelLab metadata of an animated flyer (`ambient/flyers/<name>/metadata.json`, GAME-32): the file structure of a
 * figure, with the animation `flying` instead of `walking`. A flight goes to the left or to the right, so `east` and
 * `west` are needed; `south` and `north` may be there and are checked when they are.
 */
export const pixelLabFlyerSchema = z.looseObject({
  states: z
    .array(
      z.looseObject({
        character: z.looseObject({
          size: z.looseObject({ width: z.number().int(), height: z.number().int() }),
        }),
        frames: z.looseObject({
          rotations: z.looseObject({
            south: z.string(),
            west: z.string(),
            east: z.string(),
            north: z.string(),
          }),
          animations: z.looseObject({
            flying: z.looseObject({
              west: z.array(z.string()),
              east: z.array(z.string()),
              south: z.array(z.string()).optional(),
              north: z.array(z.string()).optional(),
            }),
          }),
        }),
      }),
    )
    .min(1),
});
export type PixelLabFlyer = z.infer<typeof pixelLabFlyerSchema>;

/** The map properties that switch an effect off (format version 3, GAME-34); each is on unless set to `false`. The switch `fog` went in story 6.4q (GAME-33 withdrawn). */
export const WORLD_MAP_SWITCHES = ["clouds", "flyers"] as const;
export type WorldMapSwitch = (typeof WORLD_MAP_SWITCHES)[number];

/**
 * The optional layer property `cloudbank` of a tile layer (format version 4, MAP-35, GAME-54): `foot` marks a layer of
 * front cliffs (clouds along the foot of its tiles), `top` a layer of rear cliffs (clouds along their top), `clear` a
 * layer whose tiles mark cells that stay free of clouds (ground or a cliff in front of a cliff with a bank).
 */
export const WORLD_CLOUDBANK_PROPERTY = "cloudbank";
export const WORLD_CLOUDBANK_VALUES = ["foot", "top", "clear"] as const;
export type WorldCloudBank = (typeof WORLD_CLOUDBANK_VALUES)[number];

/**
 * The optional layer property `role` of a tile layer (MAP-37): `ground` marks the layer figures walk on; `face` marks
 * a layer after it whose tall tiles are the faces of cliffs that stand on a level, sorted into the pass of the next
 * object layer (decision 24 of epic 6.4).
 */
export const WORLD_LAYER_ROLE_PROPERTY = "role";
export const WORLD_LAYER_ROLES = ["ground", "face"] as const;
export type WorldLayerRole = (typeof WORLD_LAYER_ROLES)[number];

/** The folder of the flyers in a package of format version 4 (14.4): one subfolder per flyer, `ambient/flyers/<name>/`. */
export const WORLD_FLYER_FOLDER = "ambient/flyers/";
/** The metadata file of an animated flyer, in its folder. */
export const WORLD_FLYER_METADATA = "metadata.json";
/** The pictures of a still flyer, in its folder, one per direction it flies. */
export const WORLD_FLYER_STILLS = { east: "east.png", west: "west.png" } as const;
/** The folders of the frames of a still flyer, in its folder, in place of a picture: `east/0.png`, `east/1.png`, … (story 6.4o). */
export const WORLD_FLYER_STILL_FOLDERS = { east: "east/", west: "west/" } as const;
/** The name of a frame of a still flyer in its direction's folder: a number from 0 up and `.png`. */
export const WORLD_FLYER_FRAME_PATTERN = /^(0|[1-9][0-9]{0,2})\.png$/;
/** The optional sound of a flyer, in its folder (story 6.4s): an MP3 that plays, fading with the distance, while the flyer is in flight. */
export const WORLD_FLYER_SOUND = "sound.mp3";
/** The optional file of a flyer, in its folder: how it flies (story 6.4o). */
export const WORLD_FLYER_FILE = "flyer.json";

/** How a flyer flies: along the screen (`level`, the default) or along the grid axis of the map that runs downward in its direction (`grid`). */
export const WORLD_FLYER_PATHS = ["level", "grid"] as const;
export type WorldFlyerPath = (typeof WORLD_FLYER_PATHS)[number];

/** How far a flyer's sound carries when `flyer.json` gives no `radius`, in tiles on the ground (story 6.4s). */
export const WORLD_FLYER_SOUND_RADIUS = 10;

/**
 * `ambient/flyers/<name>/flyer.json` (stories 6.4o and 6.4s): how an animated or a still flyer flies (`path`, default
 * `level`) and how its sound plays: how far it carries (`radius` in tiles, default 10) and how loud it is at the flyer
 * (`volume` from 0 to 1, default 1), both as a `sound` object's.
 */
export const worldFlyerSchema = z.strictObject({
  $schema: z.string().optional(),
  path: z.enum(WORLD_FLYER_PATHS).optional(),
  radius: z
    .number()
    .min(WORLD_LIMITS.audio.radius.min)
    .max(WORLD_LIMITS.audio.radius.max)
    .optional(),
  volume: z
    .number()
    .min(WORLD_LIMITS.audio.volume.min)
    .max(WORLD_LIMITS.audio.volume.max)
    .optional(),
});
export type WorldFlyer = z.infer<typeof worldFlyerSchema>;

/** The loading animation (a PNG per frame and a JSON with the delays) and its still image in a package of format version 3 (14.4, MAP-29). */
export const WORLD_LOADING_ANIMATION = "loading/animation.json";
export const WORLD_LOADING_FRAMES_DIR = "loading/frames/";
export const WORLD_LOADING_STILL = "loading/still.png";
/** The optional sound of the loading screen (MAP-38, GAME-56): an MP3, counted in the total of the sound of MAP-27. */
export const WORLD_LOADING_SOUND = "loading/sound.mp3";

/** The folder of the sound files of format version 3 (14.4, MAP-27): MP3s, no sub-folders. */
export const WORLD_AUDIO_DIR = "audio/";

/** The name of a sound file in `audio/`, as a `sound` object's `file` and the map property `music` name it. */
export const WORLD_AUDIO_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.mp3$/;

/** One frame of `loading/animation.json`: a PNG in `loading/frames/` and the time it is shown. */
export const worldLoadingFrameSchema = z.strictObject({
  file: z
    .string()
    .regex(WORLD_FILE_SEGMENT, "a file name of letters, digits, . _ and -")
    .endsWith(".png", "a PNG file"),
  duration: z
    .number()
    .int()
    .min(WORLD_LIMITS.loading.duration.min)
    .max(WORLD_LIMITS.loading.duration.max),
});

/** `loading/animation.json`: the frames of the loading animation, in the order they are shown; the animation is endless. */
export const worldLoadingAnimationSchema = z.strictObject({
  $schema: z.string().optional(),
  frames: z.array(worldLoadingFrameSchema).min(1).max(WORLD_LIMITS.loading.frames),
});
export type WorldLoadingAnimation = z.infer<typeof worldLoadingAnimationSchema>;

/**
 * The loading animation as the public world and the preview say it (MAP-29): the frames in order, each with the
 * package path of its PNG, and whether the world has a still image. The package was validated, so an unreadable file
 * is only possible for a world that was changed on disk; it counts as no animation.
 */
export function loadingSummary(
  animation: string | undefined,
  still: boolean,
  sound = false,
): { frames: { file: string; duration: number }[]; still: boolean; sound: boolean } {
  let frames: { file: string; duration: number }[] = [];
  if (animation !== undefined) {
    try {
      const parsed = worldLoadingAnimationSchema.safeParse(JSON.parse(animation));
      if (parsed.success) {
        frames = parsed.data.frames.map((frame) => ({
          file: `${WORLD_LOADING_FRAMES_DIR}${frame.file}`,
          duration: frame.duration,
        }));
      }
    } catch {
      // No animation.
    }
  }
  return { frames, still, sound };
}

/**
 * The stored choice of a guest's figure (AVA-02, 7.3): `{ "figure": "<id>" }`. An id that the active
 * world no longer has falls back to its first figure.
 */
export const avatarConfigSchema = z.strictObject({
  figure: idSchema,
});
export type AvatarConfig = z.infer<typeof avatarConfigSchema>;

/** `door/door.json` is the door scene of the waiting page (10.4), the same schema as in the platform. */
export { doorSheetSchema };

// --- Tiled JSON, the subset that 14.4 accepts. Other fields of Tiled's files are ignored. ---

const tiledPropertySchema = z.looseObject({
  name: z.string(),
  type: z.string().optional(),
  value: z.unknown(),
});
export type TiledProperty = z.infer<typeof tiledPropertySchema>;

const tiledPointSchema = z.strictObject({ x: z.number(), y: z.number() });

const tiledObjectSchema = z.looseObject({
  id: z.number().int().nonnegative(),
  /** The name of the object (unique among its typed objects, 14.4). */
  name: z.string().optional(),
  /** The type of the object (Tiled 1.10 and later). */
  type: z.string().optional(),
  /** The type of the object (Tiled 1.9). */
  class: z.string().optional(),
  x: z.number(),
  y: z.number(),
  width: z.number().nonnegative().optional(),
  height: z.number().nonnegative().optional(),
  rotation: z.number().optional(),
  visible: z.boolean().optional(),
  /** A point object (Tiled's "point" shape). */
  point: z.boolean().optional(),
  /** An ellipse, refused by the platform. */
  ellipse: z.boolean().optional(),
  /** A text object, refused by the platform. */
  text: z.unknown().optional(),
  /** A tile object: the tile's global id. */
  gid: z.number().int().nonnegative().optional(),
  polygon: z.array(tiledPointSchema).optional(),
  polyline: z.array(tiledPointSchema).optional(),
  properties: z.array(tiledPropertySchema).optional(),
});
export type TiledObject = z.infer<typeof tiledObjectSchema>;

const tiledObjectLayerBase = {
  id: z.number().int().optional(),
  name: z.string(),
  visible: z.boolean().optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  offsetx: z.number().optional(),
  offsety: z.number().optional(),
  opacity: z.number().min(0).max(1).optional(),
  tintcolor: z.string().optional(),
  parallaxx: z.number().optional(),
  parallaxy: z.number().optional(),
  blendmode: z.string().optional(),
  properties: z.array(tiledPropertySchema).optional(),
};

export const tiledTileLayerSchema = z.looseObject({
  ...tiledObjectLayerBase,
  type: z.literal("tilelayer"),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  repeatx: z.boolean().optional(),
  repeaty: z.boolean().optional(),
  /** The tile ids: an array (encoding "csv") or Base64 text (encoding "base64"). */
  data: z.union([z.array(z.number().int().nonnegative()), z.string()]),
  encoding: z.enum(["csv", "base64"]).optional(),
  compression: z.string().optional(),
});
export type TiledTileLayer = z.infer<typeof tiledTileLayerSchema>;

export const tiledObjectLayerSchema = z.looseObject({
  ...tiledObjectLayerBase,
  type: z.literal("objectgroup"),
  draworder: z.enum(["topdown", "index"]).optional(),
  objects: z.array(tiledObjectSchema),
});
export type TiledObjectLayer = z.infer<typeof tiledObjectLayerSchema>;

/** A tile of an image-collection tileset: its image and, optionally, collision and trigger guides. */
export const tiledTileSchema = z.looseObject({
  id: z.number().int().nonnegative(),
  image: z.string().optional(),
  imagewidth: z.number().int().positive().optional(),
  imageheight: z.number().int().positive().optional(),
  animation: z
    .array(
      z.strictObject({
        tileid: z.number().int().nonnegative(),
        duration: z.number().int().positive(),
      }),
    )
    .optional(),
  objectgroup: z
    .looseObject({
      type: z.literal("objectgroup").optional(),
      objects: z.array(tiledObjectSchema),
    })
    .optional(),
});
export type TiledTile = z.infer<typeof tiledTileSchema>;

export const tiledTilesetSchema = z.looseObject({
  firstgid: z.number().int().positive(),
  name: z.string(),
  /** The image of a sheet tileset; an image-collection tileset has none and lists its `tiles`. */
  image: z.string().optional(),
  imagewidth: z.number().int().positive().optional(),
  imageheight: z.number().int().positive().optional(),
  margin: z.number().int().nonnegative().optional(),
  spacing: z.number().int().nonnegative().optional(),
  tilewidth: z.number().int().positive(),
  tileheight: z.number().int().positive(),
  tilecount: z.number().int().positive().optional(),
  columns: z.number().int().nonnegative().optional(),
  /** The tiles of an image-collection tileset, each with its own image. */
  tiles: z.array(tiledTileSchema).optional(),
  /** An external tileset file, refused: tilesets are embedded in the map. */
  source: z.string().optional(),
  tileoffset: z.looseObject({ x: z.number(), y: z.number() }).optional(),
  objectalignment: z
    .enum([
      "topleft",
      "top",
      "topright",
      "left",
      "center",
      "right",
      "bottomleft",
      "bottom",
      "bottomright",
    ])
    .optional(),
});
export type TiledTileset = z.infer<typeof tiledTilesetSchema>;

/** A layer of a map: tile layers, object layers, and group layers, which hold layers of their own. */
export type TiledLayer =
  | TiledTileLayer
  | TiledObjectLayer
  | (z.infer<typeof tiledGroupLayerBase> & { layers: TiledLayer[] });

const tiledGroupLayerBase = z.looseObject({
  id: z.number().int().optional(),
  type: z.literal("group"),
  name: z.string(),
  visible: z.boolean().optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  offsetx: z.number().optional(),
  offsety: z.number().optional(),
  opacity: z.number().min(0).max(1).optional(),
  tintcolor: z.string().optional(),
  parallaxx: z.number().optional(),
  parallaxy: z.number().optional(),
  blendmode: z.string().optional(),
  properties: z.array(tiledPropertySchema).optional(),
});

export const tiledLayerSchema: z.ZodType<TiledLayer> = z.lazy(() =>
  z.union([
    tiledTileLayerSchema,
    tiledObjectLayerSchema,
    tiledGroupLayerBase.extend({ layers: z.array(tiledLayerSchema) }),
  ]),
);

/** A Tiled map as the platform reads it: isometric, finite, embedded tilesets, nested layers. */
export const tiledMapSchema = z.looseObject({
  type: z.literal("map").optional(),
  orientation: z.literal("isometric"),
  infinite: z.boolean().optional(),
  width: z.number().int().min(1).max(WORLD_LIMITS.mapSide),
  height: z.number().int().min(1).max(WORLD_LIMITS.mapSide),
  tilewidth: z.number().int().positive(),
  tileheight: z.number().int().positive(),
  renderorder: z.enum(["right-down", "right-up", "left-down", "left-up"]).optional(),
  parallaxoriginx: z.number().optional(),
  parallaxoriginy: z.number().optional(),
  layers: z.array(tiledLayerSchema),
  tilesets: z.array(tiledTilesetSchema),
  properties: z.array(tiledPropertySchema).optional(),
});
export type TiledMap = z.infer<typeof tiledMapSchema>;

// --- The API of the world (sw-architecture.md 14.4): the admin importer and the served world. ---

/** One finding of an import: a refusal lists every finding, the warnings come with an accepted world. */
export const worldFindingSchema = z.object({
  file: z.string(),
  object: z.string().optional(),
  code: z.string(),
  severity: z.enum(["error", "warning"]),
  detail: z.string(),
});
export type WorldFindingDto = z.infer<typeof worldFindingSchema>;

/** One map of the active world: its id, and how many clickable objects and portals it has (14.4). */
export const worldMapSummarySchema = z.object({
  id: z.string(),
  /** The name the admin area shows (the map property `name`); without it, the id is shown. */
  name: z.string().optional(),
  clickable: z.number().int().nonnegative(),
  portals: z.number().int().nonnegative(),
});
export type WorldMapSummary = z.infer<typeof worldMapSummarySchema>;

/** The active world as the admin area shows it (MAP-05). */
export const worldActiveSchema = z.object({
  importId: z.string(),
  name: z.string(),
  formatVersion: z.number().int().positive(),
  /** ISO date-time of the import. */
  importedAt: z.string(),
  startMap: z.string(),
  tileWidth: z.number().int(),
  tileHeight: z.number().int(),
  maps: z.array(worldMapSummarySchema),
  figures: z.number().int().nonnegative(),
  hasDoor: z.boolean(),
  /** The warnings of the import (MAP-08): presets that point to nothing, minigame presets. */
  warnings: z.array(worldFindingSchema),
});
export type WorldActive = z.infer<typeof worldActiveSchema>;

/** `GET /api/admin/world` (MAP-05, MAP-09). */
export const worldStatusSchema = z.object({
  /** Whether guests may enter the world (MAP-19). */
  guestAccess: z.boolean(),
  /** The id of the dialogue that opens once on the first entry (GAME-17); null: no welcome. */
  welcomeDialogue: z.string().nullable(),
  active: worldActiveSchema.nullable(),
  previous: z.object({ name: z.string(), importedAt: z.string() }).nullable(),
});
export type WorldStatus = z.infer<typeof worldStatusSchema>;

/** `PUT /api/admin/world/guest-access` (MAP-19). */
export const worldGuestAccessRequestSchema = z.strictObject({ enabled: z.boolean() });

/** `PUT /api/admin/world/welcome-dialogue` (GAME-17): the dialogue's id, or null for no welcome. */
export const worldWelcomeRequestSchema = z.strictObject({ dialogue: z.string().min(1).nullable() });

// --- The actions of clickable objects (sw-architecture.md 14.2, GAME-06, MAP-15). ---

/** What activating a clickable object does: the preset of the Tiled file, or the admin's assignment. */
export const worldActionSchema = z.discriminatedUnion("kind", [
  /** A website page as an overlay: `programme`, `rsvp`, `profile` or `p/<slug>`, any content page. */
  z.strictObject({ kind: z.literal("page"), page: z.string().min(1).max(100) }),
  /** A dialogue the guest taps through (CNT-02). */
  z.strictObject({ kind: z.literal("dialog"), dialogId: z.string().min(1).max(100) }),
  /** A minigame (epic 7): a preset of the Tiled file or an assignment of the admin names an imported game (MG-11). */
  z.strictObject({ kind: z.literal("minigame"), minigameId: z.string().min(1).max(100) }),
  /** Nothing happens. */
  z.strictObject({ kind: z.literal("none") }),
]);
export type WorldObjectAction = z.infer<typeof worldActionSchema>;

/** The actions an admin can assign: every kind, the minigame since story 7c (an imported game, MG-11). */
export const worldAssignableActionSchema = worldActionSchema;

/**
 * The preset action of a clickable object, from its Tiled custom properties (14.2): `action` with `page`,
 * `contentId` (a dialogue, or a content page, which is the page `p/<contentId>`) or `minigameId`. Undefined
 * without a valid preset.
 */
export function presetActionOf(
  properties: readonly { name: string; value: unknown }[] | undefined,
): WorldObjectAction | undefined {
  const value = (name: string): string | undefined => {
    const found = properties?.find((property) => property.name === name)?.value;
    return typeof found === "string" && found !== "" ? found : undefined;
  };
  const page = value("page");
  const contentId = value("contentId");
  const minigameId = value("minigameId");
  switch (value("action")) {
    case "page":
      return page === undefined ? undefined : { kind: "page", page };
    case "content":
      // A content page is shown like any website page, in the overlay (decided 2026-11-17).
      return contentId === undefined ? undefined : { kind: "page", page: `p/${contentId}` };
    case "dialog":
      return contentId === undefined ? undefined : { kind: "dialog", dialogId: contentId };
    case "minigame":
      return minigameId === undefined ? undefined : { kind: "minigame", minigameId };
    default:
      return undefined;
  }
}

/** An action the admin assigned to a clickable object of a map; it replaces the preset (MAP-15). */
export const worldActionOverrideSchema = z.strictObject({
  map: z.string(),
  object: z.string(),
  action: worldActionSchema,
});
export type WorldActionOverride = z.infer<typeof worldActionOverrideSchema>;

/** `PUT /api/admin/world/objects/:map/:object`: the action to assign, or null to return to the preset. */
export const worldActionRequestSchema = z.strictObject({
  action: worldAssignableActionSchema.nullable(),
});

/** One clickable object of a map, as the admin's list shows it (MAP-15). */
export const worldClickableSchema = z.object({
  name: z.string(),
  label: z.string().optional(),
  /** An easter egg: it does not sparkle (GAME-08). */
  hidden: z.boolean(),
  /** The preset of the Tiled file, if it has one. */
  preset: worldActionSchema.optional(),
  /** The admin's assignment, if there is one. */
  override: worldActionSchema.optional(),
  /** Whether the effective action points to something that does not exist (a missing page). */
  missing: z.boolean(),
  /** Whether the object shows its edge indicator and its label in the game; on unless the admin turns it off. */
  showIndicator: z.boolean().default(true),
});
export type WorldClickable = z.infer<typeof worldClickableSchema>;

/** One NPC of a map, as the admin's list shows it (MAP-21): its Tiled data and its assignment, like a clickable object. */
export const worldNpcSchema = z.object({
  name: z.string(),
  /** The Tiled `label`, which names the NPC while its action is not a dialogue or a page. */
  label: z.string().optional(),
  /** The preset action of the Tiled file, if it has one. */
  preset: worldActionSchema.optional(),
  /** The admin's assignment, if there is one. */
  override: worldActionSchema.optional(),
  /** Whether the effective action points to something that does not exist. */
  missing: z.boolean(),
  /** Whether the NPC shows its edge indicator and its label in the game; on unless the admin turns it off. */
  showIndicator: z.boolean().default(true),
});
export type WorldNpc = z.infer<typeof worldNpcSchema>;

/** `PUT /api/admin/world/objects/:map/:object/indicator`: whether the object, NPC or portal shows its indicator and label. */
export const worldIndicatorRequestSchema = z.strictObject({ showIndicator: z.boolean() });

/** The setting `showIndicator` of an object, NPC or portal of a map, by the map's id and its Tiled name. */
export const worldIndicatorSettingSchema = z.strictObject({
  map: z.string(),
  object: z.string(),
  showIndicator: z.boolean(),
});
export type WorldIndicatorSetting = z.infer<typeof worldIndicatorSettingSchema>;

/** One portal of a map: its target is read-only (MAP-15); its indicator can be turned off like an object's. */
export const worldPortalSchema = z.object({
  name: z.string(),
  targetMap: z.string().optional(),
  targetSpawn: z.string().optional(),
  /** Whether the portal shows its edge indicator (the arrow) and its label in the game; on unless the admin turns it off. */
  showIndicator: z.boolean().default(true),
});

/** `GET /api/admin/world/objects`: the objects of every map of the active world and what can be assigned. */
export const worldObjectsSchema = z.object({
  /** The id of the start map, which the admin's list marks with a star. */
  startMap: z.string(),
  maps: z.array(
    z.object({
      id: z.string(),
      name: z.string().optional(),
      clickables: z.array(worldClickableSchema),
      /** The NPCs of the map (format version 3, MAP-21). */
      npcs: z.array(worldNpcSchema).default([]),
      portals: z.array(worldPortalSchema),
    }),
  ),
  /** The pages that can be shown as an overlay: `programme`, `rsvp`, `profile` and `p/<slug>` of every content page. */
  pages: z.array(z.string()),
  /** The ids of the dialogues the admin made (CNT-02). */
  dialogues: z.array(z.string()),
  /** The imported minigames an action can point to (MG-17), inactive ones included. */
  minigames: z.array(z.object({ id: z.string(), name: z.string() })).default([]),
});
export type WorldObjects = z.infer<typeof worldObjectsSchema>;

/** What the game knows of an NPC whose action is a dialogue (GAME-37): the dialogue's figure name and greeting, and its portrait. */
export const publicNpcSchema = z.object({
  map: z.string(),
  name: z.string(),
  title: z.string().optional(),
  dialog: z.string().optional(),
  /** The address of the portrait of the NPC's dialogue, when its action is a dialogue that has one (CNT-08). */
  portrait: z.string().optional(),
});
export type PublicNpc = z.infer<typeof publicNpcSchema>;

/** A collectible the signed-in guest has picked up: the map id and the object name are its key (GAME-47). */
export const worldCollectedSchema = z.object({ map: z.string(), object: z.string() });
export type WorldCollected = z.infer<typeof worldCollectedSchema>;

/**
 * What an NPC shows the guest now, sent when a find or a talk changed it (QST-04): `action` is the assignment that
 * applies (a quest's dialogue, or the admin's own), null where the map's preset applies, and `npc` the texts of the
 * dialogue the NPC then shows (null: none). The game replaces what it knows of the NPC without a reload.
 */
export const npcDialogueChangeSchema = z.object({
  map: z.string(),
  name: z.string(),
  action: worldActionSchema.nullable(),
  npc: publicNpcSchema.nullable(),
});
export type NpcDialogueChange = z.infer<typeof npcDialogueChangeSchema>;

/**
 * What a find or a talk changed in the guest's quests (QST-04, QST-06): the collectibles that are now shown (the game
 * adds them to the running map without an effect) and the NPCs whose dialogue changed. Usually none of either.
 */
export const questChangesSchema = z.object({
  shown: z.array(worldCollectedSchema).default([]),
  npcs: z.array(npcDialogueChangeSchema).default([]),
});
export type QuestChanges = z.infer<typeof questChangesSchema>;

/**
 * The quest of a picked item for the toast of a set left out of the discoveries (GAME-60, MAP-42): its title and icon
 * and the tasks of its current stage after the find.
 */
export const collectQuestSchema = z.object({
  id: z.string(),
  title: z.string(),
  /** The address of the quest's uploaded icon (QST-09); null without one. */
  icon: z.string().nullable(),
  tasksDone: z.number().int().nonnegative(),
  tasks: z.number().int().nonnegative(),
  /** Whether the find completed the quest, or the quest was complete before. */
  complete: z.boolean(),
});
export type CollectQuest = z.infer<typeof collectQuestSchema>;

/**
 * The set of a picked item for the pickup toast (GAME-60): its title (the admin's, else the package's label, MAP-40)
 * and the guest's finds of it after this find out of all its items. `shown` is false for a set left out of the
 * discoveries (MAP-42): then `quest` is the quest the item belongs to (QST-06) with its progress, and the toast shows
 * that; without a quest (null) the toast shows the set's title and no counts (`found` and `total` stay correct).
 */
export const collectSetSchema = z.object({
  id: z.string(),
  label: z.string(),
  found: z.number().int().nonnegative(),
  total: z.number().int().positive(),
  /** The address of the set's uploaded icon (MAP-39); null without one. */
  icon: z.string().nullable(),
  shown: z.boolean(),
  quest: collectQuestSchema.nullable(),
});
export type CollectSet = z.infer<typeof collectSetSchema>;

/**
 * `POST /api/world/collectibles/<map>/<object>`: the achievements this find unlocked, usually none, and what it
 * changed in the guest's quests (QST-04, QST-06): a find can complete a stage.
 */
export const collectResponseSchema = questChangesSchema.extend({
  unlocked: z.array(unlockedAchievementSchema),
  /** The set of the picked item for the pickup toast (GAME-60): the guest's finds of it after this find, of all its items. */
  set: collectSetSchema,
});
export type CollectResponse = z.infer<typeof collectResponseSchema>;

/**
 * `POST /api/world/npcs/<map>/<name>/talk`: what the talk changed (story 6.4a, 6.4c) and the achievements it unlocked
 * by completing a quest (QST-05, story 6.4d.3), usually none.
 */
export const talkResponseSchema = questChangesSchema.extend({
  unlocked: z.array(unlockedAchievementSchema).default([]),
});
export type TalkResponse = z.infer<typeof talkResponseSchema>;

/**
 * `GET /api/admin/world/collectibles`: the sets of the active world and, per guest with at least one find, how many
 * items of each set the guest has found (MAP-26). Finds of items that are no longer in the world are not counted.
 */
export const worldCollectiblesAdminSchema = z.object({
  sets: z.array(
    z.object({
      id: z.string(),
      /** The title shown everywhere: the admin's title (MAP-40), else the package's label. */
      label: z.string(),
      /** The label of the world package, the placeholder of the title field. */
      packageLabel: z.string(),
      /** The admin's title, null for the package's label (MAP-40). */
      title: z.string().nullable(),
      /** The admin's hint for the discovery log, null without one (MAP-41). */
      hint: z.string().nullable(),
      /** Whether the set is in the discoveries (MAP-42); default true. */
      shown: z.boolean(),
      total: z.number().int(),
      /** The address of the set's icon, null when the package has none (story 6.2j). */
      icon: z.string().nullable(),
      /** The address of the icon the admin uploaded for the discovery log (MAP-39); null without one. */
      logIcon: z.string().nullable(),
    }),
  ),
  guests: z.array(
    z.object({
      userId: z.number().int(),
      displayName: z.string(),
      /** Items found, per set id; a set without a find is missing. */
      found: z.record(z.string(), z.number().int()),
    }),
  ),
});
export type WorldCollectiblesAdmin = z.infer<typeof worldCollectiblesAdminSchema>;

/** `GET /api/world`: what a player's browser needs to load the world (MAP-10). `version` is the import id. */
export const publicWorldSchema = z.object({
  version: z.string(),
  name: z.string(),
  startMap: z.string(),
  tileWidth: z.number().int(),
  tileHeight: z.number().int(),
  maps: z.array(z.string()),
  /** The figures a guest can choose; `metadata` is relative to `avatar/`. */
  figures: z.array(worldFigureV3Schema),
  /** The actions the admin assigned to clickable objects; they replace the presets of the maps (MAP-15). */
  actions: z.array(worldActionOverrideSchema).default([]),
  /** The NPCs whose effective action is a dialogue (MAP-21, CNT-09): its figure name, greeting and portrait. */
  npcs: z.array(publicNpcSchema).default([]),
  /** The figure names of the dialogues by their ids: they name the objects and NPCs that show one (GAME-40). */
  dialogues: z.array(z.object({ id: z.string(), name: z.string() })).default([]),
  /**
   * The clickable objects (not the NPCs, which are in `npcs`) whose effective action is a dialogue with a greeting: the
   * text of the speech bubble they show over their top (GAME-37, CNT-09).
   */
  greetings: z
    .array(z.object({ map: z.string(), object: z.string(), greeting: z.string() }))
    .default([]),
  /**
   * The objects, NPCs and portals whose `showIndicator` the admin changed (GAME-26, GAME-41); every other one
   * shows its edge indicator and label.
   */
  indicators: z.array(worldIndicatorSettingSchema).default([]),
  /** The id of the welcome dialogue that opens once on the first entry (GAME-17); null: nothing opens. */
  welcomeDialogue: z.string().nullable().default(null),
  /** The format version of the package (14.4): 4, the only version the platform reads. */
  formatVersion: z.number().int().default(3),
  /** Whether the world has a flyer (a folder in `ambient/flyers/`, format version 4): without one there are no flyers. */
  flyers: z.boolean().default(false),
  /** The loading animation of the world (`loading/`, format version 3, MAP-29): the frames in order (`file` is a path in the package) and whether it has a still image. */
  loading: z
    .object({
      frames: z.array(z.object({ file: z.string(), duration: z.number() })),
      still: z.boolean(),
      /** Whether the package has `loading/sound.mp3` (MAP-38, GAME-56). */
      sound: z.boolean().default(false),
    })
    .default({ frames: [], still: false, sound: false }),
  /** The collectibles the signed-in guest has picked up; the game does not show them (GAME-47). */
  collected: z.array(worldCollectedSchema).default([]),
  /**
   * The collectibles of quests the signed-in guest has not started: the game does not show them and the server
   * refuses their pickup until the start talk is stored (QST-06).
   */
  hiddenCollectibles: z.array(worldCollectedSchema).default([]),
});
export type PublicWorld = z.infer<typeof publicWorldSchema>;

/** A refused import: the error and every finding of the package (MAP-06). */
export const worldRefusalSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
  findings: z.array(worldFindingSchema),
});

// --- The avatar (sw-architecture.md 7.3, AVA-01, AVA-02) ---

/** A figure a person may choose: what the editor shows (the tier stays on the server). */
export const avatarFigureSchema = z.object({
  id: z.string(),
  label: z.string().optional(),
  type: z.enum(WORLD_FIGURE_TYPES),
});
export type AvatarFigure = z.infer<typeof avatarFigureSchema>;

/** One person of the editor: the user (`me`) or an approved companion (the id of the companion). */
export const avatarPersonSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** The figure that applies: the chosen one, or the first the person may choose; null without a world. */
  figure: z.string().nullable(),
  /** Whether the person has chosen a figure; the first entry waits until everyone has. */
  chosen: z.boolean(),
  /** The figures this person may choose. */
  figures: z.array(avatarFigureSchema),
});

/** `GET /api/avatar`: the user and the approved companions, with the figures each may choose. */
export const avatarResponseSchema = z.object({ persons: z.array(avatarPersonSchema) });
export type AvatarResponse = z.infer<typeof avatarResponseSchema>;

/** `GET` and `PUT /api/profile/figure-visibility`: whether the account's own figure is shown in the world (PRES-16). */
export const figureVisibilitySchema = z.strictObject({ visible: z.boolean() });
export type FigureVisibility = z.infer<typeof figureVisibilitySchema>;

/** Whether an account has the switch of PRES-16 and it applies: it has `admin` or `staff`, with or without `vip`. */
export function canHideFigure(roles: readonly Role[]): boolean {
  return roles.includes("admin") || roles.includes("staff");
}

/** `PUT /api/avatar/:person`. */
export const avatarRequestSchema = z.strictObject({ figure: idSchema });

/**
 * One wandering guest figure (PRES-01): `id` is stable (`u<user id>` or `c<companion id>`) and seeds the map pick
 * (PRES-02), `name` is the name tag, `figure` the id of the chosen figure.
 */
export const guestFigureSchema = z.object({
  id: z.string(),
  name: z.string(),
  figure: idSchema,
  /** What the speech bubble shows (PRES-10): the greeting, the name of the chosen relation option, the free line. */
  greeting: z.string().nullable(),
  badge: z.string().nullable(),
  line: z.string().nullable(),
  /** The version of the profile photo for its address, or null without a photo. */
  photo: z.number().int().nullable(),
});
export type GuestFigure = z.infer<typeof guestFigureSchema>;

/** `GET /api/world/guests`: the figures of the attending guests, the signed-in user's own left out (PRES-01). */
export const guestFiguresResponseSchema = z.object({ guests: z.array(guestFigureSchema) });
export type GuestFiguresResponse = z.infer<typeof guestFiguresResponseSchema>;
