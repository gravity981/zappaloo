import { afterEach, describe, expect, it, vi } from "vitest";
import type { Discoveries, QuestGuests, QuestRequest } from "@zappaloo/shared";
import { createTestApp, signIn } from "../test-support.ts";
import type { TestContext } from "../test-support.ts";
import { buildTestWorld } from "../world/build.ts";

let context: TestContext | undefined;
afterEach(async () => {
  await context?.close();
  context = undefined;
});

type Headers = Record<string, string>;
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the caller names the body type
const bodyOf = <T>(response: { json: () => unknown }): T => response.json() as T;

/** The test world: kirche › kuester, garten › gaertner, ring-1 and ring-2 of the set "ringe". */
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
  await ctx.app.inject({
    method: "PUT",
    url: "/api/admin/world/guest-access",
    headers: admin,
    payload: { enabled: true },
  });
  const guest = await signIn(ctx, "gast", ["vip"]);
  return { ctx, admin, guest };
}

const talkTask = (map: string, object: string) => ({ kind: "talk" as const, map, object });
const collectTask = (object: string) => ({ kind: "collect" as const, map: "garten", object });

const createQuest = async (ctx: TestContext, admin: Headers, quest: QuestRequest) => {
  const response = await ctx.app.inject({
    method: "POST",
    url: "/api/admin/world/quests",
    headers: admin,
    payload: quest,
  });
  expect(response.statusCode).toBe(200);
  return bodyOf<{ id: string }>(response).id;
};

const talk = (ctx: TestContext, headers: Headers, map: string, name: string) =>
  ctx.app.inject({ method: "POST", url: `/api/world/npcs/${map}/${name}/talk`, headers });
const find = (ctx: TestContext, headers: Headers, object: string) =>
  ctx.app.inject({ method: "POST", url: `/api/world/collectibles/garten/${object}`, headers });
const log = async (ctx: TestContext, headers: Headers) => {
  const response = await ctx.app.inject({ url: "/api/world/discoveries", headers });
  expect(response.statusCode).toBe(200);
  return bodyOf<Discoveries>(response);
};
const names = (discoveries: Discoveries) =>
  discoveries.entries.map((entry) => (entry.kind === "quest" ? entry.title : entry.label));

/** A quest without a start: stage 1 the gardener and ring-1, stage 2 the sexton. */
const search = (): QuestRequest => ({
  title: "Suche",
  start: null,
  stages: [
    {
      name: "",
      hint: "Sprich mit dem Gärtner",
      tasks: [talkTask("garten", "gaertner"), collectTask("ring-1")],
    },
    { name: "", hint: "", tasks: [talkTask("kirche", "kuester")] },
  ],
  dialogues: [],
});

/** A quest with a start: the sexton starts it, then one stage with ring-2 and the gardener. */
const started = (): QuestRequest => ({
  title: "Ring zwei",
  start: { map: "kirche", object: "kuester" },
  stages: [{ name: "", hint: "Suche im Garten", tasks: [collectTask("ring-2")] }],
  dialogues: [],
});

