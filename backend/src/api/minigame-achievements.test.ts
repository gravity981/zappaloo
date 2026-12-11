// The achievements a minigame unlocks (sw-architecture.md 3.9 "Minigames", ACH-07; story 7.1c), through the API: the
// targets the editor offers and checks (ACH-06), the unlock in the result's answer, the unlocks the guest's list makes
// of earlier completions (ACH-02), and the targets that point to nothing.
import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import type {
  AchievementsAdmin,
  AchievementsResponse,
  MinigameImportResult,
  ZappalooAttempt,
} from "@zappaloo/shared";
import { achievementUnlocks, minigameAttempts, users } from "../database/schema.ts";
import { buildMinigameArchive, buildTestMinigame, withManifest } from "../minigame/build.ts";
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

const icon = () =>
  sharp({ create: { width: 16, height: 16, channels: 4, background: "#e0a81c" } })
    .png()
    .toBuffer()
    .then((bytes) => bytes.toString("base64"));

/** A game without variants: one entry, «Minispiel geschafft: Rätsel». */
const riddleArchive = () =>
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
  );

/** The test game («Testspiel», «Schwierigkeit»: leicht, schwer) imported and on, a world, an admin and a guest. */
async function setup() {
  context = await createTestApp();
  const ctx = context;
  ctx.event.setSetting("platformOpen", true, "cli");
  const admin = await signIn(ctx, "boss", ["admin"]);
  // The guest's list of achievements needs an active world (ACH-01).
  await ctx.app.inject({
    method: "POST",
    url: "/api/admin/world",
    headers: { ...admin, "content-type": "application/vnd.zappaloo.world" },
    payload: buildTestWorld(),
  });
  const importGame = async (archive: Buffer, active = true) => {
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
      payload: { active },
    });
    return id;
  };
  const id = await importGame(buildTestMinigame());
  const anna = await signIn(ctx, "anna", ["vip"]);
  const userId = (username: string): number => {
    const row = ctx.database.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, username))
      .get();
    if (row === undefined) throw new Error(`no user ${username}`);
    return row.id;
  };
  /** An achievement made in the editor with the given minigame target; answers the response. */
  const link = async (target: string, title = "Puzzleprofi") =>
    ctx.app.inject({
      method: "POST",
      url: "/api/admin/achievements",
      headers: admin,
      payload: {
        title,
        text: null,
        hint: null,
        trigger: { kind: "minigame", target },
        icon: await icon(),
      },
    });
  const linked = async (target: string, title?: string) =>
    bodyOf<{ id: string }>(await link(target, title)).id;
  /** A completion stored at `at` (milliseconds after a fixed start), as a finished result leaves it. */
  const record = (
    variant: string,
    at: number,
    options: { game?: string; completed?: boolean } = {},
  ) => {
    ctx.database.db
      .insert(minigameAttempts)
      .values({
        id: randomUUID(),
        eventId: ctx.event.eventId,
        userId: userId("anna"),
        minigameId: options.game ?? id,
        variant,
        version: "1.0.0",
        startedAt: new Date(1_000_000 + at - 1000),
        state: "finished",
        score: 1000,
        completed: options.completed ?? true,
        finishedAt: new Date(1_000_000 + at),
      })
      .run();
  };
  /** Plays a variant to its end through the API and answers the result's answer. */
  const play = async (
    headers: Headers,
    variant: string | undefined,
    result: { completed: boolean; score?: number },
    base = `/api/minigames/${id}`,
  ) => {
    const attempt = bodyOf<ZappalooAttempt>(
      await ctx.app.inject({
        method: "POST",
        url: `${base}/attempts`,
        headers,
        payload: variant === undefined ? {} : { variant },
      }),
    );
    // The test game's plausibility wants a little time between start and result.
    await new Promise((resolve) => setTimeout(resolve, 120));
    return ctx.app.inject({
      method: "POST",
      url: `${base}/attempts/${attempt.attemptId}/result`,
      headers,
      payload: result,
    });
  };
  const achievements = async (headers: Headers) =>
    bodyOf<AchievementsResponse>(await ctx.app.inject({ url: "/api/achievements", headers }))
      .achievements;
  const editorList = async () =>
    bodyOf<AchievementsAdmin>(
      await ctx.app.inject({ url: "/api/admin/achievements", headers: admin }),
    );
  return {
    ctx,
    admin,
    anna,
    id,
    importGame,
    userId,
    link,
    linked,
    record,
    play,
    achievements,
    editorList,
  };
}

