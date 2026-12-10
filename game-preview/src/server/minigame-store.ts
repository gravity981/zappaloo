// The minigame packages the game preview serves (MG-20): validated by the platform's own validator, kept in
// memory and served file by file to the sandboxed frame. Like the world store, it never takes a file system
// path from a request, and a package expires when it has not been used for 30 minutes (unless it is shown).
import { randomUUID } from "node:crypto";
import { checkMinigamePackage } from "../../../backend/src/minigame/validate.ts";
import type { MinigameFinding } from "../../../backend/src/minigame/validate.ts";
import { isSafePath } from "../../../backend/src/packages/archive.ts";
import type { MinigameManifest } from "@zappaloo/shared";

const PACKAGE_TTL_MS = 30 * 60 * 1000;

interface StoredPackage {
  files: Map<string, Buffer>;
  lastUsedAt: number;
}

/** What the preview page needs to run a package: the manifest, where its entrypoint is and the validator's findings. */
export interface MinigamePreviewPackage {
  token: string;
  manifest: MinigameManifest;
  findings: MinigameFinding[];
}

export type MinigameUpload =
  { ok: true; preview: MinigamePreviewPackage } | { ok: false; findings: MinigameFinding[] };

export class MinigamePackageStore {
  #packages = new Map<string, StoredPackage>();
  #pinned = new Set<string>();

  pin(token: string): void {
    this.#pinned.add(token);
  }

  upload(archive: Buffer): Promise<MinigameUpload> {
    this.#expire();
    const result = checkMinigamePackage(archive);
    if (!result.ok) return Promise.resolve({ ok: false, findings: result.findings });
    const token = randomUUID();
    this.#packages.set(token, { files: result.package.files, lastUsedAt: Date.now() });
    return Promise.resolve({
      ok: true,
      preview: { token, manifest: result.package.manifest, findings: result.findings },
    });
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
