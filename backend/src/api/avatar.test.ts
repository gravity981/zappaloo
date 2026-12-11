// The avatar editor's API (AVA-01, AVA-02; sw-architecture.md 7.3): which figures a person may choose by the tiers
// and the roles, the choice, the fallback, and the companions.
import { afterEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import sharp from "sharp";
import type { AvatarResponse, GuestFiguresResponse, Role } from "@zappaloo/shared";
import {
  companionAttendance,
  companions,
  membershipRoles,
  memberships,
  programItems,
  rsvpAttendance,
} from "../database/schema.ts";
import { createTestApp, signIn } from "../test-support.ts";
import type { TestContext } from "../test-support.ts";
import { buildArchive } from "../packages/build.ts";
import { buildTestWorld, testWorldFiles } from "../world/build.ts";

let context: TestContext | undefined;
afterEach(async () => {
  await context?.close();
  context = undefined;
});

type Headers = Record<string, string>;

/** An app with the test world, whose figures are tier1: wedding-guest, male-guest, kid; tier2: crew; tier3: pastor. */
async function setup(): Promise<{ ctx: TestContext; admin: Headers }> {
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
  return { ctx, admin };
}

const get = async (ctx: TestContext, headers: Headers) =>
  (await ctx.app.inject({ url: "/api/avatar", headers })).json<AvatarResponse>();
const put = (ctx: TestContext, headers: Headers, person: string, figure: string) =>
  ctx.app.inject({ method: "PUT", url: `/api/avatar/${person}`, headers, payload: { figure } });
const idsOf = (response: AvatarResponse, person = "me") =>
  response.persons.find((item) => item.id === person)?.figures.map((figure) => figure.id);

/** The id of the signed-in user. */
async function idOf(ctx: TestContext, headers: Headers): Promise<number> {
  const session = await ctx.app.inject({ url: "/api/session", headers });
  return session.json<{ user: { id: number } }>().user.id;
}

async function userWith(ctx: TestContext, name: string, roles: Role[]) {
  return signIn(ctx, name, roles);
}

describe("the avatar editor's figures (AVA-01, AVA-02)", () => {
  it("[AVA-01] a vip may choose the tier1 figures with their kinds; the tier stays on the server", async () => {
    const { ctx } = await setup();
    const vip = await userWith(ctx, "gast", ["vip"]);
    const response = await get(ctx, vip);
    expect(idsOf(response)).toEqual(["wedding-guest", "male-guest", "kid"]);
    const [me] = response.persons;
    expect(me?.figures.map((figure) => figure.type)).toEqual(["female", "male", "child"]);
    expect(JSON.stringify(response)).not.toContain("tier");
  });

  it("[AVA-01] the tiers are exact: staff chooses tier2, an admin tier3, and a user with several roles the union", async () => {
    const { ctx } = await setup();
    expect(idsOf(await get(ctx, await userWith(ctx, "crew", ["staff"])))).toEqual(["crew"]);
    expect(idsOf(await get(ctx, await userWith(ctx, "chef", ["admin"])))).toEqual(["pastor"]);
    const both = await userWith(ctx, "beides", ["vip", "staff"]);
    expect(idsOf(await get(ctx, both))).toEqual(["wedding-guest", "male-guest", "kid", "crew"]);
    // The crew figure's kind is «other», which is a kind like the others.
    const crew = (await get(ctx, both)).persons[0]?.figures.find((figure) => figure.id === "crew");
    expect(crew?.type).toBe("other");
  });

  it("[AVA-02] a choice is stored; until then the first figure the person may choose applies", async () => {
    const { ctx } = await setup();
    const vip = await userWith(ctx, "gast", ["vip"]);
    const before = (await get(ctx, vip)).persons[0];
    expect(before).toMatchObject({ figure: "wedding-guest", chosen: false });
    const chosen = await put(ctx, vip, "me", "kid");
    expect(chosen.statusCode).toBe(200);
    expect((await get(ctx, vip)).persons[0]).toMatchObject({ figure: "kid", chosen: true });
  });

  it("[AVA-01][AVA-02] a staff-only user in a world without tier2 figures gets the tier1 figures and may choose one", async () => {
    // The test world's tier2 figure becomes tier1: the world has no figure for staff (decision 2 of 5l).
    const files = testWorldFiles();
    const figures = JSON.parse(files["avatar/figures.json"]?.toString("utf8") ?? "{}") as {
      figures: { id: string; tier: string }[];
    };
    for (const figure of figures.figures) if (figure.id === "crew") figure.tier = "tier1";
    files["avatar/figures.json"] = Buffer.from(JSON.stringify(figures));
    const ctx = await createTestApp();
    context = ctx;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const imported = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world",
      headers: { ...admin, "content-type": "application/vnd.zappaloo.world" },
      payload: buildArchive(files),
    });
    expect(imported.statusCode).toBe(200);
    const crew = await userWith(ctx, "crew", ["staff"]);
    expect(idsOf(await get(ctx, crew))).toEqual(["wedding-guest", "male-guest", "kid", "crew"]);
    expect((await put(ctx, crew, "me", "kid")).statusCode).toBe(200);
    expect((await get(ctx, crew)).persons[0]).toMatchObject({ figure: "kid", chosen: true });
  });

  it("[AVA-01] a vip-only user cannot choose a tier2 figure, even though the world has one", async () => {
    const { ctx } = await setup();
    const vip = await userWith(ctx, "gast", ["vip"]);
    expect((await put(ctx, vip, "me", "crew")).statusCode).toBe(403);
    expect(idsOf(await get(ctx, vip))).not.toContain("crew");
  });

  it("[AVA-01] the server refuses a figure the person may not choose, one the world does not have, and a stranger's companion", async () => {
    const { ctx } = await setup();
    const vip = await userWith(ctx, "gast", ["vip"]);
    expect((await put(ctx, vip, "me", "crew")).statusCode).toBe(403);
    expect((await put(ctx, vip, "me", "pastor")).statusCode).toBe(403);
    expect((await put(ctx, vip, "me", "gibt-es-nicht")).statusCode).toBe(422);
    expect((await put(ctx, vip, "999", "kid")).statusCode).toBe(404);
    expect((await get(ctx, vip)).persons[0]?.chosen).toBe(false);
  });

  it("[AVA-01][GAME-36] the figure of the tier npc is offered to nobody, whatever their roles, and refused for a person or a companion", async () => {
    const { ctx } = await setup();
    const everything = await userWith(ctx, "alles", ["admin", "staff", "vip"]);
    expect(idsOf(await get(ctx, everything))).not.toContain("herold");
    expect(idsOf(await get(ctx, everything))).toEqual(
      expect.arrayContaining(["wedding-guest", "crew", "pastor"]),
    );
    expect((await put(ctx, everything, "me", "herold")).statusCode).toBe(403);
    // The world has the figure, so it is no unknown figure: it is a figure the person may not choose.
    const vip = await userWith(ctx, "gast", ["vip"]);
    expect((await put(ctx, vip, "me", "herold")).statusCode).toBe(403);
  });

  it("[AVA-02] a figure that the person may no longer choose falls back to the first they may choose", async () => {
    const { ctx } = await setup();
    const both = await userWith(ctx, "beides", ["vip", "staff"]);
    expect((await put(ctx, both, "me", "crew")).statusCode).toBe(200);
    // The staff role is revoked: tier2 is no longer allowed.
    ctx.auth.accounts.setRoles(await idOf(ctx, both), ["vip"], "cli");
    const after = (await get(ctx, both)).persons[0];
    expect(after?.figure).toBe("wedding-guest");
  });

  it("[AVA-01][AVA-02] companions choose their own figure, always from tier1, even when the guest is staff", async () => {
    const { ctx } = await setup();
    const host = await userWith(ctx, "gast", ["vip", "staff"]);
    const hostId = await idOf(ctx, host);
    const insert = (name: string, status: "approved" | "pending") =>
      ctx.database.db
        .insert(companions)
        .values({
          eventId: "event1",
          hostUserId: hostId,
          name,
          status,
          createdAt: new Date(),
        })
        .returning({ id: companions.id })
        .get().id;
    const mia = insert("Mia", "approved");
    insert("Noch offen", "pending");
    const response = await get(ctx, host);
    // Only approved companions have a tab.
    expect(response.persons.map((person) => person.name)).toEqual(["gast", "Mia"]);
    expect(idsOf(response, String(mia))).toEqual(["wedding-guest", "male-guest", "kid"]);
    expect((await put(ctx, host, String(mia), "crew")).statusCode).toBe(403);
    expect((await put(ctx, host, String(mia), "kid")).statusCode).toBe(200);
    const after = await get(ctx, host);
    expect(after.persons.find((person) => person.id === String(mia))).toMatchObject({
      figure: "kid",
      chosen: true,
    });
    // The guest's own choice is not changed by it.
    expect(after.persons[0]?.chosen).toBe(false);
  });

  it("[AVA-01] the editor needs a signed-in user", async () => {
    const { ctx } = await setup();
    expect((await ctx.app.inject({ url: "/api/avatar" })).statusCode).toBe(401);
  });
});

