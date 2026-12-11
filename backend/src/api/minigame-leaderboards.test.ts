// The leaderboards (sw-architecture.md 4.6; MG-09, MG-10, MG-13, WEB-05) and the admin's reset of a person's results
// (4.7, MG-26), through the API. Finished attempts are written to the table directly where the ranking needs exact
// times; one test sends a real result.
import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type {
  MinigameImportResult,
  MinigameLeaderboard,
  MinigameRankings,
  MinigamesStatus,
  ZappalooAttempt,
  ZappalooSession,
} from "@zappaloo/shared";
import { buildMinigameArchive, buildTestMinigame, withManifest } from "../minigame/build.ts";
import { minigameAttempts, minigameProgress, users } from "../database/schema.ts";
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

/** An app with the test game (times, ascending; "leicht" and "schwer") imported and on, an admin and two guests. */
async function setup() {
  context = await createTestApp();
  const ctx = context;
  ctx.event.setSetting("platformOpen", true, "cli");
  const admin = await signIn(ctx, "boss", ["admin"]);
  const importGame = async (archive: Buffer) => {
    const imported = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/minigames",
      headers: { ...admin, "content-type": "application/vnd.zappaloo.minigame" },
      payload: archive,
    });
    const { id } = bodyOf<MinigameImportResult>(imported);
    await ctx.app.inject({
      method: "PUT",
      url: `/api/admin/minigames/${id}/active`,
      headers: admin,
      payload: { active: true },
    });
    return id;
  };
  const id = await importGame(buildTestMinigame());
  const anna = await signIn(ctx, "anna", ["vip"]);
  const ben = await signIn(ctx, "ben", ["vip"]);
  const userId = (username: string): number => {
    const row = ctx.database.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, username))
      .get();
    if (row === undefined) throw new Error(`no user ${username}`);
    return row.id;
  };
  /** A result of a member, finished at `at` (milliseconds after a fixed start), as the server stores it. */
  const record = (
    username: string,
    variant: string,
    score: number | null,
    at: number,
    options: { state?: "finished" | "open" | "abandoned"; completed?: boolean; game?: string } = {},
  ) => {
    const state = options.state ?? "finished";
    ctx.database.db
      .insert(minigameAttempts)
      .values({
        id: randomUUID(),
        eventId: ctx.event.eventId,
        userId: userId(username),
        minigameId: options.game ?? id,
        variant,
        version: "1.0.0",
        startedAt: new Date(1_000_000 + at - 1000),
        state,
        score: state === "finished" ? score : null,
        completed: state === "finished" && (options.completed ?? true),
        finishedAt: state === "finished" ? new Date(1_000_000 + at) : null,
      })
      .run();
  };
  return { ctx, admin, anna, ben, id, importGame, userId, record };
}

type Ctx = Awaited<ReturnType<typeof setup>>["ctx"];

const leaderboard = async (ctx: Ctx, headers: Headers, id: string, query = "?variant=leicht") =>
  ctx.app.inject({ url: `/api/minigames/${id}/leaderboard${query}`, headers });
const boardOf = async (ctx: Ctx, headers: Headers, id: string, query?: string) =>
  bodyOf<{ leaderboard: MinigameLeaderboard | null }>(await leaderboard(ctx, headers, id, query))
    .leaderboard;
const rankings = async (ctx: Ctx, headers: Headers) =>
  bodyOf<MinigameRankings>(await ctx.app.inject({ url: "/api/minigames/rankings", headers }));

