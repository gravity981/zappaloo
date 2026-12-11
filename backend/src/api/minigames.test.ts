import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MINIGAME_LIMITS } from "@zappaloo/shared";
import type {
  MinigameImportResult,
  MinigamesStatus,
  WorldObjects,
  WorldStatus,
} from "@zappaloo/shared";
import {
  buildMinigameArchive,
  buildTestMinigame,
  testMinigameFiles,
  withManifest,
} from "../minigame/build.ts";
import { byteRange, minigameCsp, mediaTypeOf } from "../minigame/headers.ts";
import { buildTestWorld } from "../world/build.ts";
import { createTestApp, signIn } from "../test-support.ts";
import type { TestContext } from "../test-support.ts";

let context: TestContext | undefined;
afterEach(async () => {
  await context?.close();
  context = undefined;
});

type Headers = Record<string, string>;
// The JSON body of a response, typed by the caller.
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the caller names the body type
const bodyOf = <T>(response: { json: () => unknown }): T => response.json() as T;

function upload(ctx: TestContext, headers: Headers, archive: Buffer) {
  return ctx.app.inject({
    method: "POST",
    url: "/api/admin/minigames",
    headers: { ...headers, "content-type": "application/vnd.zappaloo.minigame" },
    payload: archive,
  });
}

const list = async (ctx: TestContext, headers: Headers) =>
  bodyOf<MinigamesStatus>(await ctx.app.inject({ url: "/api/admin/minigames", headers })).games;

const setActive = (ctx: TestContext, headers: Headers, id: string, active: boolean) =>
  ctx.app.inject({
    method: "PUT",
    url: `/api/admin/minigames/${id}/active`,
    headers,
    payload: { active },
  });

/** The folders of the imports of a game, and the games' folders of the event. */
const gameFolders = (ctx: TestContext): string[] => {
  const dir = join(ctx.paths.events, "event1", "minigames");
  return existsSync(dir) ? readdirSync(dir).sort() : [];
};
const importFolders = (ctx: TestContext, id: string): string[] => {
  const dir = join(ctx.paths.events, "event1", "minigames", id);
  return existsSync(dir) ? readdirSync(dir) : [];
};

/** The test game under another id and version, so two imports can be told apart. */
const game = (id: string, version = "1.0.0"): Buffer =>
  buildMinigameArchive(withManifest((manifest) => ({ ...manifest, id, version })));

