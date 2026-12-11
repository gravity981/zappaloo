import { afterEach, describe, expect, it } from "vitest";
import type {
  MinigameImportResult,
  MinigamesStatus,
  ZappalooAttempt,
  ZappalooFinishResult,
  ZappalooSession,
} from "@zappaloo/shared";
import { buildMinigameArchive, buildTestMinigame, withManifest } from "../minigame/build.ts";
import { minigameAttempts, minigameProgress } from "../database/schema.ts";
import { createTestApp, signIn } from "../test-support.ts";
import { buildTestWorld } from "../world/build.ts";
import type { TestContext } from "../test-support.ts";

let context: TestContext | undefined;
afterEach(async () => {
  await context?.close();
  context = undefined;
});

type Headers = Record<string, string>;
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the caller names the body type
const bodyOf = <T>(response: { json: () => unknown }): T => response.json() as T;
const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** An app with the test game imported and switched on, an admin and two guests; the platform is open. */
async function setup(archive: Buffer = buildTestMinigame()) {
  context = await createTestApp();
  const ctx = context;
  ctx.event.setSetting("platformOpen", true, "cli");
  const admin = await signIn(ctx, "boss", ["admin"]);
  const imported = await ctx.app.inject({
    method: "POST",
    url: "/api/admin/minigames",
    headers: { ...admin, "content-type": "application/vnd.zappaloo.minigame" },
    payload: archive,
  });
  const id = bodyOf<MinigameImportResult>(imported).id;
  await ctx.app.inject({
    method: "PUT",
    url: `/api/admin/minigames/${id}/active`,
    headers: admin,
    payload: { active: true },
  });
  return {
    ctx,
    admin,
    id,
    anna: await signIn(ctx, "anna", ["vip"]),
    ben: await signIn(ctx, "ben", ["vip"]),
  };
}

type Ctx = Awaited<ReturnType<typeof setup>>["ctx"];

const start = (ctx: Ctx, headers: Headers, id: string, body: object = { variant: "leicht" }) =>
  ctx.app.inject({ method: "POST", url: `/api/minigames/${id}/attempts`, headers, payload: body });
const finish = (ctx: Ctx, headers: Headers, id: string, attemptId: string, body: object) =>
  ctx.app.inject({
    method: "POST",
    url: `/api/minigames/${id}/attempts/${attemptId}/result`,
    headers,
    payload: body,
  });
const session = async (ctx: Ctx, headers: Headers, id: string) =>
  bodyOf<ZappalooSession>(await ctx.app.inject({ url: `/api/minigames/${id}/session`, headers }));
const attemptOf = async (ctx: Ctx, headers: Headers, id: string, body?: object) =>
  bodyOf<ZappalooAttempt>(await start(ctx, headers, id, body));
const statsOf = async (ctx: Ctx, headers: Headers, id: string, variant: string) =>
  (await session(ctx, headers, id)).stats.find((entry) => entry.variant === variant);

