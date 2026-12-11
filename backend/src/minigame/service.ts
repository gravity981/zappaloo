// The imported minigames of the event (sw-architecture.md 4.7, MG-11, MG-17, MG-21): importing a package, the
// "Aktiv" switch, removing a game and serving its files. A package is validated before anything is written; it is
// written to a staging folder and moved into place; the database row changes in one transaction with its audit
// entry. A failure leaves the imported game as it was.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { minigameFindingSchema, minigameManifestSchema } from "@zappaloo/shared";
import type {
  MinigameFindingInfo,
  MinigameItem,
  MinigameManifest,
  MinigamePlayItem,
  MinigameStats,
  MinigameUsage,
} from "@zappaloo/shared";
import type { Database } from "../database/database.ts";
import { minigames } from "../database/schema.ts";
import type { Actor, EventService } from "../event/service.ts";
import { isSafePath } from "../packages/archive.ts";
import { checkMinigamePackage } from "./validate.ts";
import type { MinigameFinding } from "./validate.ts";

/** A refused package: nothing was imported, and these are its findings. */
export class MinigameRefused extends Error {
  readonly findings: MinigameFinding[];

  constructor(findings: MinigameFinding[]) {
    super("the minigame package was refused");
    this.name = "MinigameRefused";
    this.findings = findings;
  }
}

/** A game that is not imported. */
export class MinigameNotFound extends Error {
  constructor(id: string) {
    super(`the minigame ${id} is not imported`);
    this.name = "MinigameNotFound";
  }
}

/** The world's objects that name a game: the service of the world gives them. */
/** The statistics of a game's results for the admin's list (MG-17). */
export interface MinigameStatsSource {
  stats(manifest: MinigameManifest): MinigameStats;
}

export interface MinigameUsageSource {
  minigameUsage(): Map<string, MinigameUsage[]>;
}

/** An imported game as the platform reads it. */
export interface ImportedMinigame {
  id: string;
  importId: string;
  manifest: MinigameManifest;
  active: boolean;
  importedAt: Date;
  sizeBytes: number;
  warnings: MinigameFinding[];
}

const warningsSchema = z.array(minigameFindingSchema);

export class MinigameService {
  readonly #database: Database;
  readonly #event: EventService;
  readonly #eventsDir: string;
  readonly #usage: MinigameUsageSource;
  readonly #stats: MinigameStatsSource;
  readonly #now: () => Date;
  /** The end of the imports and removals so far: each one waits for the one before it. */
  #queue: Promise<unknown> = Promise.resolve();

  constructor(
    database: Database,
    event: EventService,
    eventsDir: string,
    usage: MinigameUsageSource,
    stats: MinigameStatsSource,
    now: () => Date = () => new Date(),
  ) {
    this.#database = database;
    this.#event = event;
    this.#eventsDir = eventsDir;
    this.#usage = usage;
    this.#stats = stats;
    this.#now = now;
  }