describe("the discovery log (GAME-59)", () => {
  it("[GAME-59] is for guests with access to the world only, and empty without a world", async () => {
    const ctx = await createTestApp();
    context = ctx;
    ctx.event.setSetting("platformOpen", true, "cli");
    expect((await ctx.app.inject({ url: "/api/world/discoveries" })).statusCode).toBe(401);
    const guest = await signIn(ctx, "gast", ["vip"]);
    expect(await log(ctx, guest)).toEqual({ entries: [], hidden: 0, readAt: null });
  });

  it("[GAME-59] a quest with a start is in the log once started, with its hint, and the hidden ones are counted", async () => {
    const { ctx, admin, guest } = await setup();
    await createQuest(ctx, admin, started());
    expect(await log(ctx, guest)).toEqual({ entries: [], hidden: 2, readAt: null });

    await talk(ctx, guest, "kirche", "kuester");
    const after = await log(ctx, guest);
    expect(after.hidden).toBe(1);
    expect(after.entries).toEqual([
      {
        kind: "quest",
        id: expect.any(String) as string,
        title: "Ring zwei",
        hint: "Suche im Garten",
        stagesDone: 0,
        stages: 1,
        complete: false,
        icon: null,
        changedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/) as string,
      },
    ]);

    // The find completes the quest, which stays in the log with no hint, and is in the set "ringe" too.
    await find(ctx, guest, "ring-2");
    const done = await log(ctx, guest);
    expect(done.hidden).toBe(0);
    expect(done.entries).toMatchObject([
      { kind: "set", label: "Ringe", found: 1, total: 2, complete: false },
      { kind: "quest", complete: true, hint: null, stagesDone: 1, stages: 1 },
    ]);
  });

  it("[GAME-59] a quest without a start is in the log once a task of its first stage is done; its progress counts stages", async () => {
    const { ctx, admin, guest } = await setup();
    await createQuest(ctx, admin, search());
    expect(await log(ctx, guest)).toEqual({ entries: [], hidden: 2, readAt: null });

    await find(ctx, guest, "ring-1");
    const first = (await log(ctx, guest)).entries[0];
    expect(first).toMatchObject({
      kind: "quest",
      title: "Suche",
      hint: "Sprich mit dem Gärtner",
      stagesDone: 0,
      stages: 2,
      complete: false,
    });

    await talk(ctx, guest, "garten", "gaertner");
    const second = (await log(ctx, guest)).entries[0];
    expect(second).toMatchObject({ stagesDone: 1, hint: null, complete: false });
    expect(String(second?.changedAt) >= String(first?.changedAt)).toBe(true);

    await talk(ctx, guest, "kirche", "kuester");
    expect((await log(ctx, guest)).entries[1]).toMatchObject({
      stagesDone: 2,
      hint: null,
      complete: true,
    });
  });

  it("[GAME-59] a find made before the quest existed counts for its entry (QST-02)", async () => {
    const { ctx, admin, guest } = await setup();
    await find(ctx, guest, "ring-1");
    expect(names(await log(ctx, guest))).toEqual(["Ringe"]);
    await createQuest(ctx, admin, search());
    const entries = (await log(ctx, guest)).entries;
    expect(entries.map((entry) => entry.kind)).toEqual(["quest", "set"]);
    expect(entries[0]).toMatchObject({ stagesDone: 0, complete: false });
  });

  it("[GAME-59][QST-02] reading the log or the world takes the write lock only when there is something new to store", async () => {
    const { ctx, admin, guest } = await setup();
    await find(ctx, guest, "ring-1");
    const world = () => ctx.app.inject({ url: "/api/world", headers: guest });
    // Nothing to store: no transaction, so a read does not wait for the writers or make them wait.
    const transaction = vi.spyOn(ctx.database.db, "transaction");
    expect(names(await log(ctx, guest))).toEqual(["Ringe"]);
    expect((await world()).statusCode).toBe(200);
    expect(transaction).not.toHaveBeenCalled();

    // A quest completed by the earlier find: the first read stores the completion, in one transaction.
    await createQuest(ctx, admin, {
      title: "Früher Fund",
      start: null,
      stages: [{ name: "", hint: "", tasks: [collectTask("ring-1")] }],
      dialogues: [],
    });
    transaction.mockClear();
    expect((await log(ctx, guest)).entries[1]).toMatchObject({ kind: "quest", complete: true });
    expect(transaction).toHaveBeenCalledTimes(1);
    // Stored: the next reads store nothing.
    transaction.mockClear();
    await log(ctx, guest);
    expect((await world()).statusCode).toBe(200);
    expect(transaction).not.toHaveBeenCalled();
  });

  it("[GAME-59] a set is in the log after its first find with finds out of all its items; order: open quests, open sets, completed quests, completed sets", async () => {
    const { ctx, admin, guest } = await setup();
    await createQuest(ctx, admin, {
      title: "Gärtner",
      start: null,
      stages: [{ name: "", hint: "", tasks: [talkTask("garten", "gaertner")] }],
      dialogues: [],
    });
    await createQuest(ctx, admin, search());

    await find(ctx, guest, "ring-1");
    expect(names(await log(ctx, guest))).toEqual(["Suche", "Ringe"]);
    const set = (await log(ctx, guest)).entries[1];
    expect(set).toMatchObject({ kind: "set", found: 1, total: 2, complete: false, icon: null });

    await talk(ctx, guest, "garten", "gaertner");
    // "Gärtner" is complete and goes after the open quest and set.
    expect(names(await log(ctx, guest))).toEqual(["Suche", "Ringe", "Gärtner"]);

    await find(ctx, guest, "ring-2");
    const last = await log(ctx, guest);
    expect(names(last)).toEqual(["Suche", "Gärtner", "Ringe"]);
    expect(last.entries[2]).toMatchObject({ found: 2, total: 2, complete: true });
    expect(last.hidden).toBe(0);
  });

  it("[GAME-59] the log is per guest, and a reset of the finds or of the quest removes the entry", async () => {
    const { ctx, admin, guest } = await setup();
    const other = await signIn(ctx, "andere", ["vip"]);
    const quest = await createQuest(ctx, admin, started());
    await talk(ctx, guest, "kirche", "kuester");
    await find(ctx, guest, "ring-2");
    expect(names(await log(ctx, guest))).toEqual(["Ringe", "Ring zwei"]);
    expect(await log(ctx, other)).toEqual({ entries: [], hidden: 2, readAt: null });

    const userId =
      bodyOf<QuestGuests>(
        await ctx.app.inject({ url: `/api/admin/world/quests/${quest}/guests`, headers: admin }),
      ).guests[0]?.userId ?? 0;
    const setReset = await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/world/collectibles/${String(userId)}/ringe`,
      headers: admin,
    });
    expect(setReset.statusCode).toBe(200);
    expect(names(await log(ctx, guest))).toEqual(["Ring zwei"]);

    const questReset = await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/world/quests/${quest}/guests/${String(userId)}`,
      headers: admin,
    });
    expect(questReset.statusCode).toBe(200);
    expect(await log(ctx, guest)).toEqual({ entries: [], hidden: 2, readAt: null });
  });

  it("[GAME-59] a quest without a stage is never in the log and not counted as hidden", async () => {
    const { ctx, admin, guest } = await setup();
    await createQuest(ctx, admin, { title: "Entwurf", start: null, stages: [], dialogues: [] });
    expect(await log(ctx, guest)).toEqual({ entries: [], hidden: 1, readAt: null });
  });
});

