// The leaderboard of the game world on the page "Minispiele" (sw-architecture.md 4.6; GAME-61, story 7.3f), through the
// API. Finds and completions are written to the tables directly where the ranking needs exact times.
import { afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { QuestRequest, WorldLeaderboard } from "@zappaloo/shared";
import { questProgress, users, worldCollectibleFinds } from "../database/schema.ts";
import { createTestApp, signIn } from "../test-support.ts";
import type { TestContext } from "../test-support.ts";
import { buildTestWorld } from "../world/build.ts";
import { WorldLeaderboardService } from "../world/leaderboard.ts";
import type { WorldService } from "../world/service.ts";

let context: TestContext | undefined;
afterEach(async () => {
  await context?.close();
  context = undefined;
});

type Headers = Record<string, string>;
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the caller names the body type
const bodyOf = <T>(response: { json: () => unknown }): T => response.json() as T;
const URL = "/api/world/leaderboard";

/** The test world (set "ringe": ring-1, ring-2 in "garten"), an admin and three guests. */
async function setup(options: { world?: boolean } = {}) {
  const ctx = await createTestApp();
  context = ctx;
  ctx.event.setSetting("platformOpen", true, "cli");
  const admin = await signIn(ctx, "boss", ["admin"]);
  if (options.world !== false) {
    await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world",
      headers: { ...admin, "content-type": "application/vnd.zappaloo.world" },
      payload: buildTestWorld(),
    });
  }
  await ctx.app.inject({
    method: "PUT",
    url: "/api/admin/world/guest-access",
    headers: admin,
    payload: { enabled: true },
  });
  const anna = await signIn(ctx, "anna", ["vip"]);
  const ben = await signIn(ctx, "ben", ["vip"]);
  const cleo = await signIn(ctx, "cleo", ["vip"]);
  const userId = (username: string): number => {
    const row = ctx.database.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, username))
      .get();
    if (row === undefined) throw new Error(`no user ${username}`);
    return row.id;
  };
  const quest = async (title: string): Promise<string> => {
    const payload: QuestRequest = {
      title,
      startHint: "",
      start: null,
      stages: [
        { name: "", hint: "", tasks: [{ kind: "talk", map: "garten", object: "gaertner" }] },
      ],
      dialogues: [],
    };
    const response = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world/quests",
      headers: admin,
      payload,
    });
    expect(response.statusCode).toBe(200);
    return bodyOf<{ id: string }>(response).id;
  };
  const complete = (username: string, questId: string, at: number) => {
    ctx.database.db
      .insert(questProgress)
      .values({
        eventId: ctx.event.eventId,
        userId: userId(username),
        questId,
        completedAt: new Date(at),
      })
      .run();
  };
  const find = (username: string, object: string, at: number) => {
    ctx.database.db
      .insert(worldCollectibleFinds)
      .values({
        eventId: ctx.event.eventId,
        userId: userId(username),
        mapId: "garten",
        objectName: object,
        setId: "ringe",
        foundAt: new Date(at),
      })
      .run();
  };
  const read = async (headers: Headers) =>
    bodyOf<WorldLeaderboard>(await ctx.app.inject({ url: URL, headers }));
  return { ctx, admin, anna, ben, cleo, quest, complete, find, read };
}

