// The pictures of a figure for the avatar editor (sw-architecture.md 7.3, 14.4): its standing pose and the frames of
// its walk facing the player. They come from the atlases of the active world (MAP-30): its index names each figure's
// frames and where each frame lies on an atlas page, so the editor loads one index and one or two pages instead of a
// metadata file per figure and every frame on its own. The game draws the same frames with the engine.
import { publicWorldSchema, WORLD_ATLAS_INDEX, worldAtlasIndexSchema } from "@zappaloo/shared";
import type { PublicWorld, WorldAtlasIndex } from "@zappaloo/shared";
import { worldBase } from "../game/world-base.ts";

/** A frame: the picture it lies on and, on an atlas page, its rectangle there. */
export interface FigurePicture {
  url: string;
  width: number;
  height: number;
  /** On an atlas page: where the frame lies and the size of the page. Without it, the frame is the whole picture. */
  page?: { x: number; y: number; width: number; height: number };
}

/** A key that tells two frames apart (their picture and their place on it). */
export function pictureKey(picture: FigurePicture): string {
  return `${picture.url}#${String(picture.page?.x ?? 0)},${String(picture.page?.y ?? 0)}`;
}

export interface FigureArt {
  /** The standing pose, facing the player. */
  stand: FigurePicture;
  /** The walk frames, facing the player, in the order they play. */
  walk: FigurePicture[];
}

/** The pictures per world: keyed by the world's version (its import id), so a new import has its own pictures. */
const cache = new Map<string, Promise<Map<string, FigureArt>>>();

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { credentials: "same-origin" });
  if (!response.ok) throw new Error(`${url} answered ${String(response.status)}`);
  return (await response.json()) as unknown;
}

/** A frame by its path in the package: its rectangle on its atlas page, or the single file when it is not packed. */
function pictureOf(
  index: WorldAtlasIndex,
  base: string,
  path: string,
  size: { width: number; height: number },
): FigurePicture {
  const packed = index.pictures[path];
  if (packed === undefined) return { url: `${base}/${path}`, ...size };
  const atlas = index.atlases.find((candidate) => candidate.file === packed.atlas);
  return {
    url: `${base}/${packed.atlas}`,
    width: packed.width,
    height: packed.height,
    page: {
      x: packed.x,
      y: packed.y,
      width: atlas?.width ?? packed.x + packed.width,
      height: atlas?.height ?? packed.y + packed.height,
    },
  };
}

/** The figures' pictures, read from the atlas index of the world. */
async function artOf(summary: PublicWorld): Promise<Map<string, FigureArt>> {
  const base = worldBase(summary.version);
  const index = worldAtlasIndexSchema.parse(await fetchJson(`${base}/${WORLD_ATLAS_INDEX}`));
  const art = new Map<string, FigureArt>();
  for (const figure of summary.figures) {
    const frames = index.figures[figure.id];
    if (frames === undefined) continue;
    const picture = (path: string) => pictureOf(index, base, path, frames.size);
    art.set(figure.id, {
      stand: picture(frames.standing.south),
      walk: frames.walk.south.map(picture),
    });
  }
  return art;
}

/** The pictures of every figure of the active world; loaded once per world and page load. */
export async function loadFigureArt(): Promise<Map<string, FigureArt>> {
  const summary = publicWorldSchema.nullable().parse(await fetchJson("/api/world"));
  if (summary === null) return new Map();
  let loading = cache.get(summary.version);
  if (loading === undefined) {
    loading = artOf(summary);
    cache.set(summary.version, loading);
    // A failed load is tried again next time.
    loading.catch(() => {
      cache.delete(summary.version);
    });
  }
  return loading;
}

/** Forgets what was loaded (a new world has new pictures; the tests start fresh). */
export function resetFigureArt(): void {
  cache.clear();
}
