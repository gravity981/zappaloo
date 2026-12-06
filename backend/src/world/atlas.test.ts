import {
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
  mkdirSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import {
  WORLD_ATLAS_DIR,
  WORLD_ATLAS_INDEX,
  WORLD_ATLAS_PAGE_SIDE,
  worldAtlasIndexSchema,
  worldFiguresV3Schema,
  type WorldAtlasIndex,
} from "@zappaloo/shared";
import { buildAtlases, ensureAtlases, packPages } from "./atlas.ts";
import { testWorldFiles } from "./build.ts";

/** A PNG of the given size whose pixels all differ (alpha included), so a wrong offset shows. */
async function patternPng(
  width: number,
  height: number,
  seed: number,
): Promise<{ png: Buffer; raw: Buffer }> {
  const raw = Buffer.alloc(width * height * 4);
  for (let i = 0; i < raw.length; i++) raw[i] = (i * 31 + seed * 17 + (i >> 2) * 7) % 256;
  const png = await sharp(raw, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer();
  return { png, raw };
}

/** A map whose one image-collection tileset has a tile per given picture. */
function collectionMap(names: string[]): Buffer {
  return Buffer.from(
    JSON.stringify({
      tilesets: [
        {
          firstgid: 1,
          name: "sammlung",
          tiles: names.map((name, id) => ({ id, image: `../tilesets/${name}.png` })),
        },
        // A sheet: its image stays a single file.
        { firstgid: 100, name: "boden", image: "../tilesets/boden.png" },
      ],
    }),
  );
}

async function rawPage(png: Buffer): Promise<{ data: Buffer; width: number }> {
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  expect(info.channels).toBe(4);
  return { data, width: info.width };
}

function indexOf(files: Map<string, Buffer>): WorldAtlasIndex {
  return worldAtlasIndexSchema.parse(
    JSON.parse(files.get(WORLD_ATLAS_INDEX)?.toString("utf8") ?? "null"),
  );
}

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

describe("world atlases", () => {
  it("[MAP-30] packs the frames of each figure and of the bird and the collection tiles; sheets, loading and icons stay single", async () => {
    const files = new Map(Object.entries(testWorldFiles()));
    const figures = worldFiguresV3Schema.parse(
      JSON.parse(files.get("avatar/figures.json")?.toString() ?? ""),
    ).figures;
    const mapIds = [...files.keys()]
      .filter((path) => path.startsWith("maps/"))
      .map((path) => path.slice(5, -5));
    const atlases = await buildAtlases({
      figures,
      mapIds,
      read: (path) => files.get(path),
      flyers: ["airplane", "bird"],
    });
    const index = indexOf(atlases);

    // The figures share their pages, with every frame the engine draws: standing, walk and wave.
    expect(Object.keys(index.figures).sort()).toEqual(figures.map((figure) => figure.id).sort());
    for (const figure of figures) {
      const frames = index.figures[figure.id];
      if (frames === undefined) throw new Error(figure.id);
      const all = [
        ...Object.values(frames.standing),
        ...Object.values(frames.walk).flat(),
        ...Object.values(frames.wave ?? {}).flat(),
      ];
      expect(all.length).toBeGreaterThan(4);
      for (const path of all) {
        expect(files.has(path), path).toBe(true);
        expect(index.pictures[path]?.atlas).toBe(`${WORLD_ATLAS_DIR}figures-1.png`);
      }
    }
    expect(index.figures.herold?.wave).toBeDefined();
    expect(index.figures["wedding-guest"]?.standing.south).toBe(
      "avatar/wedding-guest/Idle/rotations/south.png",
    );

    // The flyers (GAME-32): on the figures' pages. The bird has its flight, the still airplane one picture per direction
    // and the size of its pictures.
    expect(Object.keys(index.flyers)).toEqual(["airplane", "bird"]);
    expect(index.flyers.bird?.east.length).toBeGreaterThan(1);
    // The airplane flies along the grid (flyer.json) and has two frames to the east in a folder (6.4o).
    expect(index.flyers.airplane).toEqual({
      size: { width: 256, height: 160 },
      east: ["ambient/flyers/airplane/east/0.png", "ambient/flyers/airplane/east/1.png"],
      west: ["ambient/flyers/airplane/west.png"],
      path: "grid",
      sound: true,
      soundRadius: 12,
      soundVolume: 0.8,
    });
    expect(index.flyers.bird?.path).toBe("level");
    // Only the airplane has a sound (6.4s).
    expect(index.flyers.bird?.sound).toBe(false);
    expect(index.flyers.bird?.soundRadius).toBe(10);
    expect(index.flyers.bird?.soundVolume).toBe(1);
    for (const flyer of Object.values(index.flyers)) {
      for (const path of [...flyer.east, ...flyer.west]) {
        expect(index.pictures[path]?.atlas).toBe(`${WORLD_ATLAS_DIR}figures-1.png`);
      }
    }

    // The image-collection tiles share the tile pages; sheets, the loading animation and the icons are not packed.
    for (const name of [
      "portal",
      "gebaeude-haus",
      "gebaeude-schild",
      "gebaeude-brunnen-1",
      "gebaeude-brunnen-3",
    ]) {
      expect(index.pictures[`tilesets/${name}.png`]?.atlas, name).toBe(
        `${WORLD_ATLAS_DIR}tiles-1.png`,
      );
    }
    const packed = Object.keys(index.pictures);
    expect(packed).not.toContain("tilesets/boden.png");
    expect(
      packed.filter((path) => path.startsWith("loading/") || path.startsWith("collectibles/")),
    ).toEqual([]);

    // Every page the index names is built, and nothing else.
    expect([...atlases.keys()].sort()).toEqual(
      [WORLD_ATLAS_INDEX, ...index.atlases.map((atlas) => atlas.file)].sort(),
    );
    for (const atlas of index.atlases) {
      const meta = await sharp(atlases.get(atlas.file)).metadata();
      expect([meta.width, meta.height]).toEqual([atlas.width, atlas.height]);
      expect(Math.max(atlas.width, atlas.height)).toBeLessThanOrEqual(WORLD_ATLAS_PAGE_SIDE);
    }
  });

  it("[MAP-30] every picture's rectangle holds its pixels, and the padding repeats its edge", async () => {
    const sizes = [
      [5, 3],
      [7, 7],
      [2, 9],
      [1, 1],
    ] as const;
    const files = new Map<string, Buffer>();
    const raws = new Map<string, { raw: Buffer; width: number; height: number }>();
    for (const [i, [width, height]] of sizes.entries()) {
      const { png, raw } = await patternPng(width, height, i);
      files.set(`tilesets/t${String(i)}.png`, png);
      raws.set(`tilesets/t${String(i)}.png`, { raw, width, height });
    }
    files.set("maps/m.json", collectionMap(sizes.map((_, i) => `t${String(i)}`)));
    const atlases = await buildAtlases({
      figures: [],
      mapIds: ["m"],
      read: (path) => files.get(path),
    });
    const index = indexOf(atlases);

    for (const [path, { raw, width, height }] of raws) {
      const rect = index.pictures[path];
      if (rect === undefined) throw new Error(path);
      expect([rect.width, rect.height]).toEqual([width, height]);
      const page = await rawPage(atlases.get(rect.atlas) ?? Buffer.alloc(0));
      const pixel = (x: number, y: number) =>
        page.data.subarray((y * page.width + x) * 4, (y * page.width + x) * 4 + 4);
      const source = (x: number, y: number) =>
        raw.subarray((y * width + x) * 4, (y * width + x) * 4 + 4);
      const clamp = (value: number, max: number) => Math.min(max - 1, Math.max(0, value));
      // The picture and its 1 px frame: inside, the picture; outside, the nearest edge pixel (corners included).
      for (let y = -1; y <= height; y++) {
        for (let x = -1; x <= width; x++) {
          expect([...pixel(rect.x + x, rect.y + y)], `${path} ${String(x)},${String(y)}`).toEqual([
            ...source(clamp(x, width), clamp(y, height)),
          ]);
        }
      }
    }
  });

  it("[MAP-30] a picture larger than a page stays a single file", async () => {
    const files = new Map<string, Buffer>([
      ["tilesets/breit.png", (await patternPng(WORLD_ATLAS_PAGE_SIDE - 1, 1, 1)).png],
      ["tilesets/klein.png", (await patternPng(4, 4, 2)).png],
      ["maps/m.json", collectionMap(["breit", "klein"])],
    ]);
    const index = indexOf(
      await buildAtlases({ figures: [], mapIds: ["m"], read: (path) => files.get(path) }),
    );
    // With its padding, the wide picture is one pixel wider than a page.
    expect(index.pictures["tilesets/breit.png"]).toBeUndefined();
    expect(index.pictures["tilesets/klein.png"]).toBeDefined();
  });

  it("[MAP-30] pages stay within 2048 px, pictures do not overlap, and a full page continues on the next", () => {
    const pictures = Array.from({ length: 40 }, (_, i) => ({
      width: 300 + (i % 7) * 40,
      height: 200 + (i % 5) * 60,
    }));
    const { pages, single } = packPages(pictures);
    expect(single).toEqual([]);
    expect(pages.length).toBeGreaterThan(1);
    const placed = pages.flatMap((page) => page.placements.map((placement) => placement.index));
    expect(placed.sort((a, b) => a - b)).toEqual(pictures.map((_, i) => i));
    for (const page of pages) {
      expect(page.width).toBeLessThanOrEqual(WORLD_ATLAS_PAGE_SIDE);
      expect(page.height).toBeLessThanOrEqual(WORLD_ATLAS_PAGE_SIDE);
      // Each picture with its padding, as a rectangle in the page.
      const cells = page.placements.map(({ index, x, y }) => {
        const picture = pictures[index] ?? { width: 0, height: 0 };
        return {
          left: x - 1,
          top: y - 1,
          right: x + picture.width + 1,
          bottom: y + picture.height + 1,
        };
      });
      for (const cell of cells) {
        expect(cell.left).toBeGreaterThanOrEqual(0);
        expect(cell.top).toBeGreaterThanOrEqual(0);
        expect(cell.right).toBeLessThanOrEqual(page.width);
        expect(cell.bottom).toBeLessThanOrEqual(page.height);
      }
      for (const [i, a] of cells.entries()) {
        for (const b of cells.slice(i + 1)) {
          const apart =
            a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
          expect(apart).toBe(true);
        }
      }
    }
  });

  it("[MAP-30] a figure stays whole on one page; a unit that no longer fits starts the next page, one larger than a page is split", () => {
    // Cells of 102 px: 20 in a row and 20 rows, 400 on a page of 2048 px.
    const pictures = Array.from({ length: 1000 }, () => ({ width: 100, height: 100 }));
    const units = Array.from({ length: 9 }, (_, unit) =>
      Array.from({ length: 50 }, (_, frame) => unit * 50 + frame),
    );
    // One unit larger than a page.
    units.push(Array.from({ length: 550 }, (_, frame) => 450 + frame));
    const { pages } = packPages(pictures, units);
    const pageOf = new Map(
      pages.flatMap((page, number) => page.placements.map(({ index }) => [index, number] as const)),
    );
    expect(pageOf.size).toBe(1000);
    for (const unit of units.slice(0, 9)) {
      expect(new Set(unit.map((index) => pageOf.get(index))).size).toBe(1);
    }
    // All cells are equally tall, so the units keep their order: eight fill page 1, the ninth starts page 2, and the
    // large one does not fit there, starts page 3 and goes on to page 4.
    expect(units.slice(0, 8).every((unit) => pageOf.get(unit[0] ?? -1) === 0)).toBe(true);
    expect(pageOf.get(units[8]?.[0] ?? -1)).toBe(1);
    expect(new Set(units[9]?.map((index) => pageOf.get(index)))).toEqual(new Set([2, 3]));
    for (const page of pages) {
      expect(page.width).toBeLessThanOrEqual(WORLD_ATLAS_PAGE_SIDE);
      expect(page.height).toBeLessThanOrEqual(WORLD_ATLAS_PAGE_SIDE);
    }
    expect(pages).toHaveLength(4);
  });

  it("[MAP-30] an import folder without atlases gets them; a second run changes nothing", async () => {
    const folder = mkdtempSync(join(tmpdir(), "zappaloo-atlas-"));
    folders.push(folder);
    const files = testWorldFiles();
    for (const [path, bytes] of Object.entries(files)) {
      mkdirSync(dirname(join(folder, path)), { recursive: true });
      writeFileSync(join(folder, path), bytes);
    }
    const figures = worldFiguresV3Schema.parse(
      JSON.parse(files["avatar/figures.json"]?.toString() ?? ""),
    ).figures;
    const mapIds = Object.keys(files)
      .filter((path) => path.startsWith("maps/"))
      .map((path) => path.slice(5, -5));

    expect(await ensureAtlases(folder, figures, mapIds)).toBe(true);
    const indexPath = join(folder, WORLD_ATLAS_INDEX);
    const index = worldAtlasIndexSchema.parse(JSON.parse(readFileSync(indexPath, "utf8")));
    // The figures (the NPC's too), the bird and the collection tiles.
    expect(Object.keys(index.figures)).toHaveLength(7);
    expect(Object.keys(index.flyers)).toEqual(["airplane", "bird"]);
    expect(index.pictures["tilesets/portal.png"]).toBeDefined();
    for (const atlas of index.atlases) expect(existsSync(join(folder, atlas.file))).toBe(true);

    const before = statSync(indexPath).mtimeMs;
    expect(await ensureAtlases(folder, figures, mapIds)).toBe(false);
    expect(statSync(indexPath).mtimeMs).toBe(before);
  });

  it("[MAP-30] the atlases of an older layout are replaced by those of the current one", async () => {
    const folder = mkdtempSync(join(tmpdir(), "zappaloo-atlas-"));
    folders.push(folder);
    const files = testWorldFiles();
    for (const [path, bytes] of Object.entries(files)) {
      mkdirSync(dirname(join(folder, path)), { recursive: true });
      writeFileSync(join(folder, path), bytes);
    }
    // The layout of story 6.2k.1: one atlas per figure, its index directly in atlas/.
    mkdirSync(join(folder, "atlas"));
    writeFileSync(join(folder, "atlas", "index.json"), "{}");
    writeFileSync(join(folder, "atlas", "figure-kid-1.png"), "old");
    const figures = worldFiguresV3Schema.parse(
      JSON.parse(files["avatar/figures.json"]?.toString() ?? ""),
    ).figures;
    const mapIds = Object.keys(files)
      .filter((path) => path.startsWith("maps/"))
      .map((path) => path.slice(5, -5));

    expect(await ensureAtlases(folder, figures, mapIds)).toBe(true);
    expect(existsSync(join(folder, WORLD_ATLAS_INDEX))).toBe(true);
    expect(existsSync(join(folder, "atlas", "index.json"))).toBe(false);
    expect(existsSync(join(folder, "atlas", "figure-kid-1.png"))).toBe(false);
  });
});