describe("the wandering guest figures (PRES-01, PRES-04, AVA-04)", () => {
  const guests = async (ctx: TestContext, headers: Headers) =>
    (await ctx.app.inject({ url: "/api/world/guests", headers })).json<GuestFiguresResponse>();

  /** One program item and yes answers of the given persons (the RSVP wizard writes the same rows). */
  function answer(
    ctx: TestContext,
    answers: { userId?: number; companionId?: number; yes: boolean }[],
  ) {
    const { db } = ctx.database;
    const item = db
      .insert(programItems)
      .values({ eventId: "event1", name: "Trauung", createdAt: new Date() })
      .returning({ id: programItems.id })
      .get().id;
    for (const entry of answers) {
      if (entry.userId !== undefined) {
        db.insert(rsvpAttendance)
          .values({
            eventId: "event1",
            userId: entry.userId,
            programItemId: item,
            attending: entry.yes,
          })
          .run();
      }
      if (entry.companionId !== undefined) {
        db.insert(companionAttendance)
          .values({
            eventId: "event1",
            companionId: entry.companionId,
            programItemId: item,
            attending: entry.yes,
          })
          .run();
      }
    }
  }

  const addCompanion = (
    ctx: TestContext,
    hostUserId: number,
    name: string,
    figure: string | null,
  ) =>
    ctx.database.db
      .insert(companions)
      .values({
        eventId: "event1",
        hostUserId,
        name,
        status: "approved",
        avatarFigure: figure,
        createdAt: new Date(),
      })
      .returning({ id: companions.id })
      .get().id;

  it("[PRES-01][AVA-04] lists attending persons and approved companions with their chosen figure, not the signed-in user", async () => {
    const { ctx } = await setup();
    const anna = await userWith(ctx, "anna", ["vip"]);
    const bert = await userWith(ctx, "bert", ["vip"]);
    const annaId = await idOf(ctx, anna);
    const bertId = await idOf(ctx, bert);
    expect((await put(ctx, anna, "me", "kid")).statusCode).toBe(200);
    expect((await put(ctx, bert, "me", "male-guest")).statusCode).toBe(200);
    const mia = addCompanion(ctx, bertId, "Mia", "wedding-guest");
    answer(ctx, [
      { userId: annaId, yes: true },
      { userId: bertId, yes: true },
      { companionId: mia, yes: true },
    ]);
    const seenByAnna = await guests(ctx, anna);
    const bare = { greeting: null, badge: null, line: null, photo: null };
    expect(seenByAnna.guests).toEqual([
      { id: `u${String(bertId)}`, name: "bert", figure: "male-guest", ...bare },
      { id: `c${String(mia)}`, name: "Mia", figure: "wedding-guest", ...bare },
    ]);
    // Bert's own companion stays in his list; only his own figure is left out.
    expect((await guests(ctx, bert)).guests.map((guest) => guest.name)).toEqual(["anna", "Mia"]);
  });

  it("[PRES-01] a person who said no, did not answer, or has no figure does not appear", async () => {
    const { ctx } = await setup();
    const viewer = await userWith(ctx, "viewer", ["vip"]);
    const no = await userWith(ctx, "nein", ["vip"]);
    const silent = await userWith(ctx, "still", ["vip"]);
    const plain = await userWith(ctx, "ohne", ["vip"]);
    const noId = await idOf(ctx, no);
    const plainId = await idOf(ctx, plain);
    await put(ctx, no, "me", "kid");
    await put(ctx, silent, "me", "kid");
    const hostId = await idOf(ctx, viewer);
    const noCompanion = addCompanion(ctx, hostId, "Absage", "kid");
    const noFigure = addCompanion(ctx, hostId, "Ohne Figur", null);
    answer(ctx, [
      { userId: noId, yes: false },
      { userId: plainId, yes: true },
      { companionId: noCompanion, yes: false },
      { companionId: noFigure, yes: true },
    ]);
    expect((await guests(ctx, viewer)).guests).toEqual([]);
  });

  it("[PRES-01] a figure that the active world no longer has is left out", async () => {
    const { ctx } = await setup();
    const viewer = await userWith(ctx, "viewer", ["vip"]);
    const old = await userWith(ctx, "alt", ["vip"]);
    const oldId = await idOf(ctx, old);
    ctx.database.db
      .update(memberships)
      .set({ avatarFigure: "gibt-es-nicht" })
      .where(eq(memberships.userId, oldId))
      .run();
    answer(ctx, [{ userId: oldId, yes: true }]);
    expect((await guests(ctx, viewer)).guests).toEqual([]);
  });

  it("[PRES-04] the figures are for signed-in users only", async () => {
    const { ctx } = await setup();
    expect((await ctx.app.inject({ url: "/api/world/guests" })).statusCode).toBe(401);
  });

  /** A 300 × 200 JPEG, as a phone would send it. */
  const jpeg = () =>
    sharp({ create: { width: 300, height: 200, channels: 3, background: "#369" } })
      .jpeg()
      .toBuffer();

  it("[PRES-10] a guest comes with greeting, relation badge, line and the version of the photo for the speech bubble", async () => {
    const { ctx } = await setup();
    const viewer = await userWith(ctx, "viewer", ["vip"]);
    const bert = await userWith(ctx, "bert", ["vip"]);
    const bertId = await idOf(ctx, bert);
    await put(ctx, bert, "me", "male-guest");
    answer(ctx, [{ userId: bertId, yes: true }]);
    const relation = (await ctx.app.inject({ url: "/api/profile/people", headers: bert })).json<{
      relations: { id: number; name: string }[];
    }>().relations[2];
    await ctx.app.inject({
      method: "PUT",
      url: "/api/profile/people/me",
      headers: bert,
      payload: { greeting: "Hallo!", relation: relation?.id, relationLine: "Nachbar" },
    });
    await ctx.app.inject({
      method: "PUT",
      url: "/api/profile/people/me/photo",
      headers: { ...bert, "content-type": "image/jpeg" },
      payload: await jpeg(),
    });
    const [guest] = (await guests(ctx, viewer)).guests;
    expect(guest).toMatchObject({
      name: "bert",
      greeting: "Hallo!",
      badge: relation?.name,
      line: "Nachbar",
      photo: expect.any(Number) as number,
    });
    // Another guest sees the picture at the guest's own address, with the version in it.
    const photo = await ctx.app.inject({
      url: `/api/world/guests/u${String(bertId)}/photo?v=${String(guest?.photo)}`,
      headers: viewer,
    });
    expect(photo.statusCode).toBe(200);
    expect(photo.headers["content-type"]).toBe("image/webp");
  });

  it("[PRES-10] the photo of a person who does not attend, or has none, is not served; neither is it to a visitor", async () => {
    const { ctx } = await setup();
    const viewer = await userWith(ctx, "viewer", ["vip"]);
    const bert = await userWith(ctx, "bert", ["vip"]);
    const bertId = await idOf(ctx, bert);
    await put(ctx, bert, "me", "male-guest");
    await ctx.app.inject({
      method: "PUT",
      url: "/api/profile/people/me/photo",
      headers: { ...bert, "content-type": "image/jpeg" },
      payload: await jpeg(),
    });
    const url = `/api/world/guests/u${String(bertId)}/photo`;
    // Bert has a photo but did not answer the RSVP: he is no guest figure, so his picture is not served.
    expect((await ctx.app.inject({ url, headers: viewer })).statusCode).toBe(404);
    answer(ctx, [{ userId: bertId, yes: true }]);
    expect((await ctx.app.inject({ url, headers: viewer })).statusCode).toBe(200);
    expect((await ctx.app.inject({ url })).statusCode).toBe(401);
    // No photo, no picture.
    const carl = await userWith(ctx, "carl", ["vip"]);
    const carlId = await idOf(ctx, carl);
    await put(ctx, carl, "me", "kid");
    answer(ctx, [{ userId: carlId, yes: true }]);
    expect(
      (await ctx.app.inject({ url: `/api/world/guests/u${String(carlId)}/photo`, headers: viewer }))
        .statusCode,
    ).toBe(404);
  });
});

