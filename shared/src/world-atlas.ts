// The atlases of an imported world (sw-architecture.md 14.4 "Atlases", MAP-30): the platform packs the frames of the
// figures and of the flyers, and the images of the image-collection tiles, into shared atlas pages when a world is
// imported. The package does not change; the atlases are derived files of the import, in `atlas/v<n>/` beside the
// package's files. The
// index names every page, the rectangle of every packed picture by its package path, and the frame lists of the
// figures and of the flyers, so that neither the game nor the figure picker reads the metadata files.
import { z } from "zod";
import { WORLD_DIRECTIONS, WORLD_FLYER_SOUND_RADIUS } from "./world.ts";

/** The folder of all atlases in an import. */
export const WORLD_ATLAS_ROOT = "atlas/";

/**
 * The version of the layout of the atlases (story 6.2k.2a: shared pages for the figures). It is part of the folder, so
 * that a new layout has new URLs and no browser keeps an index of the old one from its year-long cache.
 */
export const WORLD_ATLAS_VERSION = 2;

/** The folder of the atlases of the current layout, and their index. */
export const WORLD_ATLAS_DIR = `${WORLD_ATLAS_ROOT}v${String(WORLD_ATLAS_VERSION)}/`;
export const WORLD_ATLAS_INDEX = `${WORLD_ATLAS_DIR}index.json`;

/** The largest side of an atlas page in pixels: safe for WebGL on every iPhone. A larger picture stays single. */
export const WORLD_ATLAS_PAGE_SIDE = 2048;

/** The padding around each packed picture, in pixels; its pixels repeat the picture's edge. */
export const WORLD_ATLAS_PADDING = 1;

const pixels = z.number().int().nonnegative();
const sizeSchema = z.strictObject({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
const directions = <T extends z.ZodType>(value: T) =>
  z.strictObject(
    Object.fromEntries(WORLD_DIRECTIONS.map((direction) => [direction, value])) as Record<
      (typeof WORLD_DIRECTIONS)[number],
      T
    >,
  );

/** A packed picture: the page that holds it (its path in the import) and its rectangle without the padding. */
export const worldAtlasPictureSchema = z.strictObject({
  atlas: z.string(),
  x: pixels,
  y: pixels,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

/** The frames of a figure as package paths, in the order of its metadata. */
export const worldAtlasFigureSchema = z.strictObject({
  size: sizeSchema,
  standing: directions(z.string()),
  walk: directions(z.array(z.string())),
  /** The animation the figure names as its wave (format version 3), when it has one. */
  wave: directions(z.array(z.string())).optional(),
});

/**
 * The pictures of one flyer as package paths (format version 4, GAME-32): the flight of an animated one, the single
 * picture of a still one; a direction the flyer does not fly has an empty list.
 */
export const worldAtlasFlyerSchema = z.strictObject({
  size: sizeSchema,
  east: z.array(z.string()),
  west: z.array(z.string()),
  /** The flight path (story 6.4o): `level` unless the flyer has a `flyer.json` that says `grid`. */
  path: z.enum(["level", "grid"]).default("level"),
  /** Whether the flyer has a `sound.mp3` in its folder (story 6.4s). */
  sound: z.boolean().default(false),
  /** How far its sound carries, in tiles (`radius` of its `flyer.json`, story 6.4s). */
  soundRadius: z.number().default(WORLD_FLYER_SOUND_RADIUS),
  /** How loud its sound is at the flyer, 0 to 1 (`volume` of its `flyer.json`, story 6.4s). */
  soundVolume: z.number().default(1),
});

/** `atlas/index.json`. A picture that is not listed (larger than a page, or of a sheet tileset) is a single file. */
export const worldAtlasIndexSchema = z.strictObject({
  /** The pages, by their paths in the import (`atlas/v<n>/<group>-<page>.png`, the group `figures` or `tiles`). */
  atlases: z.array(
    z.strictObject({
      file: z.string(),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    }),
  ),
  /** The packed pictures by their package paths. */
  pictures: z.record(z.string(), worldAtlasPictureSchema),
  /** The frame lists of the figures by their ids. */
  figures: z.record(z.string(), worldAtlasFigureSchema),
  /** The flyers by their names (the folder in `ambient/flyers/`); none when the world has no flyers. */
  flyers: z.record(z.string(), worldAtlasFlyerSchema).default({}),
});

export type WorldAtlasPicture = z.infer<typeof worldAtlasPictureSchema>;
export type WorldAtlasFigure = z.infer<typeof worldAtlasFigureSchema>;
export type WorldAtlasFlyer = z.infer<typeof worldAtlasFlyerSchema>;
export type WorldAtlasIndex = z.infer<typeof worldAtlasIndexSchema>;