describe("the leaderboard of the game world (GAME-61)", () => {
  it("[GAME-61] counts a point per completed quest and per complete set; the time of the score is the latest completion; ties go to who was first; score 0 is not listed", async () => {
    const { anna, ben, cleo, quest, complete, find, read } = await setup();
    const q1 = await quest("Eins");
    const q2 = await quest("Zwei");
    // anna: quest 1 at 100 and the complete set at 300 -> 2 points at 300.
    complete("anna", q1, 100);
    find("anna", "ring-1", 200);
    find("anna", "ring-2", 300);
    // ben: both quests, the last at 250 -> 2 points at 250, so ahead of anna.
    complete("ben", q1, 150);
    complete("ben", q2, 250);
    // cleo: one ring of the two only -> 0 points, not listed.
    find("cleo", "ring-1", 50);

    const page = await read(anna);
    expect(page.available).toBe(true);
    expect(page.leaderboard).toEqual({
      entries: [
        { rank: 1, name: "ben", score: 2, me: false },
        { rank: 2, name: "anna", score: 2, me: true },
      ],
      me: { rank: 2, score: 2 },
    });
    const cleoView = await read(cleo);
    expect(cleoView.leaderboard.me).toBeNull();
    expect(cleoView.leaderboard.entries.map((entry) => entry.name)).toEqual(["ben", "anna"]);
    expect(cleoView.leaderboard.entries.every((entry) => !entry.me)).toBe(true);
    expect((await read(ben)).leaderboard.me).toEqual({ rank: 1, score: 2 });
  });

  it("[GAME-61] a removed quest is not counted, and a set is complete against the items of the active world", async () => {
    const { ctx, admin, anna, quest, complete, find, read } = await setup();
    const gone = await quest("Weg");
    const kept = await quest("Bleibt");
    complete("anna", gone, 100);
    complete("anna", kept, 110);
    expect((await read(anna)).leaderboard.me).toEqual({ rank: 1, score: 2 });
    await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/world/quests/${gone}`,
      headers: admin,
    });
    expect((await read(anna)).leaderboard.me).toEqual({ rank: 1, score: 1 });

    // A find of an item the world does not have does not complete anything: one of two is not a set.
    find("anna", "ring-1", 200);
    ctx.database.db
      .insert(worldCollectibleFinds)
      .values({
        eventId: ctx.event.eventId,
        userId:
          ctx.database.db.select().from(users).where(eq(users.username, "anna")).get()?.id ?? 0,
        mapId: "garten",
        objectName: "gone-ring",
        setId: "ringe",
        foundAt: new Date(210),
      })
      .run();
    expect((await read(anna)).leaderboard.me).toEqual({ rank: 1, score: 1 });
    find("anna", "ring-2", 220);
    expect((await read(anna)).leaderboard.me).toEqual({ rank: 1, score: 2 });
  });

  it("[GAME-61][MAP-42] a set left out of the discoveries does not count, and makes the leaderboard available no more than a draft does", async () => {
    const { ctx, admin, anna, quest, complete, find, read } = await setup();
    const leaveOut = (shown: boolean) =>
      ctx.app.inject({
        method: "PUT",
        url: "/api/admin/world/collectible-sets/ringe",
        headers: admin,
        payload: { title: "", hint: "", shown },
      });
    find("anna", "ring-1", 200);
    find("anna", "ring-2", 210);
    expect((await read(anna)).leaderboard.me).toEqual({ rank: 1, score: 1 });

    expect((await leaveOut(false)).statusCode).toBe(200);
    // Complete as before, but not counted; no quest and no shown set: nothing to show.
    expect(await read(anna)).toEqual({ available: false, leaderboard: { entries: [], me: null } });

    // A completed quest still counts.
    complete("anna", await quest("Eins"), 300);
    expect((await read(anna)).leaderboard.me).toEqual({ rank: 1, score: 1 });
    expect((await leaveOut(true)).statusCode).toBe(200);
    expect((await read(anna)).leaderboard.me).toEqual({ rank: 1, score: 2 });
  });

  it("[GAME-61] the answer has the score only: no total, no names of quests or sets", async () => {
    const { anna, quest, complete, find, ctx } = await setup();
    const q = await quest("Geheime Aufgabe");
    complete("anna", q, 100);
    find("anna", "ring-1", 200);
    find("anna", "ring-2", 210);
    const text = (await ctx.app.inject({ url: URL, headers: anna })).body;
    expect(Object.keys(JSON.parse(text) as object).sort()).toEqual(["available", "leaderboard"]);
    expect(text).not.toMatch(/Geheime Aufgabe|Ringe|ringe|total|ring-1/);
  });

  it("[GAME-61] is not available without quests and sets: no world, or a world without sets and no quest", async () => {
    const { anna, read } = await setup({ world: false });
    expect(await read(anna)).toEqual({ available: false, leaderboard: { entries: [], me: null } });
    // A world with a set is available even without a quest and a score.
    const withWorld = await setup();
    expect(await withWorld.read(withWorld.anna)).toEqual({
      available: true,
      leaderboard: { entries: [], me: null },
    });
  });

  it("[GAME-61][WEB-05][ACS-07] needs a signed-in member, the feature Minispiele and, for a guest, access to the world", async () => {
    const { ctx, admin, anna } = await setup();
    expect((await ctx.app.inject({ url: URL })).statusCode).toBe(401);
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/guest-access",
      headers: admin,
      payload: { enabled: false },
    });
    const closed = await ctx.app.inject({ url: URL, headers: anna });
    expect(closed.statusCode).toBe(403);
    expect(bodyOf<{ error: { code: string } }>(closed).error.code).toBe("world_access_disabled");
    expect((await ctx.app.inject({ url: URL, headers: admin })).statusCode).toBe(200);
    ctx.event.setFeature("minigames", false, "cli");
    const off = await ctx.app.inject({ url: URL, headers: admin });
    expect(bodyOf<{ error: { code: string } }>(off).error.code).toBe("feature_disabled");
  });

  it("[GAME-61][QST-02] a quest completed by finds made before it existed scores once the guest's log or world is read", async () => {
    const { ctx, admin, anna, ben, find, read } = await setup();
    // Both found ring-1 before the quest existed; one ring of the set "ringe" is no complete set.
    find("anna", "ring-1", 100);
    find("ben", "ring-1", 120);
    const payload: QuestRequest = {
      title: "Früher Fund",
      startHint: "",
      start: null,
      stages: [
        { name: "", hint: "", tasks: [{ kind: "collect", map: "garten", object: "ring-1" }] },
      ],
      dialogues: [],
    };
    const created = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world/quests",
      headers: admin,
      payload,
    });
    expect(created.statusCode).toBe(200);
    expect((await read(anna)).leaderboard.entries).toEqual([]);

    // Reading the log stores anna's completion, with the time of her find; reading the world stores ben's.
    expect(
      (await ctx.app.inject({ url: "/api/world/discoveries", headers: anna })).statusCode,
    ).toBe(200);
    expect((await read(anna)).leaderboard).toEqual({
      entries: [{ rank: 1, name: "anna", score: 1, me: true }],
      me: { rank: 1, score: 1 },
    });
    expect((await ctx.app.inject({ url: "/api/world", headers: ben })).statusCode).toBe(200);
    expect((await read(anna)).leaderboard.entries).toEqual([
      { rank: 1, name: "anna", score: 1, me: true },
      { rank: 2, name: "ben", score: 1, me: false },
    ]);
  });

  it("[GAME-61][QST-02] a stored completion of a quest that is now a draft does not score, and a draft makes nothing available", async () => {
    const { ctx, admin, anna, complete, read } = await setup();
    const created = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world/quests",
      headers: admin,
      payload: {
        title: "Entwurf",
        startHint: "",
        start: null,
        stages: [],
        dialogues: [],
      } satisfies QuestRequest,
    });
    expect(created.statusCode).toBe(200);
    const draft = bodyOf<{ id: string }>(created).id;
    complete("anna", draft, 100);
    expect((await read(anna)).leaderboard).toEqual({ entries: [], me: null });

    // A world without any set and with the draft only has nothing to discover (B8): seen through a world of maps
    // without collectibles.
    const noSets = {
      collectibleSets: () => [],
      activeObjects: () => [
        { id: "garten", clickables: [], npcs: [], portals: [], collectibles: [] },
      ],
    } as unknown as WorldService;
    const board = new WorldLeaderboardService(ctx.database, ctx.event, noSets);
    expect(board.leaderboard(0)).toEqual({
      available: false,
      leaderboard: { entries: [], me: null },
    });
    await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world/quests",
      headers: admin,
      payload: {
        title: "Mit Stufe",
        startHint: "",
        start: null,
        stages: [
          { name: "", hint: "", tasks: [{ kind: "talk", map: "garten", object: "gaertner" }] },
        ],
        dialogues: [],
      } satisfies QuestRequest,
    });
    expect(board.leaderboard(0).available).toBe(true);
  });
});