describe("the time the log was last closed (GAME-58)", () => {
  const read = (ctx: TestContext, headers: Partial<Headers>, payload?: unknown) =>
    ctx.app.inject({
      method: "PUT",
      url: "/api/world/discoveries/read",
      headers,
      ...(payload === undefined ? {} : { payload: payload as Record<string, unknown> }),
    });
  const upTo = (iso: string) => ({ upTo: iso });

  it("[GAME-58] is null at first, stores the newest change the guest has read per account, and answers it as an ISO time", async () => {
    const { ctx, guest } = await setup();
    const other = await signIn(ctx, "zweiter", ["vip"]);
    expect((await log(ctx, guest)).readAt).toBeNull();

    const seen = "2026-12-01T10:00:00.000Z";
    expect((await read(ctx, guest, upTo(seen))).statusCode).toBe(204);
    expect((await log(ctx, guest)).readAt).toBe(seen);
    // Another account has not closed the log.
    expect((await log(ctx, other)).readAt).toBeNull();
  });

  it("[GAME-58] never moves the stored time back: an older log closed later marks nothing unread again", async () => {
    const { ctx, guest } = await setup();
    const newer = "2026-12-01T10:00:00.000Z";
    expect((await read(ctx, guest, upTo(newer))).statusCode).toBe(204);
    expect((await read(ctx, guest, upTo("2026-11-30T09:00:00.000Z"))).statusCode).toBe(204);
    expect((await log(ctx, guest)).readAt).toBe(newer);
    const later = "2026-12-02T08:30:00.000Z";
    expect((await read(ctx, guest, upTo(later))).statusCode).toBe(204);
    expect((await log(ctx, guest)).readAt).toBe(later);
  });

  it("[GAME-58] takes a time later than the server's clock as now", async () => {
    const { ctx, guest } = await setup();
    const before = Date.now();
    expect((await read(ctx, guest, upTo("2999-01-01T00:00:00.000Z"))).statusCode).toBe(204);
    const after = Date.now();
    const stored = new Date((await log(ctx, guest)).readAt ?? "").getTime();
    expect(stored).toBeGreaterThanOrEqual(before);
    expect(stored).toBeLessThanOrEqual(after);
  });

  it("[GAME-58] refuses a missing or invalid body with 400", async () => {
    const { ctx, guest } = await setup();
    for (const payload of [
      undefined,
      {},
      { upTo: "gestern" },
      { upTo: 1765000000000 },
      { upTo: "2026-12-01T10:00:00.000Z", extra: true },
    ]) {
      expect((await read(ctx, guest, payload)).statusCode, JSON.stringify(payload)).toBe(400);
    }
    expect((await log(ctx, guest)).readAt).toBeNull();
  });

  it("[GAME-58] needs a session and the CSRF token, and follows the guest access of the world", async () => {
    const { ctx, admin, guest } = await setup();
    const body = upTo("2026-12-01T10:00:00.000Z");
    expect((await read(ctx, {}, body)).statusCode).toBe(401);
    expect((await read(ctx, { cookie: guest.cookie }, body)).statusCode).toBe(403);
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/guest-access",
      headers: admin,
      payload: { enabled: false },
    });
    expect((await read(ctx, guest, body)).statusCode).toBe(403);
    expect((await read(ctx, admin, body)).statusCode).toBe(204);
  });
});
