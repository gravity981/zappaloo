// Authenticated transport for the active world (MAP-10, AVA-02). Preparation is shared with the engine so that
// preview adapters can provide local package data and a different asset URL resolver.
import { publicWorldSchema, WORLD_ATLAS_INDEX } from "@zappaloo/shared";
import { prepareWorld, type LoadedWorld } from "@zappaloo/game-engine";
import { worldBase } from "./world-base.ts";

export { worldBase };

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { credentials: "same-origin" });
  if (!response.ok) throw new Error(`${url} answered ${String(response.status)}`);
  return (await response.json()) as unknown;
}

/** Loads the active world; undefined when no world is imported. */
export async function loadWorld(): Promise<LoadedWorld | undefined> {
  const summary = publicWorldSchema.nullable().parse(await fetchJson("/api/world"));
  if (summary === null) return undefined;
  const base = worldBase(summary.version);
  // The maps and the atlas index are independent of each other: they are read in parallel. The index names the
  // frames of the figures and of the flyers, and the atlas pages the pictures are drawn from (MAP-30).
  const [maps, atlas] = await Promise.all([
    Promise.all(
      summary.maps.map(async (id) => [id, await fetchJson(`${base}/maps/${id}.json`)] as const),
    ).then((entries) => new Map<string, unknown>(entries)),
    fetchJson(`${base}/${WORLD_ATLAS_INDEX}`),
  ]);

  return prepareWorld({
    summary,
    maps,
    atlas,
    resolveAsset: (path) => `${base}/${path}`,
  });
}