describe("an attempt and its result (MG-03, MG-05, MG-06)", () => {
  it("[MG-03][MG-05] a guest starts an attempt and sends its result; the server measures the duration and the statistics follow", async () => {
    const { ctx, id, anna } = await setup();
    const attempt = await attemptOf(ctx, anna, id);
    expect(attempt).toMatchObject({ resumed: false });
    await wait(150);
    const answer = await finish(ctx, anna, id, attempt.attemptId, {
      completed: true,
      score: 4200,
      data: { rounds: 3 },
    });
    expect(answer.statusCode).toBe(200);
    expect(bodyOf<ZappalooFinishResult>(answer)).toEqual({
      best: 4200,
      newBest: true,
      completed: true,
      unlocked: [],
    });

    expect(await statsOf(ctx, anna, id, "leicht")).toEqual({
      variant: "leicht",
      unlocked: true,
      openAttempt: false,
      attempts: 1,
      best: 4200,
      completed: true,
    });
    // The duration is the server's: the start to the result, never what the game says.
    const [row] = ctx.database.db.select().from(minigameAttempts).all();
    expect(row?.durationMs).toBeGreaterThanOrEqual(150);
    expect(row?.score).toBe(4200);
    expect(JSON.parse(row?.resultData ?? "null")).toEqual({ rounds: 3 });
  });

  it("[MG-06] the personal best follows the ranking: a lower time is better for an ascending game, and a worse result is no new best", async () => {
    const { ctx, id, anna } = await setup();
    const first = await attemptOf(ctx, anna, id);
    await wait(120);
    await finish(ctx, anna, id, first.attemptId, { completed: true, score: 5000 });
    const worse = await attemptOf(ctx, anna, id);
    await wait(120);
    const worseAnswer = bodyOf<ZappalooFinishResult>(
      await finish(ctx, anna, id, worse.attemptId, { completed: true, score: 6000 }),
    );
    expect(worseAnswer).toEqual({ best: 5000, newBest: false, completed: true, unlocked: [] });
    const better = await attemptOf(ctx, anna, id);
    await wait(120);
    const betterAnswer = bodyOf<ZappalooFinishResult>(
      await finish(ctx, anna, id, better.attemptId, { completed: true, score: 4000 }),
    );
    expect(betterAnswer).toEqual({ best: 4000, newBest: true, completed: true, unlocked: [] });
    expect((await statsOf(ctx, anna, id, "leicht"))?.attempts).toBe(3);
  });

  it("[MG-06] a new start closes the open attempt as abandoned; with resume the open attempt is continued; one open attempt per variant", async () => {
    const { ctx, id, anna } = await setup();
    const first = await attemptOf(ctx, anna, id);
    expect((await statsOf(ctx, anna, id, "leicht"))?.openAttempt).toBe(true);

    const resumed = await attemptOf(ctx, anna, id, { variant: "leicht", resume: true });
    expect(resumed).toEqual({ attemptId: first.attemptId, resumed: true });

    const second = await attemptOf(ctx, anna, id);
    expect(second.attemptId).not.toBe(first.attemptId);
    expect(second.resumed).toBe(false);
    // The abandoned attempt stays counted as played; only one is open.
    expect((await statsOf(ctx, anna, id, "leicht"))?.attempts).toBe(2);
    const open = ctx.database.db
      .select()
      .from(minigameAttempts)
      .all()
      .filter((row) => row.state === "open");
    expect(open).toHaveLength(1);
    // The abandoned attempt cannot be finished any more.
    await wait(120);
    const late = await finish(ctx, anna, id, first.attemptId, { completed: true, score: 1000 });
    expect(late.statusCode).toBe(409);
    expect(late.json()).toMatchObject({ error: { code: "not_started" } });

    // Resume without an open attempt starts a new one.
    await finish(ctx, anna, id, second.attemptId, { completed: true, score: 1000 });
    const fresh = await attemptOf(ctx, anna, id, { variant: "leicht", resume: true });
    expect(fresh.resumed).toBe(false);
  });
});

