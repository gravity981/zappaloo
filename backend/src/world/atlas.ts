// The atlases of an imported world (sw-architecture.md 14.4 "Atlases", MAP-30). The frames of all figures and of the
// flyers share atlas pages, each figure whole on one page, and the images of every image-collection tile of every map
// share pages of their own; a page is at most 2048 × 2048 px, and each picture has 1 px of padding that repeats its
// edge. Figures and tile objects are drawn sorted by depth, so few shared pages keep the sprites of a view in few GPU
// batches. The package itself does not change: the pages and their index are derived files of the import, in
// `atlas/v<n>/`. Sheet tilesets, the loading animation, the collectible icons and the sound stay single files, and so
// does a picture larger than a page.
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, posix } from "node:path";
import sharp from "sharp";
import { z } from "zod";
import {
  pixelLabFlyerSchema,
  worldFlyerSchema,
  WORLD_FLYER_FILE,
  WORLD_FLYER_FOLDER,
  WORLD_FLYER_METADATA,
  WORLD_FLYER_SOUND,
  WORLD_FLYER_SOUND_RADIUS,
  WORLD_FLYER_STILL_FOLDERS,
  WORLD_FLYER_STILLS,
  WORLD_LIMITS,
  pixelLabDirectionsSchema,
  pixelLabMetadataSchema,
  WORLD_ATLAS_DIR,
  WORLD_ATLAS_INDEX,
  WORLD_ATLAS_PADDING,
  WORLD_ATLAS_PAGE_SIDE,
  WORLD_ATLAS_ROOT,
  WORLD_DIRECTIONS,
} from "@zappaloo/shared";
import type {
  WorldAtlasFlyer,
  WorldAtlasFigure,
  WorldAtlasIndex,
  WorldAtlasPicture,
  WorldFigure,
} from "@zappaloo/shared";
import { pngSize } from "../packages/png.ts";
import { errorFinding, type WorldFinding } from "./findings.ts";

/** What the packer reads: the figures, the maps and a reader for the files of the package. */
export interface AtlasSource {
  figures: readonly WorldFigure[];
  /** The ids of the maps (`maps/<id>.json`). */
  mapIds: readonly string[];
  /** A file of the package by its path, or undefined when it is not there. */
  read: (path: string) => Buffer | undefined;
  /** The names of the flyers: the subfolders of `ambient/flyers/` (format version 4); none when omitted. */
  flyers?: readonly string[];
}

/** The tilesets of a map, as far as the packer needs them: an image collection has tiles with images and no image. */
const mapTilesetsSchema = z.looseObject({
  tilesets: z
    .array(
      z.looseObject({
        image: z.string().optional(),
        tiles: z.array(z.looseObject({ image: z.string().optional() })).optional(),
      }),
    )
    .default([]),
});

/** A group of pictures packed into pages of their own (`atlas/v<n>/<name>-<page>.png`); a unit stays on one page. */
interface Group {
  name: string;
  units: string[][];
}

interface Picture {
  path: string;
  width: number;
  height: number;
  /** RGBA, 4 bytes per pixel, row by row. */
  pixels: Buffer;
}

interface Placement {
  picture: Picture;
  /** The top left corner of the picture inside its page, without the padding. */
  x: number;
  y: number;
}

interface Page {
  width: number;
  height: number;
  placements: Placement[];
}

