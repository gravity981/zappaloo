// The atlases of an imported world (sw-architecture.md 14.4 "Atlases", MAP-30). The frames of each figure and of the
// bird, and the images of every image-collection tile of every map, are packed into atlas pages of at most
// 2048 × 2048 px, with 1 px of padding that repeats each picture's edge. The package itself does not change: the
// pages and their index are derived files of the import, in `atlas/`. Sheet tilesets, the loading animation, the
// collectible icons and the sound stay single files, and so does a picture larger than a page.
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { join, posix } from "node:path";
import sharp from "sharp";
import { z } from "zod";
import {
  pixelLabBirdSchema,
  pixelLabDirectionsSchema,
  pixelLabMetadataSchema,
  WORLD_ATLAS_DIR,
  WORLD_ATLAS_INDEX,
  WORLD_ATLAS_PADDING,
  WORLD_ATLAS_PAGE_SIDE,
  WORLD_BIRD_METADATA,
  WORLD_DIRECTIONS,
} from "@zappaloo/shared";
import type {
  WorldAtlasBird,
  WorldAtlasFigure,
  WorldAtlasIndex,
  WorldAtlasPicture,
  WorldFigure,
} from "@zappaloo/shared";

/** What the packer reads: the figures, the maps and a reader for the files of the package. */
export interface AtlasSource {
  figures: readonly WorldFigure[];
  /** The ids of the maps (`maps/<id>.json`). */
  mapIds: readonly string[];
  /** A file of the package by its path, or undefined when it is not there. */
  read: (path: string) => Buffer | undefined;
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

/** A group of pictures packed together: its pages are `atlas/<name>-<n>.png`. */
interface Group {
  name: string;
  paths: string[];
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

/** The bird's frames (format version 3): the flight in its directions; the standing frames are packed too. */
function birdFrames(
  read: AtlasSource["read"],
): { bird: WorldAtlasBird; paths: string[] } | undefined {
  const bytes = read(WORLD_BIRD_METADATA);
  if (bytes === undefined) return undefined;
  const state = pixelLabBirdSchema.parse(JSON.parse(bytes.toString("utf8"))).states[0];
  if (state === undefined) return undefined;
  const path = (frame: string) => frameIn(WORLD_BIRD_METADATA, frame);
  const flying = state.frames.animations.flying;
  const bird: WorldAtlasBird = {
    size: { width: state.character.size.width, height: state.character.size.height },
    flying: {
      east: flying.east.map(path),
      west: flying.west.map(path),
      ...(flying.south === undefined ? {} : { south: flying.south.map(path) }),
      ...(flying.north === undefined ? {} : { north: flying.north.map(path) }),
    },
  };
  const paths = [
    ...WORLD_DIRECTIONS.map((direction) => path(state.frames.rotations[direction])),
    ...Object.values(bird.flying).flat(),
  ];
  return { bird, paths };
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

/** Decodes a PNG to RGBA. */
async function decode(path: string, read: AtlasSource["read"]): Promise<Picture> {
  const bytes = read(path);
  if (bytes === undefined) throw new Error(`the picture ${path} is missing`);
  const { data, info } = await sharp(bytes)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { path, width: info.width, height: info.height, pixels: data };
}

/**
 * Packs pictures into shelves of pages of at most `side` px. The pictures are sorted by height, so a shelf wastes
 * little; the page width is about the square root of the area of all pictures, so a small group gets a small, nearly
 * square page. A picture with its padding larger than `side` is not packed.
 */
export function packPages(
  pictures: readonly { width: number; height: number }[],
  side = WORLD_ATLAS_PAGE_SIDE,
  padding = WORLD_ATLAS_PADDING,
): {
  pages: { width: number; height: number; placements: { index: number; x: number; y: number }[] }[];
  single: number[];
} {
  const cell = (index: number) => {
    const picture = pictures[index] ?? { width: 0, height: 0 };
    return { width: picture.width + 2 * padding, height: picture.height + 2 * padding };
  };
  const single: number[] = [];
  const packed: number[] = [];
  pictures.forEach((_, index) => {
    const { width, height } = cell(index);
    (width > side || height > side ? single : packed).push(index);
  });
  // Tallest first, then widest; the original order keeps the result the same for the same input.
  packed.sort((a, b) => cell(b).height - cell(a).height || cell(b).width - cell(a).width || a - b);
  const area = packed.reduce((sum, index) => sum + cell(index).width * cell(index).height, 0);
  const widest = packed.reduce((max, index) => Math.max(max, cell(index).width), 0);
  const pageWidth = Math.min(side, Math.max(widest, Math.ceil(Math.sqrt(area))));

  const pages: {
    width: number;
    height: number;
    placements: { index: number; x: number; y: number }[];
  }[] = [];
  let page: (typeof pages)[number] | undefined;
  let x = 0;
  let y = 0;
  let shelf = 0;
  for (const index of packed) {
    const { width, height } = cell(index);
    if (page !== undefined && x + width > pageWidth) {
      // The next shelf.
      y += shelf;
      x = 0;
      shelf = 0;
    }
    if (page === undefined || y + height > side) {
      page = { width: 0, height: 0, placements: [] };
      pages.push(page);
      x = 0;
      y = 0;
      shelf = 0;
    }
    page.placements.push({ index, x: x + padding, y: y + padding });
    x += width;
    shelf = Math.max(shelf, height);
    page.width = Math.max(page.width, x);
    page.height = Math.max(page.height, y + shelf);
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
 * Builds the atlases of a package: the pages and the index, by their paths in the import (`atlas/…`). A picture is
 * packed once, in the first group that names it; the figures come first, then the bird, then the tiles.
 */
export async function buildAtlases(source: AtlasSource): Promise<Map<string, Buffer>> {
  const figures: Record<string, WorldAtlasFigure> = {};
  const groups: Group[] = [];
  for (const figure of source.figures) {
    const frames = figureFrames(figure, source.read);
    figures[figure.id] = frames;
    groups.push({
      name: `figure-${figure.id}`,
      paths: [
        ...Object.values(frames.standing),
        ...Object.values(frames.walk).flat(),
        ...Object.values(frames.wave ?? {}).flat(),
      ],
    });
  }
  const bird = birdFrames(source.read);
  if (bird !== undefined) groups.push({ name: "bird", paths: bird.paths });
  groups.push({ name: "tiles", paths: collectionTiles(source) });

  const seen = new Set<string>();
  const files = new Map<string, Buffer>();
  const index: WorldAtlasIndex = {
    atlases: [],
    pictures: {},
    figures,
    ...(bird === undefined ? {} : { bird: bird.bird }),
  };
  for (const group of groups) {
    const paths: string[] = [];
    for (const path of group.paths) {
      if (seen.has(path)) continue;
      seen.add(path);
      paths.push(path);
    }
    const pictures = await Promise.all(paths.map((path) => decode(path, source.read)));
    const { pages } = packPages(pictures);
    for (const [number, layout] of pages.entries()) {
      const file = `${WORLD_ATLAS_DIR}${group.name}-${String(number + 1)}.png`;
      const page: Page = {
        width: layout.width,
        height: layout.height,
        placements: layout.placements.map(({ index: at, x, y }) => {
          const picture = pictures[at];
          if (picture === undefined) throw new Error("a placement without its picture");
          return { picture, x, y };
        }),
      };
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
 * Builds the atlases of an import that has none (an import made before story 6.2k). Does nothing when the index
 * exists; returns whether it built. The pages are written into a new folder that replaces `atlas/` only when complete,
 * so a build that stops halfway leaves no index behind and is repeated on the next start.
 */
export async function ensureAtlases(
  folder: string,
  figures: readonly WorldFigure[],
  mapIds: readonly string[],
): Promise<boolean> {
  if (existsSync(join(folder, WORLD_ATLAS_INDEX))) return false;
  const files = await buildAtlases({ figures, mapIds, read: readIn(folder) });
  const temporary = join(folder, `atlas-${randomUUID()}`);
  const target = join(folder, WORLD_ATLAS_DIR);
  try {
    await mkdir(temporary);
    for (const [path, bytes] of files) {
      await writeFile(join(temporary, path.slice(WORLD_ATLAS_DIR.length)), bytes);
    }
    await rm(target, { recursive: true, force: true });
    await rename(temporary, target);
  } catch (error) {
    await rm(temporary, { recursive: true, force: true });
    throw error;
  }
  return true;
}