describe("the targets a minigame offers in the editor (ACH-06, ACH-07)", () => {
  it("[ACH-07][ACH-06] per imported game each variant, then any and all, a game without variants once, also a switched-off game; each target unlocks one achievement", async () => {
    const { importGame, link, linked, editorList } = await setup();
    await importGame(riddleArchive(), false);
    const taken = await linked("test-game:variant:schwer");

    const { triggers, achievements } = await editorList();
    const minigame = triggers.filter((trigger) => trigger.kind === "minigame");
    expect(minigame.map((trigger) => [trigger.target, trigger.label, trigger.minigame])).toEqual([
      [
        "riddle:variant:",
        "Rätsel",
        { game: "Rätsel", goal: "completed", variant: null, variantLabel: null },
      ],
      [
        "test-game:variant:leicht",
        "Testspiel",
        { game: "Testspiel", goal: "variant", variant: "Leicht", variantLabel: "Schwierigkeit" },
      ],
      [
        "test-game:variant:schwer",
        "Testspiel",
        { game: "Testspiel", goal: "variant", variant: "Schwer", variantLabel: "Schwierigkeit" },
      ],
      [
        "test-game:any",
        "Testspiel",
        { game: "Testspiel", goal: "any", variant: null, variantLabel: "Schwierigkeit" },
      ],
      [
        "test-game:all",
        "Testspiel",
        { game: "Testspiel", goal: "all", variant: null, variantLabel: "Schwierigkeit" },
      ],
    ]);
    // The target used by an achievement names it; the other kinds have no minigame.
    expect(
      minigame.find((trigger) => trigger.target === "test-game:variant:schwer")?.takenBy,
    ).toEqual({
      id: taken,
      title: "Puzzleprofi",
    });
    expect(
      triggers.filter((trigger) => trigger.kind !== "minigame").every((t) => t.minigame === null),
    ).toBe(true);
    expect(achievements[0]).toMatchObject({
      trigger: { kind: "minigame", target: "test-game:variant:schwer" },
      triggerLabel: "Testspiel",
      triggerMinigame: { goal: "variant", variant: "Schwer" },
      missing: false,
    });

    const twice = await link("test-game:variant:schwer", "Nochmal");
    expect(twice.statusCode).toBe(409);
    expect(bodyOf<{ error: { code: string } }>(twice).error.code).toBe("achievement_trigger_taken");
    for (const target of [
      "test-game:variant:mittel",
      "nogame:any",
      "test-game:best",
      "test-game",
    ]) {
      const refused = await link(target, target);
      expect(refused.statusCode, target).toBe(422);
    }
  });
});