describe("importing minigames (MG-11, MG-17)", () => {
  it("[MG-17][MG-11] an admin imports a package: a new game is inactive and listed with its metadata and thumbnail", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    expect(await list(ctx, admin)).toEqual([]);

    const imported = await upload(ctx, admin, buildTestMinigame());
    expect(imported.statusCode).toBe(200);
    const result = bodyOf<MinigameImportResult>(imported);
    expect(result).toMatchObject({ id: "test-game", replaced: false });

    const [item] = result.games;
    expect(item).toMatchObject({
      id: "test-game",
      name: "Testspiel",
      version: "1.0.0",
      author: "Zappaloo",
      engine: { name: "plain", version: "1.0.0" },
      scoring: { type: "time", ranking: "ascending" },
      variantLabel: "Schwierigkeit",
      variants: [
        { id: "leicht", name: "Leicht", requires: [] },
        { id: "schwer", name: "Schwer", requires: ["leicht"] },
      ],
      orientation: "any",
      active: false,
      warnings: [],
      usedBy: [],
      stats: {
        players: 0,
        attempts: 0,
        completions: [
          { variant: "leicht", guests: 0 },
          { variant: "schwer", guests: 0 },
        ],
      },
    });
    expect(item?.sizeBytes).toBeGreaterThan(0);
    expect(item?.thumbnail).toBe(
      `/minigames/test-game/${item?.importId ?? ""}/preview/thumbnail.png`,
    );
    // The package lies in its own folder, as a whole, and no staging folder is left.
    expect(gameFolders(ctx)).toEqual(["test-game"]);
    expect(importFolders(ctx, "test-game")).toEqual([item?.importId]);
  });

  it("[MG-17] a package above the upload limit is refused before it is read, and nothing changes", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    const refused = await upload(ctx, admin, Buffer.alloc(MINIGAME_LIMITS.archiveBytes + 1));
    expect(refused.statusCode).toBe(413);
    // The app names the package's limit for this code (usePackageErrorText).
    expect(refused.json()).toMatchObject({ error: { code: "fst_err_ctp_body_too_large" } });
    expect(gameFolders(ctx)).toEqual([]);
  });

  it("[MG-17] a refused package is answered with every finding, and the imported games stay as they were", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestMinigame());
    const broken = testMinigameFiles({ "game/main.js": Buffer.from("x") });
    delete broken["game/index.html"];
    delete broken["preview/thumbnail.png"];
    const refused = await upload(ctx, admin, buildMinigameArchive(broken));
    expect(refused.statusCode).toBe(422);
    const body = bodyOf<{ error: { code: string }; findings: { code: string }[] }>(refused);
    expect(body.error.code).toBe("minigame_refused");
    expect(body.findings.map((finding) => finding.code)).toEqual(
      expect.arrayContaining(["entrypoint_missing", "thumbnail_missing"]),
    );
    expect(await list(ctx, admin)).toHaveLength(1);
    expect(gameFolders(ctx)).toEqual(["test-game"]);
    expect(importFolders(ctx, "test-game")).toHaveLength(1);
    // Garbage is refused as well, not a server error.
    expect((await upload(ctx, admin, Buffer.from("kein Archiv"))).statusCode).toBe(422);
  });

  it("[MG-17][MG-11] a known id replaces the version and keeps its switch; the files of the old version are removed", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    const first = bodyOf<MinigameImportResult>(
      await upload(ctx, admin, game("test-game", "1.0.0")),
    );
    expect((await setActive(ctx, admin, "test-game", true)).statusCode).toBe(200);

    // Also an older version replaces: any version of the same id does.
    const second = bodyOf<MinigameImportResult>(
      await upload(ctx, admin, game("test-game", "0.9.0")),
    );
    expect(second.replaced).toBe(true);
    expect(second.games).toHaveLength(1);
    expect(second.games[0]).toMatchObject({ version: "0.9.0", active: true });
    expect(second.games[0]?.importId).not.toBe(first.games[0]?.importId);
    expect(importFolders(ctx, "test-game")).toEqual([second.games[0]?.importId]);

    // A second game is added next to the first, inactive.
    const third = bodyOf<MinigameImportResult>(await upload(ctx, admin, game("zweites-spiel")));
    expect(third.replaced).toBe(false);
    expect(third.games.map((item) => [item.id, item.active])).toEqual([
      ["test-game", true],
      ["zweites-spiel", false],
    ]);
  });

  it("[MG-17] a game is removed with its package; a second removal is a 404; the same id can be imported again", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestMinigame());
    const removed = await ctx.app.inject({
      method: "DELETE",
      url: "/api/admin/minigames/test-game",
      headers: admin,
    });
    expect(removed.statusCode).toBe(200);
    expect(bodyOf<MinigamesStatus>(removed).games).toEqual([]);
    expect(gameFolders(ctx)).toEqual([]);
    expect(
      (
        await ctx.app.inject({
          method: "DELETE",
          url: "/api/admin/minigames/test-game",
          headers: admin,
        })
      ).statusCode,
    ).toBe(404);
    expect((await upload(ctx, admin, buildTestMinigame())).statusCode).toBe(200);
  });

  it("[MG-17] imports, switches and removals are audited by the game's id, and only admins manage games", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    const player = await signIn(ctx, "gast", ["vip"]);
    await upload(ctx, admin, buildTestMinigame());
    await setActive(ctx, admin, "test-game", true);
    await setActive(ctx, admin, "test-game", true); // unchanged: nothing is audited
    await setActive(ctx, admin, "test-game", false);
    await ctx.app.inject({
      method: "DELETE",
      url: "/api/admin/minigames/test-game",
      headers: admin,
    });
    const entries = ctx.event
      .auditEntries()
      .filter((entry) => entry.action.startsWith("minigame."))
      .reverse();
    expect(entries.map((entry) => [entry.action, entry.details.minigameId])).toEqual([
      ["minigame.import", "test-game"],
      ["minigame.enable", "test-game"],
      ["minigame.disable", "test-game"],
      ["minigame.remove", "test-game"],
    ]);

    expect((await upload(ctx, player, buildTestMinigame())).statusCode).toBe(403);
    expect(
      (await ctx.app.inject({ url: "/api/admin/minigames", headers: player })).statusCode,
    ).toBe(403);
    expect((await setActive(ctx, player, "test-game", true)).statusCode).toBe(403);
    expect(
      (
        await ctx.app.inject({
          method: "DELETE",
          url: "/api/admin/minigames/test-game",
          headers: player,
        })
      ).statusCode,
    ).toBe(403);
    expect((await ctx.app.inject({ url: "/api/admin/minigames" })).statusCode).toBe(401);
  });
});

