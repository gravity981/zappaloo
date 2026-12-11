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
