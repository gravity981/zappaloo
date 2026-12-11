// The achievement "Gäste kennengelernt" (ACH-08, ACH-09; story 7.2h): the trigger in the editor, the guests a player
// meets by opening their guest dialogue, the unlock with its card, the guests met earlier, and the admin's reset.
import { afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import type { AchievementsAdmin, AchievementsResponse, Role } from "@zappaloo/shared";
import {
  achievementUnlocks,
  companionAttendance,
  companions,
  programItems,
  rsvpAttendance,
  worldGuestsMet,
} from "../database/schema.ts";
import { createTestApp, signIn } from "../test-support.ts";
import type { TestContext } from "../test-support.ts";
import { buildTestWorld } from "../world/build.ts";

let context: TestContext | undefined;
afterEach(async () => {
  await context?.close();
  context = undefined;
});

type Headers = Record<string, string>;

const icon = () =>
  sharp({ create: { width: 16, height: 16, channels: 4, background: "#e0a81c" } })
    .png()
    .toBuffer()
    .then((bytes) => bytes.toString("base64"));

/** An app with the test world and an admin; `guest` makes an attending vip with a figure, `meet` opens a dialogue. */
async function setup() {
  const ctx = await createTestApp();
  context = ctx;
  ctx.event.setSetting("platformOpen", true, "cli");
  const admin = await signIn(ctx, "boss", ["admin"]);
  const imported = await ctx.app.inject({
    method: "POST",
    url: "/api/admin/world",
    headers: { ...admin, "content-type": "application/vnd.zappaloo.world" },
    payload: buildTestWorld(),
  });
  expect(imported.statusCode).toBe(200);
  const { db } = ctx.database;
  const item = db
    .insert(programItems)
    .values({ eventId: "event1", name: "Trauung", createdAt: new Date() })
    .returning({ id: programItems.id })
    .get().id;
  const idOf = async (headers: Headers) =>
    (await ctx.app.inject({ url: "/api/session", headers })).json<{ user: { id: number } }>().user
      .id;
  /** A vip who accepted the RSVP and chose a figure: a figure in the world for the others (PRES-01). */
  const guest = async (name: string, roles: Role[] = ["vip"]) => {
    const headers = await signIn(ctx, name, roles);
    await ctx.app.inject({
      method: "PUT",
      url: "/api/avatar/me",
      headers,
      payload: { figure: "wedding-guest" },
    });
    const id = await idOf(headers);
    db.insert(rsvpAttendance)
      .values({ eventId: "event1", userId: id, programItemId: item, attending: true })
      .run();
    return { headers, id, key: `u${String(id)}` };
  };
  /** An approved, attending companion of `host` with a figure of their own. */
  const companion = (host: number, name: string) => {
    const id = db
      .insert(companions)
      .values({
        eventId: "event1",
        hostUserId: host,
        name,
        status: "approved",
        avatarFigure: "wedding-guest",
        createdAt: new Date(),
      })
      .returning({ id: companions.id })
      .get().id;
    db.insert(companionAttendance)
      .values({ eventId: "event1", companionId: id, programItemId: item, attending: true })
      .run();
    return `c${String(id)}`;
  };
  const meet = (headers: Headers, key: string) =>
    ctx.app.inject({ method: "POST", url: `/api/world/guests/${key}/meet`, headers });
  const achievement = async (title: string, count: string) =>
    ctx.app.inject({
      method: "POST",
      url: "/api/admin/achievements",
      headers: admin,
      payload: {
        title,
        text: null,
        hint: null,
        trigger: { kind: "guests", target: count },
        icon: await icon(),
      },
    });
  const unlocked = async (headers: Headers) =>
    (await ctx.app.inject({ url: "/api/achievements", headers }))
      .json<AchievementsResponse>()
      .achievements.filter((entry) => entry.unlockedAt !== null)
      .map((entry) => entry.title);
  return { ctx, admin, guest, companion, meet, achievement, unlocked };
}

describe("the achievement «Gäste kennengelernt» (ACH-08)", () => {
  it("[ACH-08][ACH-06] the editor takes a number from 1 to 100 per achievement, each number once", async () => {
    const { ctx, admin, achievement } = await setup();
    expect((await achievement("Gesellig", "10")).statusCode).toBe(200);
    expect((await achievement("Sehr gesellig", "25")).statusCode).toBe(200);
    for (const wrong of ["0", "101", "zehn", "010"]) {
      const refused = await achievement("Falsch", wrong);
      expect(refused.statusCode).toBe(422);
      expect(refused.json()).toMatchObject({ error: { code: "achievement_trigger_not_found" } });
    }
    const twice = await achievement("Doppelt", "10");
    expect(twice.statusCode).toBe(409);
    expect(twice.json()).toMatchObject({ error: { code: "achievement_trigger_taken" } });
    const list = (
      await ctx.app.inject({ url: "/api/admin/achievements", headers: admin })
    ).json<AchievementsAdmin>();
    expect(
      list.achievements.map((item) => [item.title, item.trigger, item.triggerLabel, item.missing]),
    ).toEqual([
      ["Gesellig", { kind: "guests", target: "10" }, "10", false],
      ["Sehr gesellig", { kind: "guests", target: "25" }, "25", false],
    ]);
  });

  it("[ACH-08][ACH-04] each guest counts once, and the guest dialogue that reaches the number unlocks it with its card", async () => {
    const { guest, companion, meet, achievement, unlocked } = await setup();
    expect((await achievement("Zwei", "2")).statusCode).toBe(200);
    expect((await achievement("Drei", "3")).statusCode).toBe(200);
    const player = await guest("anna");
    const ben = await guest("ben");
    const lea = await guest("lea");
    // A companion of another guest with a figure of their own counts (ACH-08).
    const mia = companion(lea.id, "Mia");

    const first = await meet(player.headers, ben.key);
    expect(first.statusCode).toBe(200);
    expect(first.json()).toEqual({ unlocked: [] });
    // The same guest again does not count twice.
    expect((await meet(player.headers, ben.key)).json()).toEqual({ unlocked: [] });
    const second = (await meet(player.headers, mia)).json<{ unlocked: { title: string }[] }>();
    expect(second.unlocked.map((entry) => entry.title)).toEqual(["Zwei"]);
    const third = (await meet(player.headers, lea.key)).json<{
      unlocked: { title: string; picture: string | null }[];
    }>();
    expect(third.unlocked.map((entry) => entry.title)).toEqual(["Drei"]);
    expect(third.unlocked[0]?.picture).toMatch(/^\/api\/achievements\/.+\/icon\?v=/);
    expect(await unlocked(player.headers)).toEqual(["Zwei", "Drei"]);
    // Only the player's own count: Ben met nobody.
    expect(await unlocked(ben.headers)).toEqual([]);
  });

  it("[ACH-08] the server counts only a guest who is a figure for the player now, not their own accompanying person", async () => {
    const { ctx, guest, companion, meet } = await setup();
    const player = await guest("anna");
    const ben = await guest("ben");
    const own = companion(player.id, "Mia");
    const notThere = await signIn(ctx, "zora", ["vip"]);
    const zoraKey = `u${String(
      (await ctx.app.inject({ url: "/api/session", headers: notThere })).json<{
        user: { id: number };
      }>().user.id,
    )}`;
    for (const key of [own, zoraKey, player.key, "u99999", "c99999", "npc:kuester"]) {
      const refused = await meet(player.headers, key);
      expect(refused.statusCode).toBe(404);
      expect(refused.json()).toMatchObject({ error: { code: "guest_not_found" } });
    }
    expect((await meet(player.headers, ben.key)).statusCode).toBe(200);
    expect(
      ctx.database.db
        .select({ key: worldGuestsMet.guestKey })
        .from(worldGuestsMet)
        .all()
        .map((row) => row.key),
    ).toEqual([ben.key]);
    // Without a sign-in nothing is counted.
    expect(
      (await ctx.app.inject({ method: "POST", url: `/api/world/guests/${ben.key}/meet` }))
        .statusCode,
    ).toBe(401);
  });

  it("[ACH-08] guests met before the achievement was made unlock it in the guest's list, and a guest who left still counts", async () => {
    const { ctx, admin, guest, meet, achievement, unlocked } = await setup();
    const player = await guest("anna");
    const ben = await guest("ben");
    const lea = await guest("lea");
    await meet(player.headers, ben.key);
    await meet(player.headers, lea.key);
    expect((await meet(lea.headers, player.key)).statusCode).toBe(200);
    // Lea's account is deleted afterwards by the admin: she still counts for the player (ACH-08), and the guests she
    // met herself are deleted with her account (ACH-09).
    expect(
      (
        await ctx.app.inject({
          method: "DELETE",
          url: `/api/admin/users/${String(lea.id)}`,
          headers: admin,
        })
      ).statusCode,
    ).toBeLessThan(300);
    expect(
      ctx.database.db.select().from(worldGuestsMet).where(eq(worldGuestsMet.userId, lea.id)).all(),
    ).toEqual([]);
    expect((await achievement("Zwei", "2")).statusCode).toBe(200);
    expect(await unlocked(player.headers)).toEqual(["Zwei"]);
  });
});

describe("the admin's reset of the guests met (ACH-09)", () => {
  it("[ACH-09] lists who has met guests and resets one person: their guests go and their achievements «Gäste kennengelernt» lock again", async () => {
    const { ctx, admin, guest, meet, achievement, unlocked } = await setup();
    expect((await achievement("Eins", "1")).statusCode).toBe(200);
    const player = await guest("anna");
    const other = await guest("ben");
    await meet(player.headers, other.key);
    await meet(other.headers, player.key);
    // Another achievement of the player stays unlocked.
    ctx.database.db
      .insert(achievementUnlocks)
      .values({
        eventId: "event1",
        userId: player.id,
        achievementId: "other",
        unlockedAt: new Date(),
      })
      .run();
    expect(await unlocked(player.headers)).toEqual(["Eins"]);

    const people = await ctx.app.inject({
      url: "/api/admin/achievements/guests-met",
      headers: admin,
    });
    expect(people.statusCode).toBe(200);
    expect(people.json()).toEqual({
      people: [
        { id: player.id, name: "anna", username: "anna", count: 1 },
        { id: other.id, name: "ben", username: "ben", count: 1 },
      ],
    });

    const reset = await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/achievements/guests-met/${String(player.id)}`,
      headers: admin,
    });
    expect(reset.statusCode).toBe(200);
    expect(reset.json()).toEqual({
      people: [{ id: other.id, name: "ben", username: "ben", count: 1 }],
    });
    expect(await unlocked(player.headers)).toEqual([]);
    expect(await unlocked(other.headers)).toEqual(["Eins"]);
    expect(
      ctx.database.db
        .select({ id: achievementUnlocks.achievementId })
        .from(achievementUnlocks)
        .where(eq(achievementUnlocks.userId, player.id))
        .all(),
    ).toEqual([{ id: "other" }]);
    const audit = ctx.event
      .auditEntries()
      .find((entry) => entry.action === "achievement.guests_reset");
    expect(audit?.details).toEqual({ userId: player.id });
  });

  it("[ACH-09] the reset of a person who is not in the event is refused and not audited", async () => {
    const { ctx, admin } = await setup();
    const refused = await ctx.app.inject({
      method: "DELETE",
      url: "/api/admin/achievements/guests-met/99999",
      headers: admin,
    });
    expect(refused.statusCode).toBe(404);
    expect(refused.json()).toMatchObject({ error: { code: "user_not_found" } });
    expect(
      ctx.event.auditEntries().some((entry) => entry.action === "achievement.guests_reset"),
    ).toBe(false);
  });

  it("[ACH-09] only an admin lists and resets", async () => {
    const { ctx, guest } = await setup();
    const player = await guest("anna");
    expect(
      (await ctx.app.inject({ url: "/api/admin/achievements/guests-met", headers: player.headers }))
        .statusCode,
    ).toBe(403);
    expect(
      (
        await ctx.app.inject({
          method: "DELETE",
          url: `/api/admin/achievements/guests-met/${String(player.id)}`,
          headers: player.headers,
        })
      ).statusCode,
    ).toBe(403);
  });
});