  /** The folder that holds the packages of the event: one folder per game, one per import in it. */
  get directory(): string {
    return join(this.#eventsDir, this.#event.eventId, "minigames");
  }

  /** The games the event has imported, by their ids. */
  all(): ImportedMinigame[] {
    return this.#database.db
      .select()
      .from(minigames)
      .where(eq(minigames.eventId, this.#event.eventId))
      .all()
      .map((row) => ({
        id: row.id,
        importId: row.importId,
        manifest: minigameManifestSchema.parse(JSON.parse(row.manifest)),
        active: row.active,
        importedAt: row.importedAt,
        sizeBytes: row.sizeBytes,
        warnings: warningsSchema.parse(JSON.parse(row.warnings)) as MinigameFinding[],
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  /** One imported game, or undefined. */
  get(id: string): ImportedMinigame | undefined {
    return this.all().find((game) => game.id === id);
  }

  /** The active games as a guest starts them: what the confirmation and the frame need (MG-24, MG-01). */
  playable(): MinigamePlayItem[] {
    return this.all()
      .filter((game) => game.active)
      .map((game) => {
        const { manifest } = game;
        const thumbnail = manifest.presentation?.thumbnail;
        return {
          id: game.id,
          name: manifest.name,
          version: manifest.version,
          description: manifest.description,
          orientation: manifest.presentation?.orientation ?? "any",
          thumbnail:
            thumbnail === undefined ? null : minigameFileUrl(game.id, game.importId, thumbnail),
          entrypoint: minigameFileUrl(game.id, game.importId, manifest.entrypoint),
        };
      });
  }

  /** The list the admin page shows (MG-17). */
  list(): MinigameItem[] {
    const usage = this.#usage.minigameUsage();
    return this.all().map((game) =>
      toItem(game, usage.get(game.id) ?? [], this.#stats.stats(game.manifest)),
    );
  }

  /**
   * Imports a package (MG-17). A new id adds a game, inactive; a known id replaces its version and keeps its
   * switch. Throws `MinigameRefused` with every finding when the package is not valid; then nothing has changed.
   */
  importPackage(archive: Buffer, actor: Actor): Promise<{ id: string; replaced: boolean }> {
    return this.#exclusive(() => this.#importPackage(archive, actor));
  }

  async #importPackage(archive: Buffer, actor: Actor): Promise<{ id: string; replaced: boolean }> {
    const check = checkMinigamePackage(archive);
    if (!check.ok) throw new MinigameRefused(check.findings);
    const { manifest, files, warnings } = check.package;
    const id = manifest.id;

    const importId = randomUUID();
    // A staging folder starts with a dot: no game id does, so it never collides with a game's folder.
    const staging = join(this.directory, `.staging-${importId}`);
    const target = join(this.directory, id, importId);
    const previous = this.get(id);
    const importedAt = this.#now();
    let sizeBytes = 0;
    for (const bytes of files.values()) sizeBytes += bytes.length;
    try {
      await mkdir(staging, { recursive: true });
      for (const [path, data] of files) {
        await mkdir(dirname(join(staging, path)), { recursive: true });
        await writeFile(join(staging, path), data);
      }
      await mkdir(dirname(target), { recursive: true });
      await rename(staging, target);
      this.#database.db.transaction((tx) => {
        const row = {
          importId,
          manifest: JSON.stringify(manifest),
          importedAt,
          sizeBytes,
          warnings: JSON.stringify(warnings),
        };
        // The same row for a new game (inactive) and for a replacement, which keeps its switch.
        tx.insert(minigames)
          .values({ eventId: this.#event.eventId, id, active: false, ...row })
          .onConflictDoUpdate({ target: [minigames.eventId, minigames.id], set: row })
          .run();
        this.#event.audit(
          actor,
          "minigame.import",
          {
            minigameId: id,
            name: manifest.name,
            version: manifest.version,
            replaced: previous !== undefined,
          },
          tx,
        );
      });
    } catch (error) {
      // Nothing was committed: the new package's files go, and the game stays as it was.
      await rm(staging, { recursive: true, force: true });
      await rm(target, { recursive: true, force: true });
      throw error;
    }
    // The replaced version's files are no longer read. A failure to remove them leaves a folder behind, which is
    // harmless; it must not undo or report the import, which has been committed.
    if (previous !== undefined) {
      await rm(join(this.directory, id, previous.importId), { recursive: true, force: true }).catch(
        () => undefined,
      );
    }
    return { id, replaced: previous !== undefined };
  }

  /** Switches a game on or off (MG-21). Switching to the state it has changes and audits nothing. */
  setActive(id: string, active: boolean, actor: Actor): void {
    const game = this.get(id);
    if (game === undefined) throw new MinigameNotFound(id);
    if (game.active === active) return;
    this.#database.db.transaction((tx) => {
      tx.update(minigames)
        .set({ active })
        .where(and(eq(minigames.eventId, this.#event.eventId), eq(minigames.id, id)))
        .run();
      this.#event.audit(
        actor,
        active ? "minigame.enable" : "minigame.disable",
        { minigameId: id, name: game.manifest.name },
        tx,
      );
    });
  }

  /**
   * Removes a game and its package (MG-17). Its results and progress are keyed by the id alone and stay, hidden,
   * until a package with the same id is imported again.
   */
  remove(id: string, actor: Actor): Promise<void> {
    return this.#exclusive(async () => {
      const game = this.get(id);
      if (game === undefined) throw new MinigameNotFound(id);
      this.#database.db.transaction((tx) => {
        tx.delete(minigames)
          .where(and(eq(minigames.eventId, this.#event.eventId), eq(minigames.id, id)))
          .run();
        // The name stays in the entry, so "Zuletzt" names the game after it is gone (story 7e).
        this.#event.audit(
          actor,
          "minigame.remove",
          { minigameId: id, name: game.manifest.name },
          tx,
        );
      });
      await rm(join(this.directory, id), { recursive: true, force: true }).catch(() => undefined);
    });
  }

  /**
   * One file of the imported version of a game (MG-18). Only the current import answers, and only a file inside
   * its folder: the path cannot reach anything else, whatever it encodes.
   */
  async file(id: string, importId: string, path: string): Promise<Buffer | undefined> {
    if (!isSafePath(path)) return undefined;
    const game = this.get(id);
    if (game?.importId !== importId) return undefined;
    const root = resolve(this.directory, id, importId);
    const full = resolve(root, path);
    if (!full.startsWith(root + sep)) return undefined;
    try {
      return await readFile(full);
    } catch {
      return undefined;
    }
  }

  #exclusive<T>(work: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(work);
    this.#queue = run.catch(() => undefined);
    return run;
  }
}

/** The list entry of a game. */
function toItem(
  game: ImportedMinigame,
  usedBy: MinigameUsage[],
  stats: MinigameStats,
): MinigameItem {
  const { manifest } = game;
  const thumbnail = manifest.presentation?.thumbnail;
  const warnings: MinigameFindingInfo[] = game.warnings;
  return {
    id: game.id,
    name: manifest.name,
    version: manifest.version,
    description: manifest.description,
    author: manifest.author,
    engine: { name: manifest.engine.name, version: manifest.engine.version },
    scoring: manifest.scoring,
    variantLabel: manifest.variantLabel ?? null,
    variants: (manifest.variants ?? []).map((variant) => ({
      id: variant.id,
      name: variant.name,
      requires: variant.requires ?? [],
    })),
    orientation: manifest.presentation?.orientation ?? "any",
    credits: manifest.credits ?? null,
    thumbnail: thumbnail === undefined ? null : minigameFileUrl(game.id, game.importId, thumbnail),
    entrypoint: minigameFileUrl(game.id, game.importId, manifest.entrypoint),
    active: game.active,
    importId: game.importId,
    importedAt: game.importedAt.toISOString(),
    sizeBytes: game.sizeBytes,
    warnings,
    stats,
    usedBy,
  };
}

/** The address of a file of a game's import (MG-18). */
export function minigameFileUrl(id: string, importId: string, path: string): string {
  return `/minigames/${id}/${importId}/${path}`;
}