describe('the "Aktiv" switch (MG-21)', () => {
  it("[MG-21] a game is inactive after its import, can be switched on and off, and an unknown game is a 404", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestMinigame());
    expect((await list(ctx, admin))[0]?.active).toBe(false);
    const on = await setActive(ctx, admin, "test-game", true);
    expect(bodyOf<MinigamesStatus>(on).games[0]?.active).toBe(true);
    expect((await list(ctx, admin))[0]?.active).toBe(true);
    const off = await setActive(ctx, admin, "test-game", false);
    expect(bodyOf<MinigamesStatus>(off).games[0]?.active).toBe(false);
    expect((await setActive(ctx, admin, "gibt-es-nicht", true)).statusCode).toBe(404);
  });
});

describe("the games a guest can start (MG-24, MG-01, ACS-07)", () => {
  it("[MG-24][MG-01][ACS-07] a signed-in guest gets the active games with what the confirmation and the frame need; no one else does", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    ctx.event.setSetting("platformOpen", true, "cli");
    const guest = await signIn(ctx, "gast", ["vip"]);
    const imported = bodyOf<MinigameImportResult>(await upload(ctx, admin, buildTestMinigame()));
    const importId = imported.games[0]?.importId ?? "";

    // Imported, but still inactive: it is not offered.
    const before = await ctx.app.inject({ url: "/api/minigames", headers: guest });
    expect(before.statusCode).toBe(200);
    expect(bodyOf<{ games: unknown[] }>(before).games).toEqual([]);

    await setActive(ctx, admin, "test-game", true);
    const after = bodyOf<{ games: Record<string, unknown>[] }>(
      await ctx.app.inject({ url: "/api/minigames", headers: guest }),
    );
    expect(after.games).toHaveLength(1);
    expect(after.games[0]).toMatchObject({
      id: "test-game",
      entrypoint: expect.stringMatching(
        new RegExp(`^/minigames/test-game/${importId}/.+`),
      ) as unknown,
    });
    // Nothing of the admin's list: no import, warnings or statistics.
    expect(after.games[0]).not.toHaveProperty("importId");
    expect(after.games[0]).not.toHaveProperty("stats");

    expect((await ctx.app.inject({ url: "/api/minigames" })).statusCode).toBe(401);
  });
});