describe("the unlock of a minigame achievement (ACH-07, ACH-02)", () => {
  it("[ACH-07][ACH-02] a completed result unlocks the variant's achievement: the answer names it once, the guest's list has it from then", async () => {
    const { anna, play, linked, achievements } = await setup();
    const id = await linked("test-game:variant:leicht");

    // A result that is not completed unlocks nothing.
    const failed = await play(anna, "leicht", { completed: false, score: 5000 });
    expect(bodyOf<{ unlocked: unknown[] }>(failed).unlocked).toEqual([]);
    expect((await achievements(anna)).find((item) => item.id === id)?.unlockedAt).toBeNull();

    const done = await play(anna, "leicht", { completed: true, score: 4000 });
    expect(done.statusCode).toBe(200);
    expect(bodyOf<Record<string, unknown>>(done)).toMatchObject({
      completed: true,
      unlocked: [
        {
          id,
          title: "Puzzleprofi",
          picture: expect.stringMatching(/^\/api\/achievements\//) as unknown,
        },
      ],
    });
    expect((await achievements(anna)).find((item) => item.id === id)?.unlockedAt).not.toBeNull();

    // Completed again: nothing new.
    const again = await play(anna, "leicht", { completed: true, score: 3000 });
    expect(bodyOf<{ unlocked: unknown[] }>(again).unlocked).toEqual([]);
  });

  it("[ACH-07] a game without variants unlocks its achievement when it is completed", async () => {
    const { anna, importGame, play, linked } = await setup();
    await importGame(riddleArchive());
    const id = await linked("riddle:variant:", "Rätselkönig");
    const done = await play(anna, undefined, { completed: true }, "/api/minigames/riddle");
    expect(bodyOf<{ unlocked: { id: string }[] }>(done).unlocked.map((item) => item.id)).toEqual([
      id,
    ]);
  });

  it("[ACH-07][ACH-02] completions stored before the achievement was linked unlock it in the guest's list: any at the first completion, all once every variant is completed, at the latest first completion", async () => {
    const { ctx, anna, userId, record, linked, achievements } = await setup();
    record("leicht", 30);
    record("leicht", 10);
    const any = await linked("test-game:any", "Einsteiger");
    const all = await linked("test-game:all", "Alles geschafft");
    const unlockedAt = async (id: string) =>
      (await achievements(anna)).find((item) => item.id === id)?.unlockedAt;

    expect(await unlockedAt(any)).toBe(new Date(1_000_010).toISOString());
    expect(await unlockedAt(all)).toBeNull();

    record("schwer", 50, { completed: false });
    expect(await unlockedAt(all)).toBeNull();
    record("schwer", 40);
    expect(await unlockedAt(all)).toBe(new Date(1_000_040).toISOString());
    expect(
      ctx.database.db
        .select()
        .from(achievementUnlocks)
        .where(eq(achievementUnlocks.userId, userId("anna")))
        .all(),
    ).toHaveLength(2);
  });

  it("[ACH-07][MG-22][MG-26] the admin's test play unlocks nothing, and a reset of the guest's results keeps the unlocks", async () => {
    const { ctx, admin, anna, id, userId, play, linked, achievements } = await setup();
    const achievement = await linked("test-game:variant:leicht");
    const test = await play(
      admin,
      "leicht",
      { completed: true, score: 4000 },
      `/api/admin/minigames/${id}/test`,
    );
    expect(test.statusCode).toBe(200);
    expect(bodyOf<{ unlocked: unknown[] }>(test).unlocked).toEqual([]);
    expect(
      (await achievements(admin)).find((item) => item.id === achievement)?.unlockedAt,
    ).toBeNull();

    await play(anna, "leicht", { completed: true, score: 4000 });
    const reset = await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/minigames/${id}/people/${String(userId("anna"))}`,
      headers: admin,
    });
    expect(reset.statusCode).toBe(200);
    expect(
      (await achievements(anna)).find((item) => item.id === achievement)?.unlockedAt,
    ).not.toBeNull();
  });
});

describe("a minigame target that points to nothing (ACH-06, ACH-07)", () => {
  it("[ACH-07][ACH-06] a switched-off game still counts; a removed game or a variant the new version dropped is missing, hidden from guests, and kept when saved unchanged", async () => {
    const { ctx, admin, anna, importGame, linked, achievements, editorList } = await setup();
    const hard = await linked("test-game:variant:schwer", "Profi");
    const riddleId = await importGame(riddleArchive());
    const riddle = await linked("riddle:variant:", "Rätselkönig");
    const listed = async () => (await achievements(anna)).map((item) => item.id);
    const missing = async () =>
      Object.fromEntries((await editorList()).achievements.map((item) => [item.id, item.missing]));

    await ctx.app.inject({
      method: "PUT",
      url: `/api/admin/minigames/${riddleId}/active`,
      headers: admin,
      payload: { active: false },
    });
    expect(await listed()).toEqual(expect.arrayContaining([hard, riddle]));
    expect(await missing()).toEqual({ [hard]: false, [riddle]: false });

    // A new version of the test game without «schwer».
    await importGame(
      buildMinigameArchive(
        withManifest((manifest) => ({
          ...manifest,
          version: "1.1.0",
          variants: [{ id: "leicht", name: "Leicht" }],
        })),
      ),
    );
    await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/minigames/${riddleId}`,
      headers: admin,
    });
    expect(await listed()).toEqual([]);
    expect(await missing()).toEqual({ [hard]: true, [riddle]: true });
    const list = await editorList();
    expect(list.achievements.find((item) => item.id === hard)).toMatchObject({
      triggerLabel: "test-game:variant:schwer",
      triggerMinigame: null,
    });
    expect(list.triggers.some((trigger) => trigger.target === "test-game:variant:schwer")).toBe(
      false,
    );

    // Saved unchanged, the missing target stays (ACH-06).
    const saved = await ctx.app.inject({
      method: "PUT",
      url: `/api/admin/achievements/${hard}`,
      headers: admin,
      payload: {
        title: "Profi",
        text: null,
        hint: null,
        trigger: { kind: "minigame", target: "test-game:variant:schwer" },
      },
    });
    expect(saved.statusCode).toBe(200);
  });

  it("[ACH-06] any and all are refused for a game without variants: «completed» is its one target", async () => {
    const { importGame, link, linked, editorList } = await setup();
    await importGame(riddleArchive());
    for (const target of ["riddle:any", "riddle:all"]) {
      const refused = await link(target, "Rätselkönig");
      expect(refused.statusCode).toBe(422);
    }
    const once = await linked("riddle:variant:", "Rätselkönig");
    expect((await editorList()).achievements.map((item) => item.id)).toEqual([once]);
  });

  it("[ACH-07][ACH-06] a new version without variants makes the any and all triggers missing, hidden from guests, and they unlock nothing", async () => {
    const { ctx, anna, importGame, linked, record, achievements, editorList } = await setup();
    const any = await linked("test-game:any", "Einsteiger");
    const all = await linked("test-game:all", "Alles geschafft");
    const missing = async () =>
      Object.fromEntries((await editorList()).achievements.map((item) => [item.id, item.missing]));
    expect(await missing()).toEqual({ [any]: false, [all]: false });

    record("leicht", 10);
    await importGame(
      buildMinigameArchive(
        withManifest((manifest) => {
          const next: Record<string, unknown> = { ...manifest, version: "1.1.0" };
          delete next.variants;
          delete next.variantLabel;
          return next;
        }),
      ),
    );
    expect(await missing()).toEqual({ [any]: true, [all]: true });
    expect(await achievements(anna)).toEqual([]);
    // The guest's list unlocks what stored completions fulfil: neither of the two.
    expect(ctx.database.db.select().from(achievementUnlocks).all()).toHaveLength(0);
  });
});