describe("what the server accepts (MG-07, MG-08)", () => {
  it("[MG-08] a result is accepted once; the same result sent again is answered again, another one is refused", async () => {
    const { ctx, id, anna } = await setup();
    const attempt = await attemptOf(ctx, anna, id);
    await wait(120);
    const result = { completed: true, score: 3000 };
    const answer = bodyOf<ZappalooFinishResult>(
      await finish(ctx, anna, id, attempt.attemptId, result),
    );
    // A lost answer: the game sends the same result again.
    const again = await finish(ctx, anna, id, attempt.attemptId, result);
    expect(again.statusCode).toBe(200);
    expect(bodyOf<ZappalooFinishResult>(again)).toEqual(answer);
    const other = await finish(ctx, anna, id, attempt.attemptId, { completed: true, score: 100 });
    expect(other.statusCode).toBe(409);
    expect((await statsOf(ctx, anna, id, "leicht"))?.best).toBe(3000);
  });

  it("[MG-08][ACS-07] an attempt of another guest or an unknown attempt cannot be finished", async () => {
    const { ctx, id, anna, ben } = await setup();
    const attempt = await attemptOf(ctx, anna, id);
    await wait(120);
    const stolen = await finish(ctx, ben, id, attempt.attemptId, { completed: true, score: 1 });
    expect(stolen.statusCode).toBe(409);
    expect(stolen.json()).toMatchObject({ error: { code: "not_started" } });
    const unknown = await finish(ctx, anna, id, "gibt-es-nicht", { completed: true, score: 1 });
    expect(unknown.statusCode).toBe(409);
    // Anna's attempt is still open for her.
    expect(
      (await finish(ctx, anna, id, attempt.attemptId, { completed: true, score: 1 })).statusCode,
    ).toBe(200);
  });

  it("[MG-07][MG-08] a result that does not match the manifest is refused and the attempt stays open; one outside the plausible bounds closes it", async () => {
    const { ctx, id, anna } = await setup();
    const attempt = await attemptOf(ctx, anna, id);
    await wait(120);
    // A time game needs a score of 0 or more; a negative one, none and unknown fields are invalid.
    for (const body of [
      { completed: true, score: -5 },
      { completed: true },
      { completed: true, score: 1.5 },
      { completed: true, score: 100, data: "x".repeat(5000) },
    ]) {
      const refused = await finish(ctx, anna, id, attempt.attemptId, body);
      expect(refused.statusCode).toBe(422);
      expect(refused.json()).toMatchObject({ error: { code: "invalid" } });
    }
    expect((await statsOf(ctx, anna, id, "leicht"))?.openAttempt).toBe(true);
    expect(
      (await finish(ctx, anna, id, attempt.attemptId, { completed: true, score: 100 })).statusCode,
    ).toBe(200);

    // Faster than the game allows (minDurationMs 100): implausible, and the attempt is closed without a result.
    const quick = await attemptOf(ctx, anna, id);
    const implausible = await finish(ctx, anna, id, quick.attemptId, { completed: true, score: 1 });
    expect(implausible.statusCode).toBe(422);
    expect(implausible.json()).toMatchObject({ error: { code: "implausible" } });
    expect((await statsOf(ctx, anna, id, "leicht"))?.openAttempt).toBe(false);
    const closed = await finish(ctx, anna, id, quick.attemptId, { completed: true, score: 1 });
    expect(closed.statusCode).toBe(409);
  });
});

describe("variants (MG-06)", () => {
  it("[MG-06] a variant is locked until what it requires is completed; a missing or unknown variant is invalid", async () => {
    const { ctx, id, anna } = await setup();
    const locked = await start(ctx, anna, id, { variant: "schwer" });
    expect(locked.statusCode).toBe(403);
    expect(locked.json()).toMatchObject({ error: { code: "locked" } });
    expect((await statsOf(ctx, anna, id, "schwer"))?.unlocked).toBe(false);

    expect((await start(ctx, anna, id, {})).statusCode).toBe(422);
    expect((await start(ctx, anna, id, { variant: "unmöglich" })).statusCode).toBe(422);

    const easy = await attemptOf(ctx, anna, id);
    await wait(120);
    await finish(ctx, anna, id, easy.attemptId, { completed: true, score: 9000 });
    expect((await statsOf(ctx, anna, id, "schwer"))?.unlocked).toBe(true);
    expect((await start(ctx, anna, id, { variant: "schwer" })).statusCode).toBe(200);
    // Another guest's completion unlocks nothing for this one.
    const { ben } = { ben: await signIn(ctx, "ben2", ["vip"]) };
    expect((await start(ctx, ben, id, { variant: "schwer" })).statusCode).toBe(403);
  });

  it("[MG-06] a game without variants starts without one and refuses a variant", async () => {
    const plain = buildMinigameArchive(
      withManifest((manifest) => {
        const rest = { ...manifest };
        delete rest.variants;
        delete rest.variantLabel;
        return { ...rest, id: "plain-game", plausibility: { minDurationMs: 0 } };
      }),
    );
    const { ctx, id, anna } = await setup(plain);
    expect((await start(ctx, anna, id, { variant: "x" })).statusCode).toBe(422);
    const attempt = await attemptOf(ctx, anna, id, {});
    expect(attempt.attemptId).toBeTruthy();
    expect((await session(ctx, anna, id)).stats).toEqual([
      { variant: "", unlocked: true, openAttempt: true, attempts: 1, best: null, completed: false },
    ]);
  });
});