/** The path of a frame that a metadata file names, relative to the metadata's folder. */
/** The names of the flyers of an imported package: the subfolders of `ambient/flyers/` (format version 4). */
export function flyerNamesIn(folder: string): string[] {
  const flyers = join(folder, WORLD_FLYER_FOLDER);
  if (!existsSync(flyers)) return [];
  return readdirSync(flyers, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function frameIn(metadataPath: string, frame: string): string {
  return posix.normalize(posix.join(posix.dirname(metadataPath), frame));
}

/** The frames of a figure, from its metadata: standing, walk and wave in every direction (as the engine draws them). */
function figureFrames(figure: WorldFigure, read: AtlasSource["read"]): WorldAtlasFigure {
  const metadataPath = `avatar/${figure.metadata}`;
  const bytes = read(metadataPath);
  if (bytes === undefined) throw new Error(`the metadata ${metadataPath} is missing`);
  const state = pixelLabMetadataSchema.parse(JSON.parse(bytes.toString("utf8"))).states[0];
  if (state === undefined) throw new Error(`the metadata ${metadataPath} has no state`);
  const path = (frame: string) => frameIn(metadataPath, frame);
  const byDirection = <T>(of: (direction: (typeof WORLD_DIRECTIONS)[number]) => T) =>
    Object.fromEntries(WORLD_DIRECTIONS.map((direction) => [direction, of(direction)])) as Record<
      (typeof WORLD_DIRECTIONS)[number],
      T
    >;
  const wave =
    figure.wave === undefined
      ? undefined
      : pixelLabDirectionsSchema.parse(
          (state.frames.animations as Record<string, unknown>)[figure.wave],
        );
  return {
    size: { width: state.character.size.width, height: state.character.size.height },
    standing: byDirection((direction) => path(state.frames.rotations[direction])),
    walk: byDirection((direction) => state.frames.animations.walking[direction].map(path)),
    ...(wave === undefined ? {} : { wave: byDirection((direction) => wave[direction].map(path)) }),
  };
}

/** The flight path and the sound radius and volume of a flyer from its `flyer.json` (stories 6.4o, 6.4s); the defaults without one (the validator has refused a wrong one). */
function flightOf(bytes: Buffer | undefined): {
  path: "level" | "grid";
  soundRadius: number;
  soundVolume: number;
} {
  const fallback = {
    path: "level" as const,
    soundRadius: WORLD_FLYER_SOUND_RADIUS,
    soundVolume: 1,
  };
  if (bytes === undefined) return fallback;
  try {
    const parsed = worldFlyerSchema.safeParse(JSON.parse(bytes.toString("utf8")));
    if (!parsed.success) return fallback;
    return {
      path: parsed.data.path ?? fallback.path,
      soundRadius: parsed.data.radius ?? fallback.soundRadius,
      soundVolume: parsed.data.volume ?? fallback.soundVolume,
    };
  } catch {
    return fallback;
  }
}

/**
 * The pictures of the flyers (format version 4): the flight of an animated one in its two directions, the picture of a
 * still one; the standing frames of an animated one are packed too. A still flyer's size is the size of its pictures.
 */
function flyerFrames(
  read: AtlasSource["read"],
  names: readonly string[],
): { flyers: Record<string, WorldAtlasFlyer>; units: string[][] } {
  const flyers: Record<string, WorldAtlasFlyer> = {};
  const units: string[][] = [];
  for (const name of names) {
    const folder = `${WORLD_FLYER_FOLDER}${name}/`;
    const metadata = `${folder}${WORLD_FLYER_METADATA}`;
    const { path, soundRadius, soundVolume } = flightOf(read(`${folder}${WORLD_FLYER_FILE}`));
    const sound = read(`${folder}${WORLD_FLYER_SOUND}`) !== undefined;
    const bytes = read(metadata);
    if (bytes !== undefined) {
      const state = pixelLabFlyerSchema.parse(JSON.parse(bytes.toString("utf8"))).states[0];
      if (state === undefined) continue;
      const framePath = (frame: string) => frameIn(metadata, frame);
      const flying = state.frames.animations.flying;
      flyers[name] = {
        path,
        sound,
        soundRadius,
        soundVolume,
        size: { width: state.character.size.width, height: state.character.size.height },
        east: flying.east.map(framePath),
        west: flying.west.map(framePath),
      };
      units.push([
        ...WORLD_DIRECTIONS.map((direction) => framePath(state.frames.rotations[direction])),
        ...flyers[name].east,
        ...flyers[name].west,
      ]);
      continue;
    }
    // A direction has its picture or a folder of numbered frames (story 6.4o).
    const still = (direction: "east" | "west"): string[] => {
      const file = `${folder}${WORLD_FLYER_STILLS[direction]}`;
      if (read(file) !== undefined) return [file];
      const frames: string[] = [];
      for (let number = 0; number < WORLD_LIMITS.stillFlyerFrames.max; number++) {
        const frame = `${folder}${WORLD_FLYER_STILL_FOLDERS[direction]}${String(number)}.png`;
        if (read(frame) === undefined) break;
        frames.push(frame);
      }
      return frames;
    };
    const east = still("east");
    const west = still("west");
    const picture = east[0] ?? west[0];
    const bytesOfPicture = picture === undefined ? undefined : read(picture);
    if (bytesOfPicture === undefined) continue;
    const size = pngSize(bytesOfPicture);
    if (size === undefined) continue;
    flyers[name] = { size, east, west, path, sound, soundRadius, soundVolume };
    units.push([...east, ...west]);
  }
  return { flyers, units };
}

/** The images of every image-collection tile of the maps, as `tilesets/<name>.png`, in the order of the maps. */
function collectionTiles(source: AtlasSource): string[] {
  const paths: string[] = [];
  for (const id of source.mapIds) {
    const bytes = source.read(`maps/${id}.json`);
    if (bytes === undefined) throw new Error(`the map ${id} is missing`);
    const map = mapTilesetsSchema.parse(JSON.parse(bytes.toString("utf8")));
    for (const tileset of map.tilesets) {
      // A tileset with an image is a sheet, even when it has per-tile data: its image stays single.
      if (tileset.image !== undefined || tileset.tiles === undefined) continue;
      for (const tile of tileset.tiles) {
        if (tile.image !== undefined) paths.push(`tilesets/${tile.image.replace(/^.*\//, "")}`);
      }
    }
  }
  return paths;
}

/**
 * A picture of the package that cannot be decoded, although its PNG header passed the validator (a broken image
 * data stream). The import refuses the package with a finding that names the file (story 6.2n).
 */
export class AtlasPictureError extends Error {
  readonly path: string;

  constructor(path: string, cause: unknown) {
    super(`the picture ${path} cannot be decoded`, { cause });
    this.name = "AtlasPictureError";
    this.path = path;
  }

  /** The error finding of the refusal: the file is not a readable PNG image. */
  finding(): WorldFinding {
    return errorFinding(
      this.path,
      "image_not_png",
      "not a readable PNG image: its pixels cannot be decoded",
    );
  }
}

/** The size of a PNG, read from its header: no pixel is decoded, so a package of many large pictures costs no memory. */
async function measure(
  path: string,
  read: AtlasSource["read"],
): Promise<{ width: number; height: number }> {
  const bytes = read(path);
  if (bytes === undefined) throw new Error(`the picture ${path} is missing`);
  try {
    const { width, height } = await sharp(bytes).metadata();
    return { width, height };
  } catch (error) {
    throw new AtlasPictureError(path, error);
  }
}

/** Decodes a PNG to RGBA. */
async function decode(path: string, read: AtlasSource["read"]): Promise<Picture> {
  const bytes = read(path);
  if (bytes === undefined) throw new Error(`the picture ${path} is missing`);
  try {
    const { data, info } = await sharp(bytes)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return { path, width: info.width, height: info.height, pixels: data };
  } catch (error) {
    throw new AtlasPictureError(path, error);
  }
}

/** Where a picture lies in its page, without its padding. */
export interface PagePlacement {
  index: number;
  x: number;
  y: number;
}

/** A page of the packer's layout: its size and where its pictures are. */
export interface PageLayout {
  width: number;
  height: number;
  placements: PagePlacement[];
}

/**
 * Packs pictures into shelves on pages of at most `side` px. A unit (a list of picture indices, a figure) stays whole on
 * one page: a unit that does not fit where the last one ended starts a new page; only a unit larger than a page is
 * split. Without units, every picture is a unit of its own. Units are packed tallest first, and the pictures of a unit
 * tallest first, so a shelf wastes little; the page width is about the square root of the area of all pictures, so a
 * small world gets a small, nearly square page. A picture with its padding larger than `side` is not packed.
 */
export function packPages(
  pictures: readonly { width: number; height: number }[],
  units: readonly (readonly number[])[] = pictures.map((_, index) => [index]),
  side = WORLD_ATLAS_PAGE_SIDE,
  padding = WORLD_ATLAS_PADDING,
): { pages: PageLayout[]; single: number[] } {
  const cell = (index: number) => {
    const picture = pictures[index] ?? { width: 0, height: 0 };
    return { width: picture.width + 2 * padding, height: picture.height + 2 * padding };
  };
  const fits = (index: number) => cell(index).width <= side && cell(index).height <= side;
  const single = pictures.flatMap((_, index) => (fits(index) ? [] : [index]));
  // Tallest first, then widest; the original order keeps the result the same for the same input.
  const order = (a: number, b: number) =>
    cell(b).height - cell(a).height || cell(b).width - cell(a).width || a - b;
  const sorted = units
    .map((unit) => unit.filter(fits).sort(order))
    .filter((unit) => unit.length > 0)
    .map((unit, position) => ({ unit, position }))
    .sort(
      (a, b) =>
        cell(b.unit[0] ?? 0).height - cell(a.unit[0] ?? 0).height || a.position - b.position,
    )
    .map(({ unit }) => unit);
  const all = sorted.flat();
  const area = all.reduce((sum, index) => sum + cell(index).width * cell(index).height, 0);
  const widest = all.reduce((max, index) => Math.max(max, cell(index).width), 0);
  const pageWidth = Math.min(side, Math.max(widest, Math.ceil(Math.sqrt(area))));

  interface Cursor {
    page: PageLayout;
    x: number;
    y: number;
    shelf: number;
  }
  const pages: PageLayout[] = [];
  const open = (): Cursor => {
    const page: PageLayout = { width: 0, height: 0, placements: [] };
    pages.push(page);
    return { page, x: 0, y: 0, shelf: 0 };
  };
  /** Puts a picture at the cursor, on the next shelf when the row is full; false when the page is full. */
  const put = (cursor: Cursor, index: number): boolean => {
    const { width, height } = cell(index);
    let { x, y, shelf } = cursor;
    if (x + width > pageWidth) {
      y += shelf;
      x = 0;
      shelf = 0;
    }
    if (y + height > side) return false;
    cursor.page.placements.push({ index, x: x + padding, y: y + padding });
    cursor.x = x + width;
    cursor.y = y;
    cursor.shelf = Math.max(shelf, height);
    cursor.page.width = Math.max(cursor.page.width, cursor.x);
    cursor.page.height = Math.max(cursor.page.height, y + cursor.shelf);
    return true;
  };
  /** Puts a whole unit on the cursor's page; false, with the page as it was, when it does not fit. */
  const putUnit = (cursor: Cursor, unit: readonly number[]): boolean => {
    const before = { ...cursor, page: { ...cursor.page }, count: cursor.page.placements.length };
    for (const index of unit) {
      if (put(cursor, index)) continue;
      cursor.page.placements.length = before.count;
      Object.assign(cursor, { x: before.x, y: before.y, shelf: before.shelf });
      cursor.page.width = before.page.width;
      cursor.page.height = before.page.height;
      return false;
    }
    return true;
  };

  let cursor: Cursor | undefined;
  for (const unit of sorted) {
    cursor ??= open();
    if (putUnit(cursor, unit)) continue;
    if (cursor.page.placements.length > 0) {
      cursor = open();
      if (putUnit(cursor, unit)) continue;
    }
    // Larger than a page: the unit goes on as many pages as it needs.
    for (const index of unit) {
      if (!put(cursor, index)) {
        cursor = open();
        put(cursor, index);
      }
    }
  }
  return { pages, single };
}

/** Draws the pictures of a page, each with its padding of repeated edge pixels, and encodes it as PNG. */
async function drawPage(page: Page, padding: number): Promise<Buffer> {
  const canvas = Buffer.alloc(page.width * page.height * 4);
  for (const { picture, x, y } of page.placements) {
    const { width, height, pixels } = picture;
    for (let row = -padding; row < height + padding; row++) {
      const source = Math.min(height - 1, Math.max(0, row)) * width * 4;
      const target = ((y + row) * page.width + x) * 4;
      pixels.copy(canvas, target, source, source + width * 4);
      for (let column = 1; column <= padding; column++) {
        // The left and the right edge pixels, repeated outwards.
        pixels.copy(canvas, target - column * 4, source, source + 4);
        pixels.copy(
          canvas,
          target + (width - 1 + column) * 4,
          source + (width - 1) * 4,
          source + width * 4,
        );
      }
    }
  }
  return sharp(canvas, { raw: { width: page.width, height: page.height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/**
 * Builds the atlases of a package: the pages and the index, by their paths in the import (`atlas/v<n>/…`). The
 * figures and the flyers share the pages of the group `figures`, each figure whole on one page; the image-collection
 * tiles share the pages of the group `tiles`. A picture is packed once, where it is first named.
 */
export async function buildAtlases(source: AtlasSource): Promise<Map<string, Buffer>> {
  const figures: Record<string, WorldAtlasFigure> = {};
  const figureUnits: string[][] = [];
  for (const figure of source.figures) {
    const frames = figureFrames(figure, source.read);
    figures[figure.id] = frames;
    figureUnits.push([
      ...Object.values(frames.standing),
      ...Object.values(frames.walk).flat(),
      ...Object.values(frames.wave ?? {}).flat(),
    ]);
  }
  const flyers = flyerFrames(source.read, source.flyers ?? []);
  figureUnits.push(...flyers.units);
  const groups: Group[] = [
    { name: "figures", units: figureUnits },
    { name: "tiles", units: collectionTiles(source).map((path) => [path]) },
  ];

  const seen = new Set<string>();
  const files = new Map<string, Buffer>();
  const index: WorldAtlasIndex = {
    atlases: [],
    pictures: {},
    figures,
    flyers: flyers.flyers,
  };
  for (const group of groups) {
    const paths: string[] = [];
    const units = group.units.map((unit) =>
      unit.flatMap((path) => {
        if (seen.has(path)) return [];
        seen.add(path);
        paths.push(path);
        return [paths.length - 1];
      }),
    );
    // Packed from the sizes in the headers; the pixels of a page's pictures are decoded when the page is drawn and
    // freed after it, so the build holds one page at a time and not every picture of the package (story 6.4e).
    const sizes: { path: string; width: number; height: number }[] = [];
    for (const path of paths) sizes.push({ path, ...(await measure(path, source.read)) });
    const { pages, single } = packPages(sizes, units);
    // A picture that stays a single file is decoded once as well, so that broken pixels are refused here (story 6.2n).
    for (const at of single) await decode(sizes[at]?.path ?? "", source.read);
    for (const [number, layout] of pages.entries()) {
      const file = `${WORLD_ATLAS_DIR}${group.name}-${String(number + 1)}.png`;
      const placements: Placement[] = [];
      for (const { index: at, x, y } of layout.placements) {
        const size = sizes[at];
        if (size === undefined) throw new Error("a placement without its picture");
        placements.push({ picture: await decode(size.path, source.read), x, y });
      }
      const page: Page = { width: layout.width, height: layout.height, placements };
      files.set(file, await drawPage(page, WORLD_ATLAS_PADDING));
      index.atlases.push({ file, width: page.width, height: page.height });
      for (const { picture, x, y } of page.placements) {
        index.pictures[picture.path] = {
          atlas: file,
          x,
          y,
          width: picture.width,
          height: picture.height,
        } satisfies WorldAtlasPicture;
      }
    }
  }
  files.set(WORLD_ATLAS_INDEX, Buffer.from(JSON.stringify(index)));
  return files;
}

/** Reads a file of an import's folder, or undefined. */
function readIn(folder: string): AtlasSource["read"] {
  return (path) => {
    try {
      return readFileSync(join(folder, path));
    } catch {
      return undefined;
    }
  };
}

/**
 * Builds the atlases of an import that has none of the current layout (an import made before story 6.2k, or with an
 * older layout). Does nothing when the index of the current layout exists; returns whether it built. The pages are
 * written into a new folder that replaces `atlas/` (and with it an older layout) only when complete, so a build that
 * stops halfway leaves no index behind and is repeated on the next start.
 */
export async function ensureAtlases(
  folder: string,
  figures: readonly WorldFigure[],
  mapIds: readonly string[],
): Promise<boolean> {
  if (existsSync(join(folder, WORLD_ATLAS_INDEX))) return false;
  const files = await buildAtlases({
    figures,
    mapIds,
    read: readIn(folder),
    flyers: flyerNamesIn(folder),
  });
  const temporary = join(folder, `atlas-${randomUUID()}`);
  const target = join(folder, WORLD_ATLAS_ROOT);
  try {
    for (const [path, bytes] of files) {
      const file = join(temporary, path.slice(WORLD_ATLAS_ROOT.length));
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, bytes);
    }
    await rm(target, { recursive: true, force: true });
    await rename(temporary, target);
  } catch (error) {
    await rm(temporary, { recursive: true, force: true });
    throw error;
  }
  return true;
}