describe("the leaderboard of a variant (MG-09, MG-10)", () => {
  it("[MG-09][MG-10] each member's best counts by the ranking, a tie goes to the earlier result, and getLeaderboard gives the top entries with the guest's own rank and best", async () => {
    const { ctx, admin, anna, ben, id, record } = await setup();
    record("anna", "leicht", 5000, 10);
    record("anna", "leicht", 4000, 30); // her best, reached after ben's equal time
    record("ben", "leicht", 4000, 20);
    record("ben", "leicht", 4000, 40); // the same best again: the earlier one counts
    record("boss", "leicht", 3000, 50); // every member is ranked, whatever their role
    record("boss", "leicht", null, 60, { state: "abandoned" });
    record("anna", "leicht", null, 70, { state: "open" });
    record("ben", "schwer", 1000, 80); // another variant, another leaderboard

    expect(await boardOf(ctx, anna, id)).toEqual({
      entries: [
        { rank: 1, name: "boss", score: 3000, me: false },
        { rank: 2, name: "ben", score: 4000, me: false },
        { rank: 3, name: "anna", score: 4000, me: true },
      ],
      me: { rank: 3, score: 4000 },
    });
    // With a limit the guest's own rank is still answered, also when they are not among the entries.
    expect(await boardOf(ctx, anna, id, "?variant=leicht&limit=2")).toEqual({
      entries: [
        { rank: 1, name: "boss", score: 3000, me: false },
        { rank: 2, name: "ben", score: 4000, me: false },
      ],
      me: { rank: 3, score: 4000 },
    });
    expect(await boardOf(ctx, ben, id, "?variant=schwer")).toEqual({
      entries: [{ rank: 1, name: "ben", score: 1000, me: true }],
      me: { rank: 1, score: 1000 },
    });
    // Without a result of their own, `me` is null.
    expect((await boardOf(ctx, admin, id, "?variant=schwer"))?.me).toBeNull();
  });

  it("[MG-09][MG-10] a result sent with finish appears on the leaderboard, and the session reports the capability", async () => {
    const { ctx, anna, id } = await setup();
    const session = bodyOf<ZappalooSession>(
      await ctx.app.inject({ url: `/api/minigames/${id}/session`, headers: anna }),
    );
    expect(session.capabilities.leaderboard).toBe(true);
    const attempt = bodyOf<ZappalooAttempt>(
      await ctx.app.inject({
        method: "POST",
        url: `/api/minigames/${id}/attempts`,
        headers: anna,
        payload: { variant: "leicht" },
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 120));
    await ctx.app.inject({
      method: "POST",
      url: `/api/minigames/${id}/attempts/${attempt.attemptId}/result`,
      headers: anna,
      payload: { completed: true, score: 4321 },
    });
    expect(await boardOf(ctx, anna, id)).toEqual({
      entries: [{ rank: 1, name: "anna", score: 4321, me: true }],
      me: { rank: 1, score: 4321 },
    });
  });

  it("[MG-10] a game with variants needs one of them: a missing or unknown variant and a limit above 50 are refused", async () => {
    const { ctx, anna, id } = await setup();
    const missing = await leaderboard(ctx, anna, id, "");
    expect(missing.statusCode).toBe(422);
    expect(bodyOf<{ error: { code: string } }>(missing).error.code).toBe("invalid");
    expect((await leaderboard(ctx, anna, id, "?variant=mittel")).statusCode).toBe(422);
    expect((await leaderboard(ctx, anna, id, "?variant=leicht&limit=51")).statusCode).toBe(400);
  });

  it("[MG-10] a game without ranking has no leaderboard: the capability is off and getLeaderboard answers null", async () => {
    const { ctx, anna, importGame } = await setup();
    const riddle = await importGame(
      buildMinigameArchive(
        withManifest((manifest) => {
          const riddle: Record<string, unknown> = {
            ...manifest,
            id: "riddle",
            name: "Rätsel",
            scoring: { type: "completion", ranking: "none" },
          };
          delete riddle.variants;
          delete riddle.variantLabel;
          return riddle;
        }),
      ),
    );
    const session = bodyOf<ZappalooSession>(
      await ctx.app.inject({ url: `/api/minigames/${riddle}/session`, headers: anna }),
    );
    expect(session.capabilities).toEqual({ progress: true, leaderboard: false });
    expect(await boardOf(ctx, anna, riddle, "")).toBeNull();
  });

  it("[MG-10][MG-22] the test play's getLeaderboard is the event's real leaderboard, read only: nobody is marked", async () => {
    const { ctx, admin, id, record } = await setup();
    record("boss", "leicht", 3000, 10);
    record("anna", "leicht", 4000, 20);
    const answer = await ctx.app.inject({
      url: `/api/admin/minigames/${id}/test/leaderboard?variant=leicht`,
      headers: admin,
    });
    expect(bodyOf<{ leaderboard: MinigameLeaderboard }>(answer).leaderboard).toEqual({
      entries: [
        { rank: 1, name: "boss", score: 3000, me: false },
        { rank: 2, name: "anna", score: 4000, me: false },
      ],
      me: null,
    });
    const session = bodyOf<ZappalooSession>(
      await ctx.app.inject({ url: `/api/admin/minigames/${id}/test/session`, headers: admin }),
    );
    expect(session.capabilities).toEqual({ progress: true, leaderboard: true });
  });
});

describe("the page Spiele & Ranglisten (WEB-05, MG-09, MG-13)", () => {
  it("[WEB-05][MG-09][MG-13] the active games with their variants: each with the top entries, the guest's best, rank and attempts, the unlock and the completions, and the address to start the game", async () => {
    const { ctx, admin, anna, id, record } = await setup();
    record("anna", "leicht", 4000, 10);
    record("anna", "leicht", 4500, 20);
    record("ben", "leicht", 3000, 30);
    record("ben", "schwer", 9000, 40, { completed: false });

    const page = await rankings(ctx, anna);
    expect(page.games).toHaveLength(1);
    const [game] = page.games;
    expect(game).toMatchObject({
      id,
      name: "Testspiel",
      scoring: { type: "time", ranking: "ascending" },
      variantLabel: "Schwierigkeit",
    });
    expect(game?.entrypoint).toMatch(/^\/minigames\/test-game\/.+\/game\/index\.html$/);
    expect(game?.variants).toEqual([
      {
        id: "leicht",
        name: "Leicht",
        requires: [],
        unlocked: true,
        attempts: 2,
        best: 4000,
        completed: true,
        completions: 2,
        leaderboard: {
          entries: [
            { rank: 1, name: "ben", score: 3000, me: false },
            { rank: 2, name: "anna", score: 4000, me: true },
          ],
          me: { rank: 2, score: 4000 },
        },
      },
      {
        id: "schwer",
        name: "Schwer",
        requires: ["leicht"],
        unlocked: true,
        attempts: 0,
        best: null,
        completed: false,
        completions: 0,
        leaderboard: {
          entries: [{ rank: 1, name: "ben", score: 9000, me: false }],
          me: null,
        },
      },
    ]);

    // A switched-off game is not on the page (MG-21).
    await ctx.app.inject({
      method: "PUT",
      url: `/api/admin/minigames/${id}/active`,
      headers: admin,
      payload: { active: false },
    });
    expect((await rankings(ctx, anna)).games).toEqual([]);
  });

  it("[WEB-05] a variant whose requirement is not completed is locked for the guest", async () => {
    const { ctx, anna, record } = await setup();
    record("anna", "leicht", 4000, 10, { completed: false });
    const [game] = (await rankings(ctx, anna)).games;
    expect(game?.variants.map((variant) => [variant.id, variant.unlocked])).toEqual([
      ["leicht", true],
      ["schwer", false],
    ]);
  });

  it("[WEB-05][ACS-07] the page needs a signed-in member, the feature Minispiele and, for a guest, access to the world", async () => {
    const { ctx, admin, anna } = await setup();
    expect((await ctx.app.inject({ url: "/api/minigames/rankings" })).statusCode).toBe(401);

    await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world",
      headers: { ...admin, "content-type": "application/vnd.zappaloo.world" },
      payload: buildTestWorld(),
    });
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/guest-access",
      headers: admin,
      payload: { enabled: false },
    });
    const closed = await ctx.app.inject({ url: "/api/minigames/rankings", headers: anna });
    expect(closed.statusCode).toBe(403);
    expect(bodyOf<{ error: { code: string } }>(closed).error.code).toBe("world_access_disabled");
    expect(
      (await ctx.app.inject({ url: "/api/minigames/rankings", headers: admin })).statusCode,
    ).toBe(200);

    ctx.event.setFeature("minigames", false, "cli");
    const off = await ctx.app.inject({ url: "/api/minigames/rankings", headers: admin });
    expect(bodyOf<{ error: { code: string } }>(off).error.code).toBe("feature_disabled");
  });
});

