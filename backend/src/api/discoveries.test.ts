import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  CollectResponse,
  Discoveries,
  QuestGuests,
  QuestRequest,
  QuestsAdmin,
  WorldCollectiblesAdmin,
} from "@zappaloo/shared";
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
  startHint: "",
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
  startHint: "",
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
    expect(await log(ctx, guest)).toEqual({ entries: [], readAt: null });
  });

  it("[GAME-59][QST-10] a quest with a start is in the log from the start with its start hint and no bar, and shows its stage after the start talk", async () => {
    const { ctx, admin, guest } = await setup();
    await createQuest(ctx, admin, { ...started(), startHint: "Sprich mit dem Küster" });
    const before = await log(ctx, guest);
    expect(before.entries).toMatchObject([
      {
        kind: "quest",
        title: "Ring zwei",
        hint: "Sprich mit dem Küster",
        progress: false,
        tasksDone: 0,
        tasks: null,
        changedAt: null,
      },
      { kind: "set", label: "Ringe", found: 0, total: 2, progress: false, changedAt: null },
    ]);

    await talk(ctx, guest, "kirche", "kuester");
    const after = await log(ctx, guest);
    expect(after.entries).toEqual([
      {
        kind: "quest",
        id: expect.any(String) as string,
        title: "Ring zwei",
        hint: "Suche im Garten",
        tasksDone: 0,
        tasks: 1,
        progress: true,
        complete: false,
        icon: null,
        changedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/) as string,
      },
      expect.objectContaining({ kind: "set", progress: false }) as unknown,
    ]);

    // The find completes the quest, which stays in the log with no hint, and is in the set "ringe" too.
    await find(ctx, guest, "ring-2");
    const done = await log(ctx, guest);
    expect(done.entries).toMatchObject([
      { kind: "set", label: "Ringe", found: 1, total: 2, complete: false, progress: true },
      { kind: "quest", complete: true, hint: null, tasksDone: 1, tasks: 1 },
    ]);
  });

  it("[GAME-59] a quest without a start is in the log from the start with '0 von y' of its first stage; its bar counts the tasks of the current stage", async () => {
    const { ctx, admin, guest } = await setup();
    await createQuest(ctx, admin, search());
    expect((await log(ctx, guest)).entries[0]).toMatchObject({
      kind: "quest",
      progress: false,
      tasksDone: 0,
      tasks: 2,
      changedAt: null,
    });

    await find(ctx, guest, "ring-1");
    const first = (await log(ctx, guest)).entries[0];
    expect(first).toMatchObject({
      kind: "quest",
      title: "Suche",
      hint: "Sprich mit dem Gärtner",
      progress: true,
      tasksDone: 1,
      tasks: 2,
      complete: false,
    });

    await talk(ctx, guest, "garten", "gaertner");
    const second = (await log(ctx, guest)).entries[0];
    // The bar starts again at 0 with the next stage.
    expect(second).toMatchObject({ tasksDone: 0, tasks: 1, hint: null, complete: false });
    expect(String(second?.changedAt) >= String(first?.changedAt)).toBe(true);

    await talk(ctx, guest, "kirche", "kuester");
    expect((await log(ctx, guest)).entries[1]).toMatchObject({
      tasksDone: 1,
      tasks: 1,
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
    expect(entries[0]).toMatchObject({ progress: true, tasksDone: 1, tasks: 2, complete: false });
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
      startHint: "",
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

  it("[GAME-59] the order: with progress, then without progress, then completed; in each the quests before the sets", async () => {
    const { ctx, admin, guest } = await setup();
    await createQuest(ctx, admin, {
      title: "Gärtner",
      startHint: "",
      start: null,
      stages: [{ name: "", hint: "", tasks: [talkTask("garten", "gaertner")] }],
      dialogues: [],
    });
    await createQuest(ctx, admin, search());
    expect(names(await log(ctx, guest))).toEqual(["Gärtner", "Suche", "Ringe"]);

    await find(ctx, guest, "ring-1");
    expect(names(await log(ctx, guest))).toEqual(["Suche", "Ringe", "Gärtner"]);
    const set = (await log(ctx, guest)).entries[1];
    expect(set).toMatchObject({ kind: "set", found: 1, total: 2, complete: false, icon: null });

    await talk(ctx, guest, "garten", "gaertner");
    // "Gärtner" is complete and goes after the open quest and set.
    expect(names(await log(ctx, guest))).toEqual(["Suche", "Ringe", "Gärtner"]);

    await find(ctx, guest, "ring-2");
    const last = await log(ctx, guest);
    expect(names(last)).toEqual(["Suche", "Gärtner", "Ringe"]);
    expect(last.entries[2]).toMatchObject({ found: 2, total: 2, complete: true });
  });

  it("[GAME-59] the log is per guest, and a reset of the finds or of the quest puts the entry back among those without progress", async () => {
    const { ctx, admin, guest } = await setup();
    const other = await signIn(ctx, "andere", ["vip"]);
    const quest = await createQuest(ctx, admin, started());
    await talk(ctx, guest, "kirche", "kuester");
    await find(ctx, guest, "ring-2");
    expect(names(await log(ctx, guest))).toEqual(["Ringe", "Ring zwei"]);
    expect((await log(ctx, other)).entries).toMatchObject([
      { kind: "quest", progress: false },
      { kind: "set", progress: false },
    ]);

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
    // The quest stays complete (its completion is stored), the set has no progress again.
    expect((await log(ctx, guest)).entries).toMatchObject([
      { kind: "set", found: 0, progress: false, changedAt: null },
      { kind: "quest", complete: true },
    ]);

    const questReset = await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/world/quests/${quest}/guests/${String(userId)}`,
      headers: admin,
    });
    expect(questReset.statusCode).toBe(200);
    expect((await log(ctx, guest)).entries).toMatchObject([
      { kind: "quest", progress: false, tasks: null, changedAt: null },
      { kind: "set", progress: false },
    ]);
  });

  it("[GAME-59] a quest without a stage is never in the log", async () => {
    const { ctx, admin, guest } = await setup();
    await createQuest(ctx, admin, {
      title: "Entwurf",
      startHint: "",
      start: null,
      stages: [],
      dialogues: [],
    });
    expect(names(await log(ctx, guest))).toEqual(["Ringe"]);
  });
});

describe("the settings of a collectible set (MAP-40, MAP-41, MAP-42)", () => {
  const settings = (
    ctx: TestContext,
    headers: Headers,
    payload: { title: string; hint: string; shown: boolean },
    set = "ringe",
  ) =>
    ctx.app.inject({
      method: "PUT",
      url: `/api/admin/world/collectible-sets/${set}`,
      headers,
      payload,
    });

  it("[MAP-40][MAP-41] a title and a hint of a set show in the log, the admin pages and the find answer; an empty title is the package's label", async () => {
    const { ctx, admin, guest } = await setup();
    const changed = await settings(ctx, admin, {
      title: "Die Ringe",
      hint: "Im Garten",
      shown: true,
    });
    expect(changed.statusCode).toBe(200);
    expect(bodyOf<WorldCollectiblesAdmin>(changed).sets[0]).toMatchObject({
      id: "ringe",
      label: "Die Ringe",
      packageLabel: "Ringe",
      title: "Die Ringe",
      hint: "Im Garten",
      shown: true,
    });
    expect((await log(ctx, guest)).entries[0]).toMatchObject({
      kind: "set",
      label: "Die Ringe",
      hint: "Im Garten",
    });
    const found = await find(ctx, guest, "ring-1");
    expect(bodyOf<CollectResponse>(found).set).toMatchObject({
      label: "Die Ringe",
      found: 1,
      total: 2,
      shown: true,
      quest: null,
    });
    // The quest editor's task list names the set by its title.
    const choices = bodyOf<QuestsAdmin>(
      await ctx.app.inject({ url: "/api/admin/world/quests", headers: admin }),
    ).choices;
    expect(choices.maps.flatMap((map) => map.collectibles).map((item) => item.setLabel)).toContain(
      "Die Ringe",
    );

    const reset = await settings(ctx, admin, { title: "", hint: "", shown: true });
    expect(bodyOf<WorldCollectiblesAdmin>(reset).sets[0]).toMatchObject({
      label: "Ringe",
      title: null,
      hint: null,
    });
    expect((await log(ctx, guest)).entries[0]).toMatchObject({ label: "Ringe", hint: null });
  });

  it("[MAP-40][MAP-41] the limits, the set and the admin role are checked, and a change is audited with ids only", async () => {
    const { ctx, admin, guest } = await setup();
    const ok = { title: "T", hint: "H", shown: false };
    expect((await settings(ctx, guest, ok)).statusCode).toBe(403);
    expect((await settings(ctx, admin, { ...ok, title: "x".repeat(61) })).statusCode).toBe(400);
    expect((await settings(ctx, admin, { ...ok, hint: "x".repeat(201) })).statusCode).toBe(400);
    expect((await settings(ctx, admin, ok, "gibt-es-nicht")).statusCode).toBe(404);
    expect((await settings(ctx, admin, { ...ok, title: "x".repeat(60) })).statusCode).toBe(200);
    const audit = ctx.event
      .auditEntries()
      .find((entry) => entry.action === "collectible-set.settings");
    expect(audit?.details).toEqual({ set: "ringe", shown: false });
  });

  it("[MAP-40] the settings survive a new world package while the set's id stays", async () => {
    const { ctx, admin, guest } = await setup();
    await settings(ctx, admin, { title: "Die Ringe", hint: "", shown: true });
    const again = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world",
      headers: { ...admin, "content-type": "application/vnd.zappaloo.world" },
      payload: buildTestWorld(),
    });
    expect(again.statusCode).toBe(200);
    expect((await log(ctx, guest)).entries[0]).toMatchObject({ label: "Die Ringe" });
  });

  it("[MAP-42][GAME-59] a set that is left out is not in the log, also when found; the finds stay for the admin (MAP-26) and the log has the other entries", async () => {
    const { ctx, admin, guest } = await setup();
    await createQuest(ctx, admin, started());
    await settings(ctx, admin, { title: "", hint: "", shown: false });
    await find(ctx, guest, "ring-1");
    expect(names(await log(ctx, guest))).toEqual(["Ring zwei"]);
    const collectibles = bodyOf<WorldCollectiblesAdmin>(
      await ctx.app.inject({ url: "/api/admin/world/collectibles", headers: admin }),
    );
    expect(collectibles.sets[0]).toMatchObject({ id: "ringe", shown: false });
    expect(collectibles.guests[0]?.found).toEqual({ ringe: 1 });
  });

  it("[MAP-42][GAME-60] the find answer for a set left out gives the quest's progress after the find when the item belongs to a quest, and no quest otherwise", async () => {
    const { ctx, admin, guest } = await setup();
    // ring-2 is in a quest with ring-1 and the gardener in its first stage; ring-1 is in no quest.
    await createQuest(ctx, admin, {
      title: "Zwei",
      startHint: "",
      start: null,
      stages: [
        { name: "", hint: "", tasks: [collectTask("ring-2"), talkTask("garten", "gaertner")] },
      ],
      dialogues: [],
    });
    await settings(ctx, admin, { title: "Die Ringe", hint: "", shown: false });
    const first = bodyOf<CollectResponse>(await find(ctx, guest, "ring-2"));
    expect(first.set).toMatchObject({ id: "ringe", label: "Die Ringe", shown: false });
    expect(first.set.quest).toEqual({
      id: expect.any(String) as string,
      title: "Zwei",
      icon: null,
      tasksDone: 1,
      tasks: 2,
      complete: false,
    });
    await talk(ctx, guest, "garten", "gaertner");
    // The same find again (repeating is harmless) now shows the completed quest.
    const done = bodyOf<CollectResponse>(await find(ctx, guest, "ring-2"));
    expect(done.set.quest).toMatchObject({ complete: true, tasksDone: 2, tasks: 2 });

    // A set that is shown never carries the quest.
    await settings(ctx, admin, { title: "", hint: "", shown: true });
    expect(bodyOf<CollectResponse>(await find(ctx, guest, "ring-2")).set).toMatchObject({
      shown: true,
      quest: null,
    });
  });

  it("[GAME-60] a find that finishes a stage of a left-out set's quest reports that stage as done", async () => {
    const { ctx, admin, guest } = await setup();
    await createQuest(ctx, admin, {
      title: "Zwei Stufen",
      startHint: "",
      start: null,
      stages: [
        { name: "", hint: "", tasks: [collectTask("ring-2")] },
        {
          name: "",
          hint: "",
          tasks: [talkTask("garten", "gaertner"), talkTask("kirche", "kuester")],
        },
      ],
      dialogues: [],
    });
    await settings(ctx, admin, { title: "Die Ringe", hint: "", shown: false });
    const answer = bodyOf<CollectResponse>(await find(ctx, guest, "ring-2"));
    expect(answer.set.quest).toMatchObject({ tasksDone: 1, tasks: 1, complete: false });
  });

  it("[MAP-42][GAME-60] a set left out whose item belongs to no quest gives its title and no quest", async () => {
    const { ctx, admin, guest } = await setup();
    await settings(ctx, admin, { title: "Die Ringe", hint: "", shown: false });
    const answer = bodyOf<CollectResponse>(await find(ctx, guest, "ring-1"));
    expect(answer.set).toMatchObject({ label: "Die Ringe", shown: false, quest: null });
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
