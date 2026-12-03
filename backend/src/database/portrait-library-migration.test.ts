// The migration of the portraits of the dialogues to the portrait library (CNT-11): every migration before it runs, the
// dialogues get their pictures as before, then the migration moves them into the list.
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

describe("the portrait library migration (CNT-11)", () => {
  it("[CNT-11] one portrait per distinct picture and event, named after the first dialogue that has it, and the dialogues point to it", () => {
    directory = mkdtempSync(join(tmpdir(), "portrait-library-migration-"));
    database = openDatabase(join(directory, "zappaloo.db"));
    const sqlite = database.sqlite;
    const files = readdirSync(MIGRATIONS_DIR)
      .filter((file) => file.endsWith(".sql"))
      .sort();
    const apply = (file: string) => {
      sqlite.exec(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
    };
    const before = files.filter((file) => file < "0047_");
    expect(files.filter((file) => file >= "0047_" && file < "0048_")).toEqual([
      "0047_portrait_library.sql",
    ]);
    for (const file of before) apply(file);

    const now = Date.now();
    const insertEvent = sqlite.prepare(
      "INSERT INTO events (id, name, timezone, default_language, created_at, updated_at) VALUES (?, 'Test', 'UTC', 'de', ?, ?)",
    );
    insertEvent.run("event1", now, now);
    insertEvent.run("event2", now, now);
    const insertDialogue = sqlite.prepare(
      "INSERT INTO dialogues (event_id, id, npc_name, lines, portrait, portrait_mime, updated_at) VALUES (?, ?, ?, '[\"Hallo\"]', ?, ?, ?)",
    );
    const groom = Buffer.from("the groom");
    const priest = Buffer.from("the priest");
    // Two dialogues share a picture (named after the first by id), one has its own, one has none; another event has
    // the same bytes again and gets a portrait of its own.
    insertDialogue.run("event1", "braeutigam-rede", "Bräutigam", groom, "image/png", now);
    insertDialogue.run("event1", "braeutigam-fest", "Bräutigam am Fest", groom, "image/png", now);
    insertDialogue.run("event1", "pfarrer", "Pfarrer Keller", priest, "image/webp", now);
    insertDialogue.run("event1", "koch", "Koch", null, null, now);
    insertDialogue.run("event2", "braeutigam", "Groom", groom, "image/png", now);

    apply("0047_portrait_library.sql");

    const portraits = sqlite
      .prepare(
        "SELECT event_id, name, mime, CAST(picture AS TEXT) AS picture FROM portraits ORDER BY event_id, name",
      )
      .all();
    expect(portraits).toEqual([
      { event_id: "event1", name: "Bräutigam am Fest", mime: "image/png", picture: "the groom" },
      { event_id: "event1", name: "Pfarrer Keller", mime: "image/webp", picture: "the priest" },
      { event_id: "event2", name: "Groom", mime: "image/png", picture: "the groom" },
    ]);
    const links = sqlite
      .prepare(
        "SELECT d.event_id, d.id, p.name AS portrait FROM dialogues d LEFT JOIN portraits p ON p.id = d.portrait_id ORDER BY d.event_id, d.id",
      )
      .all();
    expect(links).toEqual([
      { event_id: "event1", id: "braeutigam-fest", portrait: "Bräutigam am Fest" },
      { event_id: "event1", id: "braeutigam-rede", portrait: "Bräutigam am Fest" },
      { event_id: "event1", id: "koch", portrait: null },
      { event_id: "event1", id: "pfarrer", portrait: "Pfarrer Keller" },
      { event_id: "event2", id: "braeutigam", portrait: "Groom" },
    ]);
    // The old columns are gone.
    const columns = sqlite.prepare("PRAGMA table_info(dialogues)").all() as { name: string }[];
    expect(columns.map((column) => column.name)).not.toContain("portrait");
    expect(columns.map((column) => column.name)).not.toContain("portrait_mime");
  });
});