describe("serving a game's files (MG-18)", () => {
  const importedGame = async (ctx: TestContext) => {
    const admin = await signIn(ctx, "boss", ["admin"]);
    const result = bodyOf<MinigameImportResult>(await upload(ctx, admin, buildTestMinigame()));
    const importId = result.games[0]?.importId ?? "";
    return { admin, importId, base: `/minigames/test-game/${importId}` };
  };

  it("[MG-18] the files are served without sign-in, with the headers a frame without an origin needs", async () => {
    context = await createTestApp();
    const ctx = context;
    const { base, importId } = await importedGame(ctx);
    const script = await ctx.app.inject({ url: `${base}/game/main.js` });
    expect(script.statusCode).toBe(200);
    expect(script.headers["content-type"]).toBe("text/javascript; charset=utf-8");
    expect(script.headers["access-control-allow-origin"]).toBe("*");
    expect(script.headers["x-content-type-options"]).toBe("nosniff");
    expect(script.headers["cache-control"]).toContain("immutable");
    expect(script.body).toContain("window.zappaloo.init()");
    // A picture is served as its bytes.
    const picture = await ctx.app.inject({ url: `${base}/preview/thumbnail.png` });
    expect(picture.headers["content-type"]).toBe("image/png");
    expect(picture.rawPayload.subarray(1, 4).toString("latin1")).toBe("PNG");
    expect(importId).not.toBe("");
  });

  it("[MG-18] the HTML carries a Content Security Policy that allows the game's own files, the SDK, blob: and data: only", async () => {
    context = await createTestApp();
    const ctx = context;
    const { base, importId } = await importedGame(ctx);
    const page = await ctx.app.inject({ url: `${base}/game/index.html` });
    expect(page.statusCode).toBe(200);
    const csp = String(page.headers["content-security-policy"]);
    const own = `http://localhost:80/minigames/test-game/${importId}/`;
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain(`script-src ${own} http://localhost:80/minigame-sdk/1/sdk.js`);
    expect(csp).toContain(`img-src ${own} data: blob:`);
    expect(csp).toContain(`connect-src ${own} data: blob:`);
    expect(csp).toContain("frame-src 'none'");
    expect(csp).toContain("sandbox allow-scripts");
    // No source allows the whole origin or any other host: every address is the game's folder or the SDK file.
    expect(csp).not.toContain("*");
    const addresses = csp.match(/https?:\/\/\S+/g) ?? [];
    for (const address of addresses) {
      expect(
        address.replace(/;$/, "") === own || address.replace(/;$/, "").endsWith("/sdk.js"),
      ).toBe(true);
    }
    // A script file needs no policy of its own.
    const script = await ctx.app.inject({ url: `${base}/game/main.js` });
    expect(script.headers["content-security-policy"]).toBeUndefined();
  });

  it("[MG-18] only the current import answers, and only files inside its folder", async () => {
    context = await createTestApp();
    const ctx = context;
    const { admin, base } = await importedGame(ctx);
    for (const path of [
      "/game/gibt-es-nicht.js",
      "/manifest.json/x",
      "/../../../../manifest.json",
      "/%2e%2e/%2e%2e/%2e%2e/manifest.json",
      "/.hidden",
    ]) {
      const response = await ctx.app.inject({ url: `${base}${path}` });
      expect(response.statusCode, path).toBe(404);
    }
    expect(
      (await ctx.app.inject({ url: "/minigames/test-game/unbekannt/game/index.html" })).statusCode,
    ).toBe(404);
    expect((await ctx.app.inject({ url: "/minigames/anderes/x/game/index.html" })).statusCode).toBe(
      404,
    );
    // The manifest of the package is a file of the package.
    expect((await ctx.app.inject({ url: `${base}/manifest.json` })).statusCode).toBe(200);

    // After a new version the old import's address no longer answers.
    await upload(ctx, admin, game("test-game", "1.1.0"));
    expect((await ctx.app.inject({ url: `${base}/game/index.html` })).statusCode).toBe(404);
    // An inactive game's files are served too: "Testen" plays it (MG-22).
    expect((await list(ctx, admin))[0]?.active).toBe(false);
    const current = (await list(ctx, admin))[0]?.importId ?? "";
    expect(
      (await ctx.app.inject({ url: `/minigames/test-game/${current}/game/index.html` })).statusCode,
    ).toBe(200);
  });

  it("[MG-18] a removed game's files are gone", async () => {
    context = await createTestApp();
    const ctx = context;
    const { admin, base } = await importedGame(ctx);
    await ctx.app.inject({
      method: "DELETE",
      url: "/api/admin/minigames/test-game",
      headers: admin,
    });
    expect((await ctx.app.inject({ url: `${base}/game/index.html` })).statusCode).toBe(404);
  });

  it("[MG-18] a sound can be read in ranges, as iOS asks for it", async () => {
    context = await createTestApp();
    const ctx = context;
    const { base } = await importedGame(ctx);
    const whole = await ctx.app.inject({ url: `${base}/game/main.js` });
    const size = whole.rawPayload.length;
    const part = await ctx.app.inject({
      url: `${base}/game/main.js`,
      headers: { range: "bytes=0-9" },
    });
    expect(part.statusCode).toBe(206);
    expect(part.headers["content-range"]).toBe(`bytes 0-9/${String(size)}`);
    expect(part.rawPayload.equals(whole.rawPayload.subarray(0, 10))).toBe(true);
    const bad = await ctx.app.inject({
      url: `${base}/game/main.js`,
      headers: { range: `bytes=${String(size + 5)}-` },
    });
    expect(bad.statusCode).toBe(416);
  });

  it("[MG-18] the headers: media types, ranges and the policy by file", () => {
    expect(mediaTypeOf("a/b.mp3")).toBe("audio/mpeg");
    expect(mediaTypeOf("a/b.woff2")).toBe("font/woff2");
    expect(mediaTypeOf("a/b.unbekannt")).toBe("application/octet-stream");
    expect(mediaTypeOf("a/ohne-endung")).toBe("application/octet-stream");
    expect(byteRange("bytes=0-9", 100)).toEqual({ start: 0, end: 9 });
    expect(byteRange("bytes=90-", 100)).toEqual({ start: 90, end: 99 });
    expect(byteRange("bytes=-10", 100)).toEqual({ start: 90, end: 99 });
    expect(byteRange("bytes=0-999", 100)).toEqual({ start: 0, end: 99 });
    expect(byteRange("bytes=100-", 100)).toBeUndefined();
    expect(byteRange("bytes=5-2", 100)).toBeUndefined();
    expect(byteRange("bytes=0-1,5-6", 100)).toBeUndefined();
    expect(byteRange("lines=0-1", 100)).toBeUndefined();
    expect(minigameCsp("https://zappaloo.example", "puzzle", "abc")).toContain(
      "script-src https://zappaloo.example/minigames/puzzle/abc/ https://zappaloo.example/minigame-sdk/1/sdk.js",
    );
  });
});

