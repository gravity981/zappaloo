// Migration 0046 (MAP-33): the platform reads world format version 4 only, so the worlds of older
// format versions (3 and 2) are deleted; a version-4 world that was only the previous one becomes the active one.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MIGRATIONS_DIR, openDatabase } from "./database.ts";
import type { Database } from "./database.ts";

let directory: string | undefined;
let database: Database | undefined;
afterEach(() => {
  database?.close();
  database = undefined;
  if (directory) rmSync(directory, { recursive: true, force: true });
  directory = undefined;
});

const MIGRATION = "0046_world_format_4_only.sql";

interface Row {
  import_id: string;
  role: string;
}

/** Applies the migrations before 0046, lets `seed` add worlds, applies 0046 and returns the remaining rows. */
function migrate(
  seed: (insert: (id: string, event: string, role: string, version: number) => void) => void,
): Row[] {
  directory = mkdtempSync(join(tmpdir(), "world-format-4-migration-"));
  database = openDatabase(join(directory, "zappaloo.db"));
  const sqlite = database.sqlite;
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  expect(files).toContain(MIGRATION);
  for (const file of files.filter((name) => name < MIGRATION)) {
    sqlite.exec(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
  }
  const now = Date.now();
  for (const event of ["event1", "event2"]) {
    sqlite
      .prepare(
        "INSERT INTO events (id, name, timezone, default_language, created_at, updated_at) VALUES (?, 'Test', 'UTC', 'de', ?, ?)",
      )
      .run(event, now, now);
  }
  const insertWorld = sqlite.prepare(
    "INSERT INTO world_packages (import_id, event_id, role, name, format_version, start_map, tile_width, tile_height, imported_at, maps, avatar, has_door, warnings) VALUES (?, ?, ?, 'W', ?, 'start', 16, 16, ?, '[]', '[]', 0, '[]')",
  );
  seed((id, event, role, version) => {
    insertWorld.run(id, event, role, version, now);
  });
  sqlite.exec(readFileSync(join(MIGRATIONS_DIR, MIGRATION), "utf8"));
  return sqlite
    .prepare("SELECT import_id, role FROM world_packages ORDER BY import_id")
    .all() as Row[];
}

describe("the world format 4 migration (MAP-33)", () => {
  it("[MAP-33] keeps only the version-4 world when the previous world is version 3", () => {
    const rows = migrate((insert) => {
      insert("v4", "event1", "active", 4);
      insert("v3", "event1", "previous", 3);
    });
    expect(rows).toEqual([{ import_id: "v4", role: "active" }]);
  });

  it("[MAP-33] deletes an active version-3 world and makes the previous version-4 world active", () => {
    const rows = migrate((insert) => {
      insert("v3", "event1", "active", 3);
      insert("v4", "event1", "previous", 4);
    });
    expect(rows).toEqual([{ import_id: "v4", role: "active" }]);
  });

  it("[MAP-33] leaves an event without a world when only older worlds exist, and touches other events not", () => {
    const rows = migrate((insert) => {
      insert("a", "event1", "active", 3);
      insert("b", "event1", "previous", 2);
      insert("c", "event2", "active", 4);
    });
    expect(rows).toEqual([{ import_id: "c", role: "active" }]);
  });
});
