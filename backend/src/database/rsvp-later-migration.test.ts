// The migration of "Später" (RSVP-27): a guest who redeemed an invitation before it and has not answered
// counts as having chosen "Später"; everybody else starts without.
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

describe('the "Später" migration (RSVP-27)', () => {
  it("[RSVP-27] marks the guests who redeemed an invitation and have not answered, nobody else (not an invited guest who has not redeemed yet)", () => {
    directory = mkdtempSync(join(tmpdir(), "rsvp-later-migration-"));
    database = openDatabase(join(directory, "zappaloo.db"));
    const sqlite = database.sqlite;
    const files = readdirSync(MIGRATIONS_DIR)
      .filter((file) => file.endsWith(".sql"))
      .sort();
    const apply = (file: string) => {
      sqlite.exec(
        readFileSync(join(MIGRATIONS_DIR, file), "utf8").replaceAll("--> statement-breakpoint", ""),
      );
    };
    for (const file of files.filter((f) => f < "0051_")) apply(file);

    const now = Date.now();
    sqlite
      .prepare(
        "INSERT INTO events (id, name, timezone, default_language, created_at, updated_at) VALUES ('event1', 'Test', 'UTC', 'de', ?, ?)",
      )
      .run(now, now);
    const user = sqlite.prepare(
      "INSERT INTO users (id, username, display_name, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    );
    const membership = sqlite.prepare(
      "INSERT INTO memberships (event_id, user_id, created_at, vip_assignment) VALUES ('event1', ?, ?, ?)",
    );
    // 1: redeemed, unanswered. 2: redeemed, answered. 3: promoted by an admin, unanswered. 4: not a guest.
    // 5: invited, the code not redeemed yet: the account exists and is inactive (ACC-17).
    for (const [id, assignment, status] of [
      [1, "invitation_code", "active"],
      [2, "invitation_code", "active"],
      [3, "admin_promotion", "active"],
      [4, null, "active"],
      [5, "invitation_code", "inactive"],
    ] as const) {
      user.run(id, `user${String(id)}`, `User ${String(id)}`, status, now, now);
      membership.run(id, now, assignment);
    }
    sqlite
      .prepare("INSERT INTO rsvp_answers (event_id, user_id, answered_at) VALUES ('event1', 2, ?)")
      .run(now);

    apply(files.find((f) => f.startsWith("0051_")) ?? "");

    expect(
      sqlite
        .prepare("SELECT user_id AS userId, rsvp_later AS later FROM memberships ORDER BY user_id")
        .all(),
    ).toEqual([
      { userId: 1, later: 1 },
      { userId: 2, later: 0 },
      { userId: 3, later: 0 },
      { userId: 4, later: 0 },
      { userId: 5, later: 0 },
    ]);
  });
});
