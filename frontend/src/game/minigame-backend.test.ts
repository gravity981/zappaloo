// The app's backend of the SDK host: the server's refusals become the errors the SDK knows (MG-03, MG-19; 4.3).
import { afterEach, describe, expect, it, vi } from "vitest";
import { MinigameError } from "@zappaloo/shared";
import { minigameApiBase, serverMinigameBackend } from "./minigame-backend.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The server answers every request with this status and error code. */
function serverAnswers(status: number, code: string): void {
  vi.stubGlobal("fetch", () =>
    Promise.resolve(
      new Response(JSON.stringify({ error: { code, message: code } }), {
        status,
        headers: { "content-type": "application/json" },
      }),
    ),
  );
}

const backend = () =>
  serverMinigameBackend({ base: minigameApiBase("puzzle", "play"), csrfToken: null });

const codeOf = async (call: Promise<unknown>): Promise<string> => {
  const error: unknown = await call.catch((caught: unknown) => caught);
  return error instanceof MinigameError ? error.code : "no MinigameError";
};

describe("the server's refusals for the game (MG-19)", () => {
  it("[MG-19] a refusal of the platform is unavailable for the game: feature or world access off, platform closed or not set up, session ended", async () => {
    for (const [status, code] of [
      [404, "feature_disabled"],
      [403, "world_access_disabled"],
      [403, "platform_closed"],
      [409, "setup_incomplete"],
      [401, "unauthorized"],
      [403, "forbidden"],
    ] as const) {
      serverAnswers(status, code);
      expect(await codeOf(backend().init()), code).toBe("unavailable");
    }
  });

  it("[MG-19] the minigame API's own codes reach the game as they are, anything else is internal", async () => {
    serverAnswers(403, "locked");
    expect(await codeOf(backend().start({ variant: "schwer", resume: false }))).toBe("locked");
    serverAnswers(500, "something_else");
    expect(await codeOf(backend().init())).toBe("internal");
    serverAnswers(503, "down");
    expect(await codeOf(backend().init())).toBe("offline");
  });
});

describe("saved progress (MG-23)", () => {
  it("[MG-23] saveProgress replaces the progress on the server, in play and in the admin's test play", async () => {
    const calls: { url: string; method: string; body: unknown }[] = [];
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
      calls.push({ url, method: init.method ?? "GET", body: JSON.parse(init.body as string) });
      return Promise.resolve(
        new Response(JSON.stringify({ saved: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    });
    expect(await backend().saveProgress({ stage: 3 })).toEqual({ saved: true });
    const test = serverMinigameBackend({ base: minigameApiBase("puzzle", "test"), csrfToken: "t" });
    expect(await test.saveProgress([1, 2])).toEqual({ saved: true });
    expect(calls).toEqual([
      { url: "/api/minigames/puzzle/progress", method: "PUT", body: { data: { stage: 3 } } },
      { url: "/api/admin/minigames/puzzle/test/progress", method: "PUT", body: { data: [1, 2] } },
    ]);
  });

  it("[MG-23] a refused save reaches the game with the server's code", async () => {
    serverAnswers(422, "invalid");
    expect(await codeOf(backend().saveProgress("x"))).toBe("invalid");
  });
});

describe("the leaderboard for the game (MG-10)", () => {
  it("[MG-10] getLeaderboard asks the server for the variant and the limit and hands on its leaderboard, or null", async () => {
    const paths: string[] = [];
    const board = { entries: [{ rank: 1, name: "Anna", score: 4000, me: true }], me: null };
    vi.stubGlobal("fetch", (path: string) => {
      paths.push(path);
      return Promise.resolve(
        Response.json({ leaderboard: path.includes("leicht") ? board : null }),
      );
    });
    expect(await backend().getLeaderboard({ variant: "leicht", limit: 5 })).toEqual(board);
    expect(await backend().getLeaderboard({})).toBeNull();
    expect(paths).toEqual([
      "/api/minigames/puzzle/leaderboard?variant=leicht&limit=5",
      "/api/minigames/puzzle/leaderboard",
    ]);
    // The admin's test play reads the event's real leaderboard through its own route (MG-22).
    const test = serverMinigameBackend({
      base: minigameApiBase("puzzle", "test"),
      csrfToken: null,
    });
    await test.getLeaderboard({ variant: "leicht" });
    expect(paths.at(-1)).toBe("/api/admin/minigames/puzzle/test/leaderboard?variant=leicht");
  });
});

describe("the achievements a result unlocks (ACH-07)", () => {
  it("[ACH-07][MG-02] finish hands the game only its answer; the unlocked achievements go to the app", async () => {
    const unlocked = [{ id: "a1", title: "Puzzleprofi", picture: null }];
    vi.stubGlobal("fetch", () =>
      Promise.resolve(Response.json({ best: 4000, newBest: true, completed: true, unlocked })),
    );
    const heard: unknown[] = [];
    const play = serverMinigameBackend({
      base: minigameApiBase("puzzle", "play"),
      csrfToken: null,
      onUnlocked: (achievements) => heard.push(achievements),
    });
    expect(await play.finish({ attemptId: "x", completed: true, score: 4000 })).toEqual({
      best: 4000,
      newBest: true,
      completed: true,
    });
    expect(heard).toEqual([unlocked]);

    // Nothing unlocked: nothing to hear.
    vi.stubGlobal("fetch", () =>
      Promise.resolve(Response.json({ best: 4000, newBest: false, completed: true, unlocked: [] })),
    );
    await play.finish({ attemptId: "y", completed: true, score: 5000 });
    expect(heard).toHaveLength(1);
  });
});