describe("resetting a person's results (MG-26)", () => {
  it("[MG-26] the admin resets one person's attempts and saved progress of one game; the others and other games stay; the reset is audited", async () => {
    const { ctx, admin, anna, id, userId, record } = await setup();
    record("anna", "leicht", 4000, 10);
    record("anna", "schwer", null, 20, { state: "open" });
    record("anna", "leicht", 4000, 30, { game: "other-game" });
    record("ben", "leicht", 3000, 40);
    await ctx.app.inject({
      method: "PUT",
      url: `/api/minigames/${id}/progress`,
      headers: anna,
      payload: { data: { level: 2 } },
    });

    const listed = bodyOf<MinigamesStatus>(
      await ctx.app.inject({ url: "/api/admin/minigames", headers: admin }),
    );
    expect(listed.games[0]?.stats.people.map((person) => person.name)).toEqual(["anna", "ben"]);
    expect(listed.games[0]?.stats.people.map((person) => person.username)).toEqual(["anna", "ben"]);

    const reset = await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/minigames/${id}/people/${String(userId("anna"))}`,
      headers: admin,
    });
    expect(reset.statusCode).toBe(200);
    expect(bodyOf<MinigamesStatus>(reset).games[0]?.stats.people.map((p) => p.name)).toEqual([
      "ben",
    ]);

    const left = ctx.database.db
      .select({ user: minigameAttempts.userId, game: minigameAttempts.minigameId })
      .from(minigameAttempts)
      .all();
    expect(left).toEqual(
      expect.arrayContaining([
        { user: userId("anna"), game: "other-game" },
        { user: userId("ben"), game: id },
      ]),
    );
    expect(left).toHaveLength(2);
    expect(ctx.database.db.select().from(minigameProgress).all()).toEqual([]);
    // She left the leaderboard; ben is first.
    expect(await boardOf(ctx, anna, id)).toEqual({
      entries: [{ rank: 1, name: "ben", score: 3000, me: false }],
      me: null,
    });

    const activity = bodyOf<{ entries: { action: string; name: string | null }[] }>(
      await ctx.app.inject({ url: "/api/admin/activity", headers: admin }),
    ).entries;
    expect(activity.find((entry) => entry.action === "minigame.reset")).toMatchObject({
      name: "Testspiel",
    });
  });

  it("[MG-26][ROLE-07] only an admin may reset, an unknown game is a 404, and a person without results changes nothing", async () => {
    const { ctx, admin, anna, id, userId } = await setup();
    const path = `/api/admin/minigames/${id}/people/${String(userId("ben"))}`;
    expect((await ctx.app.inject({ method: "DELETE", url: path, headers: anna })).statusCode).toBe(
      403,
    );
    expect(
      (
        await ctx.app.inject({
          method: "DELETE",
          url: `/api/admin/minigames/unknown/people/${String(userId("ben"))}`,
          headers: admin,
        })
      ).statusCode,
    ).toBe(404);
    expect((await ctx.app.inject({ method: "DELETE", url: path, headers: admin })).statusCode).toBe(
      200,
    );
    const activity = bodyOf<{ entries: { action: string }[] }>(
      await ctx.app.inject({ url: "/api/admin/activity", headers: admin }),
    ).entries;
    expect(activity.some((entry) => entry.action === "minigame.reset")).toBe(false);
  });
});