describe("an account with admin or staff hides their figure (PRES-16, PRES-04)", () => {
  const url = "/api/profile/figure-visibility";
  const setVisible = (ctx: TestContext, headers: Headers, visible: boolean) =>
    ctx.app.inject({ method: "PUT", url, headers, payload: { visible } });
  const visibleOf = async (ctx: TestContext, headers: Headers) =>
    (await ctx.app.inject({ url, headers })).json<{ visible: boolean }>().visible;
  const guests = async (ctx: TestContext, headers: Headers) =>
    (await ctx.app.inject({ url: "/api/world/guests", headers })).json<GuestFiguresResponse>();

  /** A yes for one program item for the given user and companion. */
  function attend(ctx: TestContext, userId: number, companionId: number) {
    const { db } = ctx.database;
    const item = db
      .insert(programItems)
      .values({ eventId: "event1", name: "Trauung", createdAt: new Date() })
      .returning({ id: programItems.id })
      .get().id;
    db.insert(rsvpAttendance)
      .values({ eventId: "event1", userId, programItemId: item, attending: true })
      .run();
    db.insert(companionAttendance)
      .values({ eventId: "event1", companionId, programItemId: item, attending: true })
      .run();
  }

  it("[PRES-16] the setting is on by default, stored for the account and read back", async () => {
    const { ctx } = await setup();
    const host = await userWith(ctx, "host", ["admin", "vip"]);
    expect(await visibleOf(ctx, host)).toBe(true);
    const off = await setVisible(ctx, host, false);
    expect(off.statusCode).toBe(200);
    expect(off.json()).toEqual({ visible: false });
    expect(await visibleOf(ctx, host)).toBe(false);
    expect((await setVisible(ctx, host, true)).statusCode).toBe(200);
    expect(await visibleOf(ctx, host)).toBe(true);
  });

  it("[PRES-16] an account with admin or staff may set it, with or without vip; a vip alone is refused with 403 and nothing changes", async () => {
    const { ctx } = await setup();
    for (const [name, roles] of [
      ["nurchef", ["admin"]],
      ["helfer", ["staff"]],
      ["helfergast", ["staff", "vip"]],
    ] as const) {
      const headers = await userWith(ctx, name, [...roles]);
      expect((await setVisible(ctx, headers, false)).statusCode).toBe(200);
      expect(await visibleOf(ctx, headers)).toBe(false);
    }
    const vipOnly = await userWith(ctx, "gast", ["vip"]);
    const refused = await setVisible(ctx, vipOnly, false);
    expect(refused.statusCode).toBe(403);
    expect(refused.json()).toMatchObject({ error: { code: "forbidden" } });
    expect(await visibleOf(ctx, vipOnly)).toBe(true);
    expect(
      (await ctx.app.inject({ method: "PUT", url, payload: { visible: false } })).statusCode,
    ).toBe(401);
  });

  it("[PRES-16][PRES-01] a hidden admin who is a vip is not a figure for others, while their accompanying persons stay", async () => {
    const { ctx } = await setup();
    const host = await userWith(ctx, "host", ["admin", "vip"]);
    const anna = await userWith(ctx, "anna", ["vip"]);
    const hostId = await idOf(ctx, host);
    await put(ctx, host, "me", "pastor");
    await put(ctx, anna, "me", "kid");
    const companion = ctx.database.db
      .insert(companions)
      .values({
        eventId: "event1",
        hostUserId: hostId,
        name: "Mia",
        status: "approved",
        avatarFigure: "wedding-guest",
        createdAt: new Date(),
      })
      .returning({ id: companions.id })
      .get().id;
    attend(ctx, hostId, companion);
    attend(ctx, await idOf(ctx, anna), companion);
    const names = async () => (await guests(ctx, anna)).guests.map((guest) => guest.name);
    expect(await names()).toContain("host");
    await setVisible(ctx, host, false);
    expect(await names()).not.toContain("host");
    expect(await names()).toContain("Mia");
    await setVisible(ctx, host, true);
    expect(await names()).toContain("host");
  });

  it("[PRES-16][PRES-01] a staff member who is a vip can hide their figure too", async () => {
    const { ctx } = await setup();
    const host = await userWith(ctx, "host", ["staff", "vip"]);
    const anna = await userWith(ctx, "anna", ["vip"]);
    const hostId = await idOf(ctx, host);
    await put(ctx, host, "me", "crew");
    await put(ctx, anna, "me", "kid");
    const companion = ctx.database.db
      .insert(companions)
      .values({
        eventId: "event1",
        hostUserId: hostId,
        name: "Mia",
        status: "approved",
        avatarFigure: "wedding-guest",
        createdAt: new Date(),
      })
      .returning({ id: companions.id })
      .get().id;
    attend(ctx, hostId, companion);
    attend(ctx, await idOf(ctx, anna), companion);
    const names = async () => (await guests(ctx, anna)).guests.map((guest) => guest.name);
    expect(await names()).toContain("host");
    await setVisible(ctx, host, false);
    expect(await names()).not.toContain("host");
    expect(await names()).toContain("Mia");
    await setVisible(ctx, host, true);
    expect(await names()).toContain("host");
  });

  it("[PRES-16] the switch applies only while the account has admin or staff; without them the figure shows again", async () => {
    const { ctx } = await setup();
    const host = await userWith(ctx, "host", ["admin", "vip"]);
    const anna = await userWith(ctx, "anna", ["vip"]);
    const hostId = await idOf(ctx, host);
    await put(ctx, host, "me", "pastor");
    attend(
      ctx,
      hostId,
      ctx.database.db
        .insert(companions)
        .values({
          eventId: "event1",
          hostUserId: hostId,
          name: "Mia",
          status: "approved",
          createdAt: new Date(),
        })
        .returning({ id: companions.id })
        .get().id,
    );
    await setVisible(ctx, host, false);
    ctx.database.db
      .delete(membershipRoles)
      .where(and(eq(membershipRoles.userId, hostId), eq(membershipRoles.role, "admin")))
      .run();
    expect((await guests(ctx, anna)).guests.map((guest) => guest.name)).toContain("host");
  });

  it("[PRES-16] the seating plan and the guest list still hold the hidden admin", async () => {
    const { ctx, admin } = await setup();
    const host = await userWith(ctx, "host", ["admin", "vip"]);
    const hostId = await idOf(ctx, host);
    attend(
      ctx,
      hostId,
      ctx.database.db
        .insert(companions)
        .values({
          eventId: "event1",
          hostUserId: hostId,
          name: "Mia",
          status: "approved",
          createdAt: new Date(),
        })
        .returning({ id: companions.id })
        .get().id,
    );
    await setVisible(ctx, host, false);
    const plan = (await ctx.app.inject({ url: "/api/admin/seating", headers: admin })).json<{
      unassigned: { key: string }[];
    }>();
    expect(plan.unassigned.map((person) => person.key)).toContain(`u${String(hostId)}`);
    const list = await ctx.app.inject({ url: "/api/admin/users", headers: admin });
    expect(JSON.stringify(list.json())).toContain("host");
  });
});