describe("a new version of the game (MG-08, MG-25)", () => {
  it("[MG-08][MG-25] an open attempt of a variant the new version dropped is closed as abandoned and its result refused as unavailable", async () => {
    const { ctx, admin, id, anna } = await setup();
    const attempt = await attemptOf(ctx, anna, id, { variant: "leicht" });
    const without = withManifest((manifest) => ({
      ...manifest,
      version: "1.1.0",
      variants: [{ id: "neu", name: "Neu" }],
    }));
    const replaced = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/minigames",
      headers: { ...admin, "content-type": "application/vnd.zappaloo.minigame" },
      payload: buildMinigameArchive(without),
    });
    expect(replaced.statusCode).toBe(200);
    await wait(120);
    const refused = await finish(ctx, anna, id, attempt.attemptId, { completed: true, score: 100 });
    expect(refused.statusCode).toBe(404);
    expect(refused.json()).toMatchObject({ error: { code: "unavailable" } });
    const [row] = ctx.database.db.select().from(minigameAttempts).all();
    expect(row?.state).toBe("abandoned");
  });
});

describe("what the game is told (MG-02)", () => {
  it("[MG-02] the session holds the player's name, the game, the statistics and the capabilities, and nothing else", async () => {
    const { ctx, id, anna } = await setup();
    const answer = await session(ctx, anna, id);
    expect(answer).toEqual({
      sdkVersion: 1,
      mode: "play",
      player: { name: expect.any(String) as unknown },
      game: { id: "test-game", version: "1.0.0" },
      stats: [
        {
          variant: "leicht",
          unlocked: true,
          openAttempt: false,
          attempts: 0,
          best: null,
          completed: false,
        },
        {
          variant: "schwer",
          unlocked: false,
          openAttempt: false,
          attempts: 0,
          best: null,
          completed: false,
        },
      ],
      progress: null,
      // The test game ranks its times (story 7.1b): the leaderboard is on.
      capabilities: { progress: true, leaderboard: true },
    });
  });
});