describe("minigames in the game world (MAP-08, MAP-15, MG-11)", () => {
  const worldStatus = async (ctx: TestContext, headers: Headers, archive: Buffer) =>
    bodyOf<WorldStatus>(
      await ctx.app.inject({
        method: "POST",
        url: "/api/admin/world",
        headers: { ...headers, "content-type": "application/vnd.zappaloo.world" },
        payload: archive,
      }),
    );
  const objects = async (ctx: TestContext, headers: Headers) =>
    bodyOf<WorldObjects>(await ctx.app.inject({ url: "/api/admin/world/objects", headers }));
  const assign = (ctx: TestContext, headers: Headers, object: string, action: unknown) =>
    ctx.app.inject({
      method: "PUT",
      url: `/api/admin/world/objects/kirche/${object}`,
      headers,
      payload: { action },
    });

  it("[MAP-08] a preset minigame is reported while the game is not imported, and no longer once it is", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    const before = await worldStatus(ctx, admin, buildTestWorld());
    const codes = (status: WorldStatus) =>
      (status.active?.warnings ?? []).map((warning) => `${warning.code}:${warning.object ?? ""}`);
    expect(codes(before)).toContain("preset_minigame:spiel");

    // The test world's object "spiel" names "quiz-01".
    await upload(ctx, admin, game("quiz-01"));
    const after = await worldStatus(ctx, admin, buildTestWorld());
    expect(codes(after)).not.toContain("preset_minigame:spiel");
    // The other warnings stay.
    expect(codes(after)).toContain("preset_missing:schild");
  });

  it("[MAP-08][MG-17] the list names the objects of the world that use a game; an object whose game is missing is marked", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await worldStatus(ctx, admin, buildTestWorld());
    const spiel = async () =>
      (await objects(ctx, admin)).maps
        .flatMap((map) => map.clickables)
        .find((clickable) => clickable.name === "spiel");
    expect(await spiel()).toMatchObject({ missing: true });

    await upload(ctx, admin, game("quiz-01"));
    expect(await spiel()).toMatchObject({ missing: false });
    expect((await list(ctx, admin))[0]?.usedBy).toEqual([
      { map: "garten", object: "spiel", kind: "object" },
    ]);

    // Removing the game leaves the object, marked again; the preset does not vanish.
    await ctx.app.inject({ method: "DELETE", url: "/api/admin/minigames/quiz-01", headers: admin });
    expect(await spiel()).toMatchObject({ missing: true, preset: { kind: "minigame" } });
  });

  it("[MAP-15][MG-11] the admin assigns an imported game, also an inactive one; an unknown game is refused; returning to the preset works", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await worldStatus(ctx, admin, buildTestWorld());
    await upload(ctx, admin, buildTestMinigame());
    expect((await objects(ctx, admin)).minigames).toEqual([{ id: "test-game", name: "Testspiel" }]);

    expect(
      (await assign(ctx, admin, "altar", { kind: "minigame", minigameId: "fehlt" })).statusCode,
    ).toBe(422);
    const assigned = await assign(ctx, admin, "altar", {
      kind: "minigame",
      minigameId: "test-game",
    });
    expect(assigned.statusCode).toBe(200);
    const altar = bodyOf<WorldObjects>(assigned)
      .maps.flatMap((map) => map.clickables)
      .find((clickable) => clickable.name === "altar");
    expect(altar).toMatchObject({
      override: { kind: "minigame", minigameId: "test-game" },
      missing: false,
    });
    expect((await list(ctx, admin))[0]?.usedBy).toEqual([
      { map: "kirche", object: "altar", kind: "object", label: "Programm" },
    ]);

    // Back to the preset (the built-in programme page): the game is no longer used.
    expect((await assign(ctx, admin, "altar", null)).statusCode).toBe(200);
    expect((await list(ctx, admin))[0]?.usedBy).toEqual([]);
  });

  it("[MG-17] the card Zuletzt names the game of an entry, also after the game was removed", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestMinigame());
    const recent = async (action: string) =>
      bodyOf<{ entries: { action: string; name: string | null }[] }>(
        await ctx.app.inject({ url: "/api/admin/activity", headers: admin }),
      ).entries.find((entry) => entry.action === action);
    expect(await recent("minigame.import")).toMatchObject({ name: "Testspiel" });
    await ctx.app.inject({
      method: "DELETE",
      url: "/api/admin/minigames/test-game",
      headers: admin,
    });
    expect(await recent("minigame.remove")).toMatchObject({ name: "Testspiel" });
    expect(await recent("minigame.import")).toMatchObject({ name: "Testspiel" });
  });
});
