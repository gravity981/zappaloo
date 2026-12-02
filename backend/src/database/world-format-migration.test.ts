// Migration 0040 (MAP-31): the platform reads world format version 3 only, so the worlds of older
// format versions are deleted; a version-3 world that was only the previous one becomes the active one.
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

const MIGRATION = "0040_world_format_3_only.sql";

interface Row {
  import_id: string;
  role: string;
}

/** Applies the migrations before 0040, lets `seed` add worlds, applies 0040 and returns the remaining rows. */
function migrate(
  seed: (insert: (id: string, event: string, role: string, version: number) => void) => void,
): Row[] {
  directory = mkdtempSync(join(tmpdir(), "world-format-migration-"));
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

describe("the world format migration (MAP-31)", () => {
  it("[MAP-31] keeps only the version-3 world when the previous world is version 2", () => {
    const rows = migrate((insert) => {
      insert("v3", "event1", "active", 3);
      insert("v2", "event1", "previous", 2);
    });
    expect(rows).toEqual([{ import_id: "v3", role: "active" }]);
  });

  it("[MAP-31] deletes an active version-2 world and makes the previous version-3 world active", () => {
    const rows = migrate((insert) => {
      insert("v2", "event1", "active", 2);
      insert("v3", "event1", "previous", 3);
    });
    expect(rows).toEqual([{ import_id: "v3", role: "active" }]);
  });

  it("[MAP-31] leaves an event without a world when only version-2 worlds exist, and touches other events not", () => {
    const rows = migrate((insert) => {
      insert("a", "event1", "active", 2);
      insert("b", "event1", "previous", 2);
      insert("c", "event2", "active", 3);
      insert("d", "event2", "previous", 3);
    });
    expect(rows).toEqual([
      { import_id: "c", role: "active" },
      { import_id: "d", role: "previous" },
    ]);
  });
});