describe("saved progress (MG-23)", () => {
  const save = (ctx: Ctx, headers: Headers, id: string, data: unknown) =>
    ctx.app.inject({
      method: "PUT",
      url: `/api/minigames/${id}/progress`,
      headers,
      payload: { data },
    });
  const replace = (ctx: Ctx, admin: Headers, version: string) =>
    ctx.app.inject({
      method: "POST",
      url: "/api/admin/minigames",
      headers: { ...admin, "content-type": "application/vnd.zappaloo.minigame" },
      payload: buildMinigameArchive(withManifest((manifest) => ({ ...manifest, version }))),
    });

  it("[MG-23] a game saves one progress value per guest, init returns it with the version that saved it, and a new save replaces it", async () => {
    const { ctx, id, anna, ben } = await setup();
    expect((await session(ctx, anna, id)).progress).toBeNull();
    const saved = await save(ctx, anna, id, { stage: 2, pieces: [1, 2, 3] });
    expect(saved.statusCode).toBe(200);
    expect(saved.json()).toEqual({ saved: true });
    expect((await session(ctx, anna, id)).progress).toEqual({
      data: { stage: 2, pieces: [1, 2, 3] },
      savedByVersion: "1.0.0",
    });
    await save(ctx, anna, id, { stage: 3 });
    expect((await session(ctx, anna, id)).progress?.data).toEqual({ stage: 3 });
    // Another guest has their own progress, and progress is no result: the statistics stay empty.
    expect((await session(ctx, ben, id)).progress).toBeNull();
    expect((await statsOf(ctx, anna, id, "leicht"))?.attempts).toBe(0);
  });

  it("[MG-23] at most 64 KB of JSON is saved; more is refused as invalid and the progress before stays", async () => {
    const { ctx, id, anna } = await setup();
    await save(ctx, anna, id, "first");
    // The JSON of a string of n characters has n + 2 bytes with its quotes.
    const fits = "a".repeat(64 * 1024 - 2);
    expect((await save(ctx, anna, id, fits)).statusCode).toBe(200);
    const larger = await save(ctx, anna, id, `${fits}a`);
    expect(larger.statusCode).toBe(422);
    expect(larger.json()).toMatchObject({ error: { code: "invalid" } });
    expect((await session(ctx, anna, id)).progress?.data).toBe(fits);
  });

  it("[MG-23][MG-17][MG-21] progress is kept when a new version is imported and, hidden, when the game is removed; an inactive game saves nothing", async () => {
    const { ctx, admin, id, anna } = await setup();
    await save(ctx, anna, id, { stage: 4 });
    expect((await replace(ctx, admin, "1.1.0")).statusCode).toBe(200);
    // The game decides what to do with what an older version saved.
    expect((await session(ctx, anna, id)).progress).toEqual({
      data: { stage: 4 },
      savedByVersion: "1.0.0",
    });
    await save(ctx, anna, id, { stage: 5 });
    expect((await session(ctx, anna, id)).progress?.savedByVersion).toBe("1.1.0");

    const removed = await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/minigames/${id}`,
      headers: admin,
    });
    expect(removed.statusCode).toBe(200);
    expect((await save(ctx, anna, id, { stage: 6 })).statusCode).toBe(404);
    expect((await replace(ctx, admin, "1.2.0")).statusCode).toBe(200);
    await ctx.app.inject({
      method: "PUT",
      url: `/api/admin/minigames/${id}/active`,
      headers: admin,
      payload: { active: true },
    });
    expect((await session(ctx, anna, id)).progress).toEqual({
      data: { stage: 5 },
      savedByVersion: "1.1.0",
    });

    await ctx.app.inject({
      method: "PUT",
      url: `/api/admin/minigames/${id}/active`,
      headers: admin,
      payload: { active: false },
    });
    const inactive = await save(ctx, anna, id, { stage: 7 });
    expect(inactive.statusCode).toBe(404);
    expect(inactive.json()).toMatchObject({ error: { code: "unavailable" } });
  });

  it("[MG-23] progress belongs to the membership and is deleted with it (SEC-08)", async () => {
    const { ctx, id, anna } = await setup();
    await save(ctx, anna, id, { stage: 1 });
    expect(ctx.database.db.select().from(minigameProgress).all()).toHaveLength(1);
    ctx.database.sqlite.exec(
      "DELETE FROM memberships WHERE user_id = (SELECT id FROM users WHERE username = 'anna')",
    );
    expect(ctx.database.db.select().from(minigameProgress).all()).toEqual([]);
  });
});

describe("who may play (ACS-07, MG-21, CFG-03)", () => {
  it("[ACS-07][MG-21][CFG-03] every call needs a signed-in guest; an inactive or unknown game and a switched-off feature are refused", async () => {
    const { ctx, admin, id, anna } = await setup();
    const calls = (headers: Headers, game: string) => [
      ctx.app.inject({ url: `/api/minigames/${game}/session`, headers }),
      ctx.app.inject({
        method: "POST",
        url: `/api/minigames/${game}/attempts`,
        headers,
        payload: { variant: "leicht" },
      }),
      ctx.app.inject({
        method: "POST",
        url: `/api/minigames/${game}/attempts/x/result`,
        headers,
        payload: { completed: true, score: 1 },
      }),
    ];
    for (const response of await Promise.all(calls({}, id))) expect(response.statusCode).toBe(401);

    for (const response of await Promise.all(calls(anna, "gibt-es-nicht"))) {
      expect(response.statusCode).toBe(404);
    }
    // Switched off, the game cannot be played, but its results stay.
    const attempt = await attemptOf(ctx, anna, id);
    await ctx.app.inject({
      method: "PUT",
      url: `/api/admin/minigames/${id}/active`,
      headers: admin,
      payload: { active: false },
    });
    for (const response of await Promise.all(calls(anna, id)))
      expect(response.statusCode).toBe(404);
    await ctx.app.inject({
      method: "PUT",
      url: `/api/admin/minigames/${id}/active`,
      headers: admin,
      payload: { active: true },
    });
    expect((await statsOf(ctx, anna, id, "leicht"))?.openAttempt).toBe(true);
    expect(attempt.attemptId).toBeTruthy();

    ctx.event.setFeature("minigames", false, "cli");
    for (const response of await Promise.all(calls(anna, id))) {
      expect(response.statusCode).toBe(404);
      expect(response.json()).toMatchObject({ error: { code: "feature_disabled" } });
    }
  });

  it("[ACS-07] with the guests' access to the world off, a guest cannot play; an admin still can", async () => {
    const { ctx, admin, id, anna } = await setup();
    await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world",
      headers: { ...admin, "content-type": "application/vnd.zappaloo.world" },
      payload: buildTestWorld(),
    });
    const attempt = await attemptOf(ctx, anna, id);
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/guest-access",
      headers: admin,
      payload: { enabled: false },
    });
    for (const response of [
      await ctx.app.inject({ url: "/api/minigames", headers: anna }),
      await ctx.app.inject({ url: `/api/minigames/${id}/session`, headers: anna }),
      await start(ctx, anna, id),
      await finish(ctx, anna, id, attempt.attemptId, { completed: true, score: 100 }),
    ]) {
      expect(response.statusCode).toBe(403);
      expect(response.json()).toMatchObject({ error: { code: "world_access_disabled" } });
    }
    expect(
      (await ctx.app.inject({ url: `/api/minigames/${id}/session`, headers: admin })).statusCode,
    ).toBe(200);
  });

  it("[ACS-07] while the platform is closed a guest cannot play", async () => {
    const { ctx, id, anna } = await setup();
    ctx.event.setSetting("platformOpen", false, "cli");
    expect(
      (await ctx.app.inject({ url: `/api/minigames/${id}/session`, headers: anna })).statusCode,
    ).toBe(403);
    expect((await start(ctx, anna, id)).statusCode).toBe(403);
  });
});

describe("the statistics of the admin's list (MG-17)", () => {
  it("[MG-17] players, attempts and the guests who completed each variant are counted from the attempts", async () => {
    const { ctx, admin, id, anna, ben } = await setup();
    const a = await attemptOf(ctx, anna, id);
    await wait(120);
    await finish(ctx, anna, id, a.attemptId, { completed: true, score: 5000 });
    await attemptOf(ctx, anna, id); // abandoned by the next start
    await attemptOf(ctx, anna, id);
    await attemptOf(ctx, ben, id); // open, never finished

    const list = bodyOf<MinigamesStatus>(
      await ctx.app.inject({ url: "/api/admin/minigames", headers: admin }),
    );
    expect(list.games[0]?.stats).toEqual({
      players: 2,
      attempts: 4,
      completions: [
        { variant: "leicht", guests: 1 },
        { variant: "schwer", guests: 0 },
      ],
      people: [
        { id: expect.any(Number) as number, name: "anna", username: "anna" },
        { id: expect.any(Number) as number, name: "ben", username: "ben" },
      ],
    });
  });
});

describe("the admin's test play (MG-22)", () => {
  const testCall = (ctx: Ctx, headers: Headers, id: string, path: string, body?: object) =>
    ctx.app.inject({
      method: body === undefined ? "GET" : "POST",
      url: `/api/admin/minigames/${id}/test/${path}`,
      headers,
      ...(body === undefined ? {} : { payload: body }),
    });

  it("[MG-22] an admin plays any imported game, also an inactive one, in the mode test: every variant is open and nothing is stored", async () => {
    const { ctx, admin, id } = await setup();
    await ctx.app.inject({
      method: "PUT",
      url: `/api/admin/minigames/${id}/active`,
      headers: admin,
      payload: { active: false },
    });
    const opened = bodyOf<ZappalooSession>(await testCall(ctx, admin, id, "session"));
    expect(opened.mode).toBe("test");
    expect(opened.stats.every((entry) => entry.unlocked && entry.attempts === 0)).toBe(true);

    // The locked variant can be tested, with the same checks on the result as in play.
    const attempt = bodyOf<ZappalooAttempt>(
      await testCall(ctx, admin, id, "attempts", { variant: "schwer" }),
    );
    expect(attempt.attemptId).toMatch(/^test-/);
    const quick = await testCall(ctx, admin, id, `attempts/${attempt.attemptId}/result`, {
      completed: true,
      score: 1,
    });
    expect(quick.statusCode).toBe(422);
    expect(quick.json()).toMatchObject({ error: { code: "implausible" } });

    const second = bodyOf<ZappalooAttempt>(
      await testCall(ctx, admin, id, "attempts", { variant: "leicht" }),
    );
    await wait(120);
    const answer = await testCall(ctx, admin, id, `attempts/${second.attemptId}/result`, {
      completed: true,
      score: 777,
    });
    expect(bodyOf<ZappalooFinishResult>(answer)).toEqual({
      best: 777,
      newBest: true,
      completed: true,
      // The test play unlocks nothing (ACH-07).
      unlocked: [],
    });
    // As in play, the same result after a lost answer is answered again, another one is refused.
    const again = await testCall(ctx, admin, id, `attempts/${second.attemptId}/result`, {
      completed: true,
      score: 777,
    });
    expect(again.statusCode).toBe(200);
    expect(bodyOf<ZappalooFinishResult>(again)).toEqual(bodyOf<ZappalooFinishResult>(answer));
    const other = await testCall(ctx, admin, id, `attempts/${second.attemptId}/result`, {
      completed: true,
      score: 5,
    });
    expect(other.statusCode).toBe(409);

    // Progress takes the same path as in play: checked and answered as saved, but kept nowhere (MG-23).
    expect(opened.capabilities).toEqual({ progress: true, leaderboard: true });
    const saveTest = (data: unknown) =>
      ctx.app.inject({
        method: "PUT",
        url: `/api/admin/minigames/${id}/test/progress`,
        headers: admin,
        payload: { data },
      });
    expect((await saveTest({ stage: 2 })).json()).toEqual({ saved: true });
    expect((await saveTest("a".repeat(64 * 1024))).statusCode).toBe(422);
    expect(bodyOf<ZappalooSession>(await testCall(ctx, admin, id, "session")).progress).toBeNull();
    expect(ctx.database.db.select().from(minigameProgress).all()).toEqual([]);

    // Nothing was stored, and the statistics of the list stay empty.
    expect(ctx.database.db.select().from(minigameAttempts).all()).toEqual([]);
    const list = bodyOf<MinigamesStatus>(
      await ctx.app.inject({ url: "/api/admin/minigames", headers: admin }),
    );
    expect(list.games[0]?.stats.attempts).toBe(0);
  });

  it("[MG-22][ACS-07] only an admin may test, an unknown game is a 404, and the feature switch turns it off", async () => {
    const { ctx, admin, id, anna } = await setup();
    expect((await testCall(ctx, anna, id, "session")).statusCode).toBe(403);
    expect((await testCall(ctx, {}, id, "session")).statusCode).toBe(401);
    expect((await testCall(ctx, admin, "gibt-es-nicht", "session")).statusCode).toBe(404);
    // A test attempt belongs to the admin who started it.
    const attempt = bodyOf<ZappalooAttempt>(
      await testCall(ctx, admin, id, "attempts", { variant: "leicht" }),
    );
    const other = await signIn(ctx, "boss2", ["admin"]);
    const stolen = await testCall(ctx, other, id, `attempts/${attempt.attemptId}/result`, {
      completed: true,
      score: 1,
    });
    expect(stolen.statusCode).toBe(409);
    ctx.event.setFeature("minigames", false, "cli");
    const off = await testCall(ctx, admin, id, "session");
    expect(off.statusCode).toBe(404);
    expect(off.json()).toMatchObject({ error: { code: "feature_disabled" } });
  });
});
