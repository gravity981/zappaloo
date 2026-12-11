import { MinigameError } from "@zappaloo/shared";
import type { MinigameManifest } from "@zappaloo/shared";
import { describe, expect, it } from "vitest";
import { testMinigameManifest } from "../../../backend/src/minigame/build.ts";
import { DEFAULT_MOCK_SETTINGS, MockMinigameBackend } from "./mock-backend.ts";
import type { MockSettings } from "./mock-backend.ts";

function make(
  manifest: MinigameManifest = testMinigameManifest(),
  settings: Partial<MockSettings> = {},
) {
  const clock = { now: 10_000 };
  const current: MockSettings = { ...DEFAULT_MOCK_SETTINGS, ...settings };
  const backend = new MockMinigameBackend(
    manifest,
    () => current,
    () => clock.now,
  );
  return { backend, clock, settings: current };
}

describe("the mock host of the minigame preview (MG-20)", () => {
  it("[MG-20][MG-02] init gives the mode, the player, the game and the statistics per variant, nothing else", async () => {
    const { backend } = make(undefined, { playerName: "Anna" });
    expect(await backend.init()).toEqual({
      sdkVersion: 1,
      mode: "preview",
      player: { name: "Anna" },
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
          unlocked: true,
          openAttempt: false,
          attempts: 0,
          best: null,
          completed: false,
        },
      ],
      progress: null,
      capabilities: { progress: true, leaderboard: true },
    });
  });

  it("[MG-20][MG-25] opens every variant, and simulates locks from the completions of the session", async () => {
    const { backend, clock, settings } = make();
    expect((await backend.init()).stats.map((stat) => stat.unlocked)).toEqual([true, true]);

    settings.simulateLocks = true;
    expect((await backend.init()).stats.map((stat) => stat.unlocked)).toEqual([true, false]);
    await expect(backend.start({ variant: "schwer", resume: false })).rejects.toMatchObject({
      code: "locked",
    });

    await backend.start({ variant: "leicht", resume: false });
    clock.now += 1000;
    const attempt = await backend.start({ variant: "leicht", resume: true });
    await backend.finish({ attemptId: attempt.attemptId, completed: true, score: 1800 });
    expect((await backend.init()).stats.map((stat) => stat.unlocked)).toEqual([true, true]);
  });

  it("[MG-06][MG-20] a start without resume abandons the open attempt, a start with resume continues it", async () => {
    const { backend } = make();
    const first = await backend.start({ variant: "leicht", resume: false });
    expect(await backend.start({ variant: "leicht", resume: true })).toEqual({
      attemptId: first.attemptId,
      resumed: true,
    });
    const second = await backend.start({ variant: "leicht", resume: false });
    expect(second.attemptId).not.toBe(first.attemptId);
    expect(second.resumed).toBe(false);
    // The abandoned one is closed: finishing it fails, and both count as played.
    await expect(
      backend.finish({ attemptId: first.attemptId, completed: true, score: 1000 }),
    ).rejects.toMatchObject({ code: "not_started" });
    expect(backend.state("leicht")).toMatchObject({ attempts: 2 });
    expect((await backend.init()).stats[0]).toMatchObject({ openAttempt: true, attempts: 2 });
  });

  it("[MG-25][MG-03] a variant is required with variants, refused without, and must exist", async () => {
    const { backend } = make();
    await expect(backend.start({ resume: false })).rejects.toMatchObject({ code: "invalid" });
    await expect(backend.start({ variant: "mittel", resume: false })).rejects.toMatchObject({
      code: "invalid",
    });
    const plain = testMinigameManifest();
    delete plain.variants;
    delete plain.variantLabel;
    const { backend: single } = make(plain);
    expect((await single.init()).stats.map((stat) => stat.variant)).toEqual([""]);
    await expect(single.start({ variant: "leicht", resume: false })).rejects.toMatchObject({
      code: "invalid",
    });
    await expect(single.start({ resume: false })).resolves.toMatchObject({ resumed: false });
  });

  it("[MG-08][MG-20] finish applies the bounds of the variant to the duration it measures itself", async () => {
    const { backend, clock } = make();
    const quick = await backend.start({ variant: "schwer", resume: false });
    clock.now += 499;
    // The manifest asks at least 500 ms for "schwer": the game cannot claim a longer duration, the mock measures it.
    await expect(
      backend.finish({ attemptId: quick.attemptId, completed: true, score: 900 }),
    ).rejects.toMatchObject({ code: "implausible" });
    // An implausible result closes the attempt.
    await expect(
      backend.finish({ attemptId: quick.attemptId, completed: true, score: 900 }),
    ).rejects.toMatchObject({ code: "not_started" });

    const slow = await backend.start({ variant: "schwer", resume: false });
    clock.now += 500;
    await expect(
      backend.finish({ attemptId: slow.attemptId, completed: true, score: 900 }),
    ).resolves.toEqual({ best: 900, newBest: true, completed: true });
  });

  it("[MG-06][MG-25] the personal best is per variant and follows the ranking: the lowest time counts", async () => {
    const { backend, clock } = make();
    const play = async (variant: string, score: number): Promise<unknown> => {
      const attempt = await backend.start({ variant, resume: false });
      clock.now += 1000;
      return backend.finish({ attemptId: attempt.attemptId, completed: true, score });
    };
    expect(await play("leicht", 1500)).toEqual({ best: 1500, newBest: true, completed: true });
    expect(await play("leicht", 1700)).toEqual({ best: 1500, newBest: false, completed: true });
    expect(await play("leicht", 1200)).toEqual({ best: 1200, newBest: true, completed: true });
    expect(backend.state("schwer")).toMatchObject({ best: null, completed: false });
  });

  it("[MG-20] the mock host's saved progress and the leaderboard follow the capabilities", async () => {
    const { backend, settings } = make();
    expect(await backend.saveProgress({ stage: 2 })).toEqual({ saved: true });
    expect((await backend.init()).progress).toEqual({
      data: { stage: 2 },
      savedByVersion: "1.0.0",
    });
    const board = await backend.getLeaderboard({ variant: "leicht", limit: 3 });
    expect(board?.entries).toHaveLength(3);
    expect(board?.me).toBeNull();

    settings.capabilities = { progress: false, leaderboard: false };
    expect(await backend.saveProgress({ stage: 3 })).toEqual({ saved: false });
    const session = await backend.init();
    expect(session.progress).toBeNull();
    expect(session.capabilities).toEqual({ progress: false, leaderboard: false });
    expect(await backend.getLeaderboard({ variant: "leicht" })).toBeNull();
  });

  it("[MG-20] the mock host's leaderboard ranks the made-up guests and the player's best by the game's ranking", async () => {
    const { backend, clock } = make(undefined, { playerName: "Anna" });
    const attempt = await backend.start({ variant: "leicht", resume: false });
    clock.now += 1000;
    await backend.finish({ attemptId: attempt.attemptId, completed: true, score: 100 });
    const board = await backend.getLeaderboard({ variant: "leicht" });
    expect(board?.me).toEqual({ rank: 1, score: 100 });
    expect(board?.entries[0]).toEqual({ rank: 1, name: "Anna", score: 100, me: true });
    const scores = board?.entries.map((entry) => entry.score) ?? [];
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
  });

  it("[MG-20] a game with the ranking none has no leaderboard, and reset forgets the session", async () => {
    const manifest = testMinigameManifest();
    manifest.scoring = { type: "completion", ranking: "none" };
    delete manifest.variants;
    delete manifest.variantLabel;
    const { backend } = make(manifest);
    expect((await backend.init()).capabilities.leaderboard).toBe(false);
    expect(await backend.getLeaderboard({})).toBeNull();
    const attempt = await backend.start({ resume: false });
    await expect(
      backend.finish({ attemptId: attempt.attemptId, completed: true, score: 3 }),
    ).rejects.toBeInstanceOf(MinigameError);
    backend.reset();
    expect(backend.state("")).toMatchObject({ attempts: 0, completed: false });
  });

  it("[MG-20] a new version of the same game keeps the session of the variants it still has", async () => {
    const { backend, clock } = make();
    const attempt = await backend.start({ variant: "leicht", resume: false });
    clock.now += 1000;
    await backend.finish({ attemptId: attempt.attemptId, completed: true, score: 1500 });
    const next = testMinigameManifest();
    next.version = "1.1.0";
    next.variants = [
      { id: "leicht", name: "Leicht" },
      { id: "mittel", name: "Mittel" },
    ];
    backend.setManifest(next);
    expect((await backend.init()).stats.map((stat) => [stat.variant, stat.best])).toEqual([
      ["leicht", 1500],
      ["mittel", null],
    ]);
    expect(backend.state("schwer")).toBeUndefined();
  });
});
