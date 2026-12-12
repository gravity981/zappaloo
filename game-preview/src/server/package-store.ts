import { randomUUID } from "node:crypto";
import { isSafePath } from "../../../backend/src/packages/archive.ts";
import { checkWorldPackage } from "../../../backend/src/world/validate.ts";
import { AtlasPictureError, buildAtlases } from "../../../backend/src/world/atlas.ts";
import { flyerFolders } from "../../../backend/src/world/flyers.ts";
import type { WorldFinding } from "../../../backend/src/world/findings.ts";
import {
  WORLD_FLYER_FOLDER,
  WORLD_LOADING_ANIMATION,
  loadingSummary,
  WORLD_LOADING_SOUND,
  WORLD_LOADING_STILL,
  type PublicWorld,
} from "@zappaloo/shared";

const PACKAGE_TTL_MS = 30 * 60 * 1000;

interface StoredPackage {
  files: Map<string, Buffer>;
  lastUsedAt: number;
}

export interface PreviewPackage {
  token: string;
  summary: PublicWorld;
  findings: WorldFinding[];
}

export type PackageUpload =
  { ok: true; preview: PreviewPackage } | { ok: false; findings: WorldFinding[] };

/**
 * Keeps only validated package files in memory, with the atlases the platform would build at import (MAP-30), so the
 * engine loads a preview as it loads the active world; no filesystem paths are accepted.
 */
export class PreviewPackageStore {
  #packages = new Map<string, StoredPackage>();
  /** The packages a preview shows: they are kept whatever their age (the status advertises them). */
  #pinned = new Set<string>();

  /** Keeps a package while it is shown, however long it has been idle. */
  pin(token: string): void {
    this.#pinned.add(token);
  }

  /** Lets a package expire again, once it is no longer shown. */
  unpin(token: string): void {
    this.#pinned.delete(token);
  }

  async upload(archive: Buffer): Promise<PackageUpload> {
    this.#expire();
    const result = checkWorldPackage(archive);
    if (!result.ok) return { ok: false, findings: result.findings };
    const { files } = result.package;
    let atlases: Map<string, Buffer>;
    try {
      atlases = await buildAtlases({
        figures: result.package.figures,
        mapIds: result.package.mapIds,
        read: (path) => files.get(path),
        flyers: [...flyerFolders(files.keys()).keys()].sort(),
      });
    } catch (error) {
      // A picture that cannot be decoded is a finding, as at the import (story 6.2n).
      if (error instanceof AtlasPictureError) return { ok: false, findings: [error.finding()] };
      throw error;
    }

    const token = randomUUID();
    this.#packages.set(token, { files: new Map([...files, ...atlases]), lastUsedAt: Date.now() });
    return {
      ok: true,
      preview: {
        token,
        summary: {
          version: token,
          name: result.package.manifest.name,
          startMap: result.package.manifest.startMap,
          tileWidth: result.package.manifest.tileWidth,
          tileHeight: result.package.manifest.tileHeight,
          maps: result.package.mapIds,
          figures: result.package.figures,
          formatVersion: result.package.manifest.formatVersion,
          flyers: [...result.package.files.keys()].some((path) =>
            path.startsWith(WORLD_FLYER_FOLDER),
          ),
          loading: loadingSummary(
            result.package.files.get(WORLD_LOADING_ANIMATION)?.toString("utf8"),
            result.package.files.has(WORLD_LOADING_STILL),
            result.package.files.has(WORLD_LOADING_SOUND),
          ),
          // A preview has no installation: the presets of the maps apply (MAP-15).
          actions: [],
          collected: [],
          // The preview shows every item, also those of quests that start with a talk (decision 11, epic 6.4).
          hiddenCollectibles: [],
          // ... and no dialogues: the NPCs show no speech bubble (GAME-37, CNT-09), and no dialogue names an object.
          npcs: [],
          dialogues: [],
          greetings: [],
          // ... and no welcome dialogue (GAME-17).
          welcomeDialogue: null,
          indicators: [],
        },
        findings: result.findings,
      },
    };
  }

  file(token: string, path: string): Buffer | undefined {
    this.#expire();
    if (!isSafePath(path)) return undefined;
    const stored = this.#packages.get(token);
    if (stored === undefined) return undefined;
    stored.lastUsedAt = Date.now();
    return stored.files.get(path);
  }

  delete(token: string): boolean {
    this.#pinned.delete(token);
    return this.#packages.delete(token);
  }

  clear(): void {
    this.#packages.clear();
    this.#pinned.clear();
  }

  #expire(): void {
    const expiresBefore = Date.now() - PACKAGE_TTL_MS;
    for (const [token, stored] of this.#packages) {
      if (!this.#pinned.has(token) && stored.lastUsedAt < expiresBefore) {
        this.#packages.delete(token);
      }
    }
  }
}
