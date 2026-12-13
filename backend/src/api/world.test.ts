import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import type {
  AchievementsAdmin,
  AchievementsResponse,
  CollectResponse,
  TalkResponse,
  PublicWorld,
  WorldCollectiblesAdmin,
  WorldObjects,
  WorldStatus,
} from "@zappaloo/shared";
import { WORLD_ATLAS_DIR, WORLD_ATLAS_INDEX, worldAtlasIndexSchema } from "@zappaloo/shared";
import { questProgress, worldNpcTalks } from "../database/schema.ts";
import { buildArchive } from "../packages/build.ts";
import { buildTestWorld, testWorldFiles } from "../world/build.ts";
import { ATLAS_RETRY_MS, WorldService } from "../world/service.ts";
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
    url: "/api/admin/world",
    headers: { ...headers, "content-type": "application/vnd.zappaloo.world" },
    payload: archive,
  });
}

/** The folders of the imported worlds of the event. */
function worldFolders(ctx: TestContext): string[] {
  const dir = join(ctx.paths.events, "event1", "world");
  return existsSync(dir) ? readdirSync(dir).filter((name) => !name.startsWith("staging-")) : [];
}

/** A test world with a different name, so two imports can be told apart. */
function namedWorld(name: string): Buffer {
  const files = testWorldFiles();
  files["manifest.json"] = Buffer.from(
    JSON.stringify({
      kind: "zappaloo-world",
      formatVersion: 4,
      name,
      startMap: "kirche",
      tileWidth: 64,
      tileHeight: 32,
    }),
  );
  return buildArchive(files);
}

describe("the world of the event (MAP-04, MAP-05, MAP-06, MAP-08, MAP-09, MAP-10)", () => {
  it("[MAP-01][MAP-04][MAP-05] an admin imports a world package of Tiled maps; the admin area and the players' world show it", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const imported = await upload(ctx, admin, buildTestWorld());
    expect(imported.statusCode).toBe(200);
    const status = bodyOf<WorldStatus>(imported);
    expect(status.active?.name).toBe("Testwelt");
    expect(status.active?.startMap).toBe("kirche");
    expect(status.active?.maps.map((map) => map.id).sort()).toEqual(["garten", "kirche", "saal"]);
    expect(status.active?.hasDoor).toBe(true);
    expect(status.previous).toBeNull();

    const player = await signIn(ctx, "gast", ["vip"]);
    const world = await ctx.app.inject({ url: "/api/world", headers: player });
    expect(world.statusCode).toBe(200);
    const body = bodyOf<PublicWorld>(world);
    expect(body.version).toBe(status.active?.importId);
    expect(body.figures.map((figure) => figure.id)).toEqual([
      "wedding-guest",
      "male-guest",
      "kid",
      "crew",
      "pastor",
      "herold",
      "hund",
    ]);
    // The NPC figure comes with its tier and its wave, for the game (GAME-36).
    expect(body.figures.find((figure) => figure.id === "herold")).toMatchObject({
      tier: "npc",
      wave: "waving",
    });
    expect(body.tileWidth).toBe(64);
    expect(body.tileHeight).toBe(32);
    expect(body.maps).toHaveLength(3);
  });

  it("[MAP-05] the admin status lists each map with its clickable objects and portals", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    const status = bodyOf<WorldStatus>(await upload(ctx, admin, buildTestWorld()));
    expect(status.active?.maps).toEqual([
      { id: "garten", name: "Garten", clickable: 2, portals: 2 },
      { id: "kirche", name: "Kirche", clickable: 4, portals: 1 },
      { id: "saal", name: "Saal", clickable: 1, portals: 1 },
    ]);
  });

  it("[MAP-05] without an imported world the players' world is null", async () => {
    context = await createTestApp();
    context.event.setSetting("platformOpen", true, "cli");
    const player = await signIn(context, "gast", ["vip"]);
    const world = await context.app.inject({ url: "/api/world", headers: player });
    expect(world.statusCode).toBe(200);
    expect(world.json()).toBeNull();
  });

  it("[MAP-06] a refused package is answered with its findings; the active world and its folder stay", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, namedWorld("Sommerfest"));
    const broken = testWorldFiles();
    broken["maps/garten.json"] = Buffer.from("{");
    const refused = await upload(ctx, admin, buildArchive(broken));
    expect(refused.statusCode).toBe(422);
    const body: { error: { code: string }; findings: { code: string }[] } = refused.json();
    expect(body.error.code).toBe("world_refused");
    expect(body.findings.map((finding) => finding.code)).toContain("json_invalid");
    const status = bodyOf<WorldStatus>(
      await ctx.app.inject({ url: "/api/admin/world", headers: admin }),
    );
    expect(status.active?.name).toBe("Sommerfest");
    expect(worldFolders(ctx)).toHaveLength(1);
  });

  it("[MAP-08] an accepted world lists its preset warnings: missing pages, dialogues and minigames", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    const imported = await upload(ctx, admin, buildTestWorld());
    expect(imported.statusCode).toBe(200);
    const warnings = bodyOf<WorldStatus>(imported).active?.warnings ?? [];
    const codes = warnings.map((warning) => `${warning.code}:${warning.object ?? ""}`);
    // "spiel" starts a minigame that is not imported (the import without a warning is tested with the minigames).
    expect(codes).toContain("preset_minigame:spiel");
    // "schild" and "sprecher" show the content page "anreise", which the installation does not have.
    expect(codes).toContain("preset_missing:schild");
    expect(codes).toContain("preset_missing:sprecher");
    // "pastor" opens the dialogue "pfarrer-keller", which the installation does not have (the admin makes dialogues in 6d).
    expect(codes).toContain("preset_missing:pastor");
    // "altar" opens the built-in programme: no warning.
    expect(codes).not.toContain("preset_missing:altar");
    expect(warnings.every((warning) => warning.severity === "warning")).toBe(true);
  });

  it("[MAP-08] a page that the installation has creates no warning", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    const page = await ctx.app.inject({
      method: "POST",
      url: "/api/content/pages",
      headers: admin,
      payload: { slug: "anreise", title: "Anreise", markdown: "Hallo", inMore: true },
    });
    expect(page.statusCode).toBe(200);
    const imported = await upload(ctx, admin, buildTestWorld());
    const codes = bodyOf<WorldStatus>(imported).active?.warnings.map((warning) => warning.object);
    expect(codes).not.toContain("schild");
    expect(codes).not.toContain("sprecher");
  });

  it("[MAP-09] a second import keeps the first as the previous world; a rollback makes it active again", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    const first = bodyOf<WorldStatus>(await upload(ctx, admin, namedWorld("Erste"))).active;
    const second = bodyOf<WorldStatus>(await upload(ctx, admin, namedWorld("Zweite")));
    expect(second.active?.name).toBe("Zweite");
    expect(second.previous?.name).toBe("Erste");

    const rolled = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world/rollback",
      headers: admin,
    });
    expect(rolled.statusCode).toBe(200);
    const status = bodyOf<WorldStatus>(rolled);
    expect(status.active?.name).toBe("Erste");
    expect(status.active?.importId).toBe(first?.importId);
    expect(status.previous?.name).toBe("Zweite");
    expect(worldFolders(ctx)).toHaveLength(2);
  });

  it("[MAP-09] the world before the previous one is removed by the next import", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, namedWorld("Erste"));
    await upload(ctx, admin, namedWorld("Zweite"));
    const third = bodyOf<WorldStatus>(await upload(ctx, admin, namedWorld("Dritte")));
    expect(third.previous?.name).toBe("Zweite");
    expect(worldFolders(ctx)).toHaveLength(2);
  });

  it("[MAP-09] a rollback without a previous world is refused with 409", async () => {
    context = await createTestApp();
    const admin = await signIn(context, "boss", ["admin"]);
    const response = await context.app.inject({
      method: "POST",
      url: "/api/admin/world/rollback",
      headers: admin,
    });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: { code: "no_previous_world" } });
  });

  it("[MAP-10] the maps, tileset images and avatar sprites are served under the import id, cached for a year", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const status = bodyOf<WorldStatus>(await upload(ctx, admin, buildTestWorld()));
    const id = status.active?.importId ?? "";
    const player = await signIn(ctx, "gast", ["vip"]);

    const map = await ctx.app.inject({ url: `/api/world/${id}/maps/kirche.json`, headers: player });
    expect(map.statusCode).toBe(200);
    expect(map.headers["content-type"]).toContain("application/json");
    expect(map.headers["cache-control"]).toContain("immutable");
    expect(map.json()).toMatchObject({ orientation: "isometric" });

    const tileset = await ctx.app.inject({
      url: `/api/world/${id}/tilesets/boden.png`,
      headers: player,
    });
    expect(tileset.statusCode).toBe(200);
    expect(tileset.headers["content-type"]).toBe("image/png");

    // A figure: its metadata and its frames, in the folder of the figure (AVA-01, AVA-02).
    const figures = await ctx.app.inject({
      url: `/api/world/${id}/avatar/figures.json`,
      headers: player,
    });
    expect(figures.statusCode).toBe(200);
    const metadata = await ctx.app.inject({
      url: `/api/world/${id}/avatar/wedding-guest/metadata.json`,
      headers: player,
    });
    expect(metadata.statusCode).toBe(200);
    const frame = await ctx.app.inject({
      url: `/api/world/${id}/avatar/wedding-guest/Idle/rotations/south.png`,
      headers: player,
    });
    expect(frame.statusCode).toBe(200);
    expect(frame.headers["content-type"]).toBe("image/png");
  });

  it("[GAME-32][GAME-48] a flyer's sound.mp3 of the active world is served as audio/mpeg", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const status = bodyOf<WorldStatus>(await upload(ctx, admin, buildTestWorld()));
    const id = status.active?.importId ?? "";
    const player = await signIn(ctx, "gast", ["vip"]);
    const sound = await ctx.app.inject({
      url: `/api/world/${id}/ambient/flyers/airplane/sound.mp3`,
      headers: player,
    });
    expect(sound.statusCode).toBe(200);
    expect(sound.headers["content-type"]).toBe("audio/mpeg");
  });

  it("[MAP-29][MAP-38] the loading animation of the world is served as PNG frames and named in the public world", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const status = bodyOf<WorldStatus>(await upload(ctx, admin, buildTestWorld()));
    const id = status.active?.importId ?? "";
    const player = await signIn(ctx, "gast", ["vip"]);

    const world = await ctx.app.inject({ url: "/api/world", headers: player });
    expect(world.json<PublicWorld>().loading).toEqual({
      frames: [
        { file: "loading/frames/frame-1.png", duration: 300 },
        { file: "loading/frames/frame-2.png", duration: 300 },
      ],
      still: true,
      sound: true,
    });
    const sound = await ctx.app.inject({
      url: `/api/world/${id}/loading/sound.mp3`,
      headers: player,
    });
    expect(sound.statusCode).toBe(200);
    const frame = await ctx.app.inject({
      url: `/api/world/${id}/loading/frames/frame-1.png`,
      headers: player,
    });
    expect(frame.statusCode).toBe(200);
    expect(frame.headers["content-type"]).toBe("image/png");
    const animation = await ctx.app.inject({
      url: `/api/world/${id}/loading/animation.json`,
      headers: player,
    });
    expect(animation.statusCode).toBe(200);
    const still = await ctx.app.inject({
      url: `/api/world/${id}/loading/still.png`,
      headers: player,
    });
    expect(still.headers["content-type"]).toBe("image/png");
    // Nothing else of the folder is served.
    const other = await ctx.app.inject({
      url: `/api/world/${id}/loading/frames/deep/other.png`,
      headers: player,
    });
    expect(other.statusCode).toBe(404);
  });

  it("[MAP-27] the MP3s of audio/ are served as audio/mpeg, and nothing below it", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const status = bodyOf<WorldStatus>(await upload(ctx, admin, buildTestWorld()));
    const id = status.active?.importId ?? "";
    const player = await signIn(ctx, "gast", ["vip"]);

    const music = await ctx.app.inject({
      url: `/api/world/${id}/audio/musik.mp3`,
      headers: player,
    });
    expect(music.statusCode).toBe(200);
    expect(music.headers["content-type"]).toBe("audio/mpeg");
    expect(music.headers["cache-control"]).toContain("immutable");
    const nested = await ctx.app.inject({
      url: `/api/world/${id}/audio/deep/musik.mp3`,
      headers: player,
    });
    expect(nested.statusCode).toBe(404);
  });

  it("[MAP-29] a world without the loading files says so in the public world", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const files = Object.fromEntries(
      Object.entries(testWorldFiles()).filter(([path]) => !path.startsWith("loading/")),
    );
    await upload(ctx, admin, buildArchive(files));
    const player = await signIn(ctx, "gast", ["vip"]);
    const world = await ctx.app.inject({ url: "/api/world", headers: player });
    expect(world.json<PublicWorld>().loading).toEqual({
      frames: [],
      still: false,
      sound: false,
    });
  });

  it("[MAP-10] nothing else of a world is served: the door folder, the manifest, other import ids", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const status = bodyOf<WorldStatus>(await upload(ctx, admin, buildTestWorld()));
    const id = status.active?.importId ?? "";
    const player = await signIn(ctx, "gast", ["vip"]);
    for (const url of [
      `/api/world/${id}/door/door.png`,
      `/api/world/${id}/manifest.json`,
      `/api/world/${id}/tilesets/../manifest.json`,
      `/api/world/00000000-0000-0000-0000-000000000000/maps/kirche.json`,
    ]) {
      const response = await ctx.app.inject({ url, headers: player });
      expect(response.statusCode, url).toBe(404);
    }
  });

  it("[ACS-07][MAP-10] the world file route does not leave the world's folder: encoded `..` segments answer 404", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const status = bodyOf<WorldStatus>(await upload(ctx, admin, buildTestWorld()));
    const id = status.active?.importId ?? "";
    const player = await signIn(ctx, "gast", ["vip"]);
    // The manifest exists in the world's folder, so the requests below would read it without the guard.
    expect(
      existsSync(join(ctx.paths.events, ctx.event.eventId, "world", id, "manifest.json")),
    ).toBe(true);
    for (const url of [
      `/api/world/${id}/avatar/..%2F..%2F${id}%2Fmanifest.json`,
      `/api/world/${id}/avatar/%2e%2e%2f%2e%2e%2f${id}%2Fmanifest.json`,
      `/api/world/${id}/avatar/..%2F..%2Fmanifest.json`,
      `/api/world/${id}/avatar/wedding-guest/..%2F..%2F..%2F${id}%2Fmanifest.json`,
    ]) {
      const response = await ctx.app.inject({ url, headers: player });
      expect(response.statusCode, url).toBe(404);
    }
    // A real figure frame is still served.
    const frame = await ctx.app.inject({
      url: `/api/world/${id}/avatar/wedding-guest/Idle/rotations/south.png`,
      headers: player,
    });
    expect(frame.statusCode).toBe(200);
  });

  it("[MAP-30][MAP-10] the atlases built at import are served under the import id, cached for a year", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const status = bodyOf<WorldStatus>(await upload(ctx, admin, buildTestWorld()));
    const id = status.active?.importId ?? "";
    const player = await signIn(ctx, "gast", ["vip"]);

    const response = await ctx.app.inject({
      url: `/api/world/${id}/${WORLD_ATLAS_INDEX}`,
      headers: player,
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("application/json");
    expect(response.headers["cache-control"]).toContain("immutable");
    const index = worldAtlasIndexSchema.parse(response.json());
    expect(index.pictures["avatar/wedding-guest/Idle/rotations/south.png"]?.atlas).toBe(
      `${WORLD_ATLAS_DIR}figures-1.png`,
    );
    for (const atlas of index.atlases) {
      const page = await ctx.app.inject({ url: `/api/world/${id}/${atlas.file}`, headers: player });
      expect(page.statusCode, atlas.file).toBe(200);
      expect(page.headers["content-type"]).toBe("image/png");
      expect(page.headers["cache-control"]).toContain("immutable");
    }
    // Only the index and the pages are served from atlas/.
    const other = await ctx.app.inject({
      url: `/api/world/${id}/${WORLD_ATLAS_DIR}other.json`,
      headers: player,
    });
    expect(other.statusCode).toBe(404);
  });

  it("[MAP-30] imports without atlases get them when the server starts; a second start changes nothing", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, namedWorld("Erste"));
    await upload(ctx, admin, namedWorld("Zweite"));
    const service = new WorldService(ctx.database, ctx.event, ctx.paths.events);
    const ids = worldFolders(ctx);
    expect(ids).toHaveLength(2);
    // As an import made before the atlases existed: the active and the previous world have none.
    for (const folder of ids) rmSync(join(service.directory, folder, "atlas"), { recursive: true });

    const first = await service.ensureAtlases();
    expect(first.failed).toEqual([]);
    expect([...first.built].sort()).toEqual([...ids].sort());
    const index = (folder: string) => join(service.directory, folder, WORLD_ATLAS_INDEX);
    const times = ids.map((folder) => statSync(index(folder)).mtimeMs);

    expect(await service.ensureAtlases()).toEqual({ built: [], failed: [] });
    expect(ids.map((folder) => statSync(index(folder)).mtimeMs)).toEqual(times);
  });

  it("[MAP-30] a world without atlases warns the admin and gets them on the request for their index", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const id =
      bodyOf<WorldStatus>(await upload(ctx, admin, buildTestWorld())).active?.importId ?? "";
    // As a build at the server's start that failed: the active world has no atlases.
    rmSync(join(ctx.paths.events, "event1", "world", id, "atlas"), { recursive: true });
    const warned = bodyOf<WorldStatus>(
      await ctx.app.inject({ url: "/api/admin/world", headers: admin }),
    );
    expect(warned.active?.warnings).toContainEqual(
      expect.objectContaining({
        code: "atlas_missing",
        severity: "warning",
        file: WORLD_ATLAS_INDEX,
      }),
    );

    const player = await signIn(ctx, "gast", ["vip"]);
    const index = await ctx.app.inject({
      url: `/api/world/${id}/${WORLD_ATLAS_INDEX}`,
      headers: player,
    });
    expect(index.statusCode).toBe(200);
    worldAtlasIndexSchema.parse(index.json());
    const healed = bodyOf<WorldStatus>(
      await ctx.app.inject({ url: "/api/admin/world", headers: admin }),
    );
    expect(healed.active?.warnings.map((warning) => warning.code)).not.toContain("atlas_missing");
  });

  it("[MAP-30] after a failed build on request, the next try waits a minute", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    const id =
      bodyOf<WorldStatus>(await upload(ctx, admin, buildTestWorld())).active?.importId ?? "";
    let now = Date.parse("2026-12-01T12:00:00Z");
    const service = new WorldService(
      ctx.database,
      ctx.event,
      ctx.paths.events,
      () => new Date(now),
    );
    const folder = join(service.directory, id);
    rmSync(join(folder, "atlas"), { recursive: true });
    // A figure frame that cannot be decoded makes the build fail.
    const frame = join(folder, "avatar/wedding-guest/Idle/rotations/south.png");
    const good = readFileSync(frame);
    writeFileSync(frame, Buffer.concat([good.subarray(0, 33), Buffer.from("broken")]));
    expect(await service.repairAtlases(id)).toBe(false);

    writeFileSync(frame, good);
    now += 30_000;
    expect(await service.repairAtlases(id)).toBe(false);
    now += ATLAS_RETRY_MS;
    expect(await service.repairAtlases(id)).toBe(true);
    expect(existsSync(join(folder, WORLD_ATLAS_INDEX))).toBe(true);
    // An unknown import is never built.
    expect(await service.repairAtlases("unknown")).toBe(false);
  });

  it("[MAP-30][MAP-06] a picture whose header passes but whose pixels cannot be decoded refuses the package, naming the file", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    const files = testWorldFiles();
    const path = "avatar/wedding-guest/Idle/rotations/south.png";
    const good = files[path];
    if (good === undefined) throw new Error("the test world has no such frame");
    files[path] = Buffer.concat([good.subarray(0, 33), Buffer.from("broken")]);
    const refused = await upload(ctx, admin, buildArchive(files));
    expect(refused.statusCode).toBe(422);
    expect(refused.json()).toMatchObject({
      error: { code: "world_refused" },
      findings: [{ file: path, code: "image_not_png", severity: "error" }],
    });
    expect(worldFolders(ctx)).toEqual([]);
  });

  it("[ACS-07][MAP-10] WorldService.file() returns nothing outside the active world's folder", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const status = bodyOf<WorldStatus>(await upload(ctx, admin, buildTestWorld()));
    const id = status.active?.importId ?? "";
    const service = new WorldService(ctx.database, ctx.event, ctx.paths.events);
    expect(service.file(id, `avatar/../../${id}/manifest.json`)).toBeUndefined();
    expect(service.file(id, "avatar/../../manifest.json")).toBeUndefined();
    expect(service.file(id, "avatar/wedding-guest/metadata.json")).toBeDefined();
  });

  it("[ACS-07] a world is served to signed-in guests of an open platform only", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    const player = await signIn(ctx, "gast", ["vip"]);

    // Closed: a guest is refused, staff and admins still reach the world.
    expect((await ctx.app.inject({ url: "/api/world", headers: player })).json()).toMatchObject({
      error: { code: "platform_closed" },
    });
    expect((await ctx.app.inject({ url: "/api/world", headers: admin })).statusCode).toBe(200);

    ctx.event.setSetting("platformOpen", true, "cli");
    expect((await ctx.app.inject({ url: "/api/world", headers: player })).statusCode).toBe(200);
  });

  it("[ACS-07] a signed-out visitor gets no world at all", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    expect((await ctx.app.inject({ url: "/api/world" })).statusCode).toBe(401);
  });

  it("[MAP-05] only admins import and roll back a world", async () => {
    context = await createTestApp();
    const ctx = context;
    const staff = await signIn(ctx, "redakteur", ["staff"]);
    const imported = await upload(ctx, staff, buildTestWorld());
    expect(imported.statusCode).toBe(403);
    const rolled = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world/rollback",
      headers: staff,
    });
    expect(rolled.statusCode).toBe(403);
  });

  it("[MAP-04] imports and rollbacks are audited", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, namedWorld("Erste"));
    await upload(ctx, admin, namedWorld("Zweite"));
    await ctx.app.inject({ method: "POST", url: "/api/admin/world/rollback", headers: admin });
    const actions = ctx.event.auditEntries().map((entry) => entry.action);
    expect(actions).toContain("world.import");
    expect(actions).toContain("world.rollback");
  });

  it("[ACS-12] the waiting page takes its door scene from the active world; a world without one gives the default", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    const player = await signIn(ctx, "gast", ["vip"]);

    await upload(ctx, admin, buildTestWorld());
    const door = await ctx.app.inject({ url: "/api/waiting/door", headers: player });
    expect(door.json()).toMatchObject({ kind: "sheet", glimpse: true, sheet: { frames: 4 } });
    const sheet = await ctx.app.inject({ url: "/api/waiting/door/sheet", headers: player });
    expect(sheet.statusCode).toBe(200);
    expect(sheet.headers["content-type"]).toBe("image/png");

    const files = Object.fromEntries(
      Object.entries(testWorldFiles()).filter(([path]) => !path.startsWith("door/")),
    );
    await upload(ctx, admin, buildArchive(files));
    const withoutDoor = await ctx.app.inject({ url: "/api/waiting/door", headers: player });
    expect(withoutDoor.json()).toMatchObject({ kind: "default" });
  });
});

describe("the actions of clickable objects (MAP-15, GAME-06)", () => {
  const put = (ctx: TestContext, headers: Headers, map: string, object: string, action: unknown) =>
    ctx.app.inject({
      method: "PUT",
      url: `/api/admin/world/objects/${map}/${object}`,
      headers,
      payload: { action },
    });
  const objects = async (ctx: TestContext, headers: Headers) =>
    bodyOf<WorldObjects>(await ctx.app.inject({ url: "/api/admin/world/objects", headers }));
  const world = async (ctx: TestContext, headers: Headers) =>
    bodyOf<PublicWorld>(await ctx.app.inject({ url: "/api/world", headers }));

  it("[MAP-15] the admin sees each map's clickable objects with their presets, and its portals read-only", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    const list = await objects(ctx, admin);
    const church = list.maps.find((map) => map.id === "kirche");
    const altar = church?.clickables.find((item) => item.name === "altar");
    expect(altar?.preset).toEqual({ kind: "page", page: "programme" });
    expect(altar?.missing).toBe(false);
    // The dialogue of "pastor" does not exist yet; the preset is marked as missing.
    const pastor = church?.clickables.find((item) => item.name === "pastor");
    expect(pastor).toMatchObject({
      preset: { kind: "dialog", dialogId: "pfarrer-keller" },
      missing: true,
    });
    expect(church?.portals.map((portal) => portal.name)).toContain("zum-garten");
    expect(list.pages).toEqual(expect.arrayContaining(["programme", "rsvp", "profile"]));
  });

  it("[MAP-15][GAME-06] an assignment replaces the preset at once, without a new import; null returns to the preset", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    ctx.event.setSetting("platformOpen", true, "cli");
    const player = await signIn(ctx, "gast", ["vip"]);
    await upload(ctx, admin, buildTestWorld());
    expect((await world(ctx, player)).actions).toEqual([]);

    const assigned = await put(ctx, admin, "kirche", "altar", { kind: "page", page: "profile" });
    expect(assigned.statusCode).toBe(200);
    expect((await world(ctx, player)).actions).toEqual([
      { map: "kirche", object: "altar", action: { kind: "page", page: "profile" } },
    ]);
    const altar = (await objects(ctx, admin)).maps
      .find((map) => map.id === "kirche")
      ?.clickables.find((item) => item.name === "altar");
    expect(altar).toMatchObject({
      preset: { kind: "page", page: "programme" },
      override: { kind: "page", page: "profile" },
    });

    await put(ctx, admin, "kirche", "altar", { kind: "none" });
    expect((await world(ctx, player)).actions[0]?.action).toEqual({ kind: "none" });
    await put(ctx, admin, "kirche", "altar", null);
    expect((await world(ctx, player)).actions).toEqual([]);
    // Ids only in the audit log.
    const entry = ctx.event.auditEntries().find((item) => item.action === "world.action");
    expect(entry?.details).toEqual({ map: "kirche", object: "altar" });
  });

  it("[MAP-15][CNT-03] any content page can be linked to a clickable object: a content preset is the page p/<slug>, and the admin picks it from the pages", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    const sign = async () =>
      (await objects(ctx, admin)).maps
        .find((map) => map.id === "kirche")
        ?.clickables.find((item) => item.name === "schild");
    // "schild" has the preset action content with contentId anreise: the page p/anreise, which does not exist yet.
    expect(await sign()).toMatchObject({
      preset: { kind: "page", page: "p/anreise" },
      missing: true,
    });
    const page = await ctx.app.inject({
      method: "POST",
      url: "/api/content/pages",
      headers: admin,
      payload: { slug: "anreise", title: "Anreise", markdown: "Hallo", inMore: true },
    });
    expect(page.statusCode).toBe(200);
    expect(await sign()).toMatchObject({ missing: false });
    expect((await objects(ctx, admin)).pages).toContain("p/anreise");
    // The admin links another content page to another object, as with every page.
    expect(
      (await put(ctx, admin, "kirche", "altar", { kind: "page", page: "p/anreise" })).statusCode,
    ).toBe(200);
  });

  it("[MAP-15] an assignment names an existing object and an existing target; a minigame must be imported; only admins assign", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    const player = await signIn(ctx, "gast", ["vip"]);
    await upload(ctx, admin, buildTestWorld());
    expect((await put(ctx, admin, "kirche", "gibt-es-nicht", { kind: "none" })).statusCode).toBe(
      404,
    );
    expect(
      (await put(ctx, admin, "kirche", "altar", { kind: "page", page: "p/fehlt" })).statusCode,
    ).toBe(422);
    // A content page is a page: there is no separate action for it.
    expect(
      (await put(ctx, admin, "kirche", "altar", { kind: "content", contentId: "anreise" }))
        .statusCode,
    ).toBe(400);
    expect(
      (await put(ctx, admin, "kirche", "altar", { kind: "minigame", minigameId: "quiz" }))
        .statusCode,
    ).toBe(422);
    expect((await put(ctx, player, "kirche", "altar", { kind: "none" })).statusCode).toBe(403);
    expect(
      (await ctx.app.inject({ url: "/api/admin/world/objects", headers: player })).statusCode,
    ).toBe(403);
  });

  /** The example world as a package without its easter egg `osterei` (the object of a later import is gone). */
  const worldWithoutOsterei = (): Buffer => {
    const files = testWorldFiles();
    interface Layer {
      objects?: { name: string }[];
      layers?: Layer[];
    }
    const map = JSON.parse(files["maps/kirche.json"]?.toString("utf8") ?? "{}") as {
      layers: Layer[];
    };
    const drop = (layers: Layer[]): void => {
      for (const layer of layers) {
        if (layer.objects) layer.objects = layer.objects.filter((item) => item.name !== "osterei");
        if (layer.layers) drop(layer.layers);
      }
    };
    drop(map.layers);
    files["maps/kirche.json"] = Buffer.from(JSON.stringify(map));
    return buildArchive(files);
  };

  it("[MAP-15] a new import keeps the assignments of objects that still exist, and lists those of objects that are gone as unmatched", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await put(ctx, admin, "kirche", "altar", { kind: "page", page: "profile" });
    await put(ctx, admin, "kirche", "osterei", { kind: "none" });

    const imported = await upload(ctx, admin, worldWithoutOsterei());
    expect(imported.statusCode).toBe(200);
    const warnings = bodyOf<WorldStatus>(imported).active?.warnings ?? [];
    expect(
      warnings.filter((item) => item.code === "action_unmatched").map((item) => item.object),
    ).toEqual(["osterei"]);
    expect((await world(ctx, admin)).actions.map((item) => item.object)).toEqual(["altar"]);
  });

  it("[MAP-09][MAP-15] the assignment of an object that a new import lacks applies again after a rollback", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await put(ctx, admin, "kirche", "osterei", { kind: "page", page: "profile" });
    await upload(ctx, admin, worldWithoutOsterei());
    expect((await world(ctx, admin)).actions.map((item) => item.object)).toEqual([]);

    const rolled = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world/rollback",
      headers: admin,
    });
    expect(rolled.statusCode).toBe(200);
    expect((await world(ctx, admin)).actions.map((item) => item.object)).toEqual(["osterei"]);
  });

  it("[MAP-15] the assignment of a missing object applies again when a later package has the object", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await put(ctx, admin, "kirche", "osterei", { kind: "page", page: "profile" });
    await upload(ctx, admin, worldWithoutOsterei());
    const back = await upload(ctx, admin, buildTestWorld());
    expect(
      (bodyOf<WorldStatus>(back).active?.warnings ?? []).filter(
        (item) => item.code === "action_unmatched",
      ),
    ).toEqual([]);
    expect((await world(ctx, admin)).actions.map((item) => item.object)).toEqual(["osterei"]);
  });

  it("[MAP-09] an import started while a rollback runs leaves the folders of both worlds intact", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await upload(ctx, admin, worldWithoutOsterei());
    // Both start without waiting for each other. Whichever runs first, the import must not remove the folder that
    // the rollback or the import leaves active or previous: two folders remain, and the active one is served.
    const rollback = ctx.app.inject({
      method: "POST",
      url: "/api/admin/world/rollback",
      headers: admin,
    });
    const imported = upload(ctx, admin, buildTestWorld());
    const [rolled, done] = await Promise.all([rollback, imported]);
    expect(rolled.statusCode).toBe(200);
    expect(done.statusCode).toBe(200);
    const active = bodyOf<WorldStatus>(done).active?.importId ?? "";
    expect(worldFolders(ctx)).toHaveLength(2);
    expect(worldFolders(ctx)).toContain(active);
    const status = await ctx.app.inject({ url: "/api/world", headers: admin });
    expect(status.statusCode).toBe(200);
  });
});

describe("guest access to the world (MAP-19)", () => {
  const setAccess = (ctx: TestContext, headers: Headers, enabled: boolean) =>
    ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/guest-access",
      headers,
      payload: { enabled },
    });

  it("[MAP-19] the first successful import switches guest access on, and a refused package does not", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const before = await ctx.app.inject({ url: "/api/admin/world", headers: admin });
    expect(bodyOf<WorldStatus>(before).guestAccess).toBe(false);
    await upload(ctx, admin, Buffer.from("not a package"));
    expect(
      bodyOf<WorldStatus>(await ctx.app.inject({ url: "/api/admin/world", headers: admin }))
        .guestAccess,
    ).toBe(false);
    const imported = await upload(ctx, admin, buildTestWorld());
    expect(bodyOf<WorldStatus>(imported).guestAccess).toBe(true);
    const guest = await signIn(ctx, "gast", ["vip"]);
    expect((await ctx.app.inject({ url: "/api/world", headers: guest })).statusCode).toBe(200);
  });

  it("[MAP-19][ROLE-08] switched off, guests get 403 for the world, its files and the avatar routes; the world stays, and staff and admins (an admin without vip too) still reach it", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const imported = await upload(ctx, admin, buildTestWorld());
    const importId = bodyOf<WorldStatus>(imported).active?.importId ?? "";
    const guest = await signIn(ctx, "gast", ["vip"]);
    const staff = await signIn(ctx, "redakteur", ["staff"]);

    const off = await setAccess(ctx, admin, false);
    expect(off.statusCode).toBe(200);
    expect(bodyOf<WorldStatus>(off).guestAccess).toBe(false);
    expect(bodyOf<WorldStatus>(off).active?.importId).toBe(importId);

    for (const url of ["/api/world", `/api/world/${importId}/maps/kirche.json`, "/api/avatar"]) {
      const refused = await ctx.app.inject({ url, headers: guest });
      expect(refused.statusCode, url).toBe(403);
      expect(refused.json(), url).toMatchObject({ error: { code: "world_access_disabled" } });
      expect((await ctx.app.inject({ url, headers: admin })).statusCode, url).toBe(200);
      expect((await ctx.app.inject({ url, headers: staff })).statusCode, url).toBe(200);
    }
    const choose = await ctx.app.inject({
      method: "PUT",
      url: "/api/avatar/me",
      headers: guest,
      payload: { figure: "kid" },
    });
    expect(choose.statusCode).toBe(403);
    expect(choose.json()).toMatchObject({ error: { code: "world_access_disabled" } });
  });

  it("[MAP-19] turning access back on needs no new import, and a new import keeps the switch where the admin left it", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    const guest = await signIn(ctx, "gast", ["vip"]);
    await setAccess(ctx, admin, false);
    // A new import does not switch it on again.
    await upload(ctx, admin, namedWorld("Zweite"));
    expect((await ctx.app.inject({ url: "/api/world", headers: guest })).statusCode).toBe(403);
    // Turning it on needs no import.
    expect(bodyOf<WorldStatus>(await setAccess(ctx, admin, true)).guestAccess).toBe(true);
    const world = await ctx.app.inject({ url: "/api/world", headers: guest });
    expect(bodyOf<PublicWorld>(world).name).toBe("Zweite");
  });

  it("[MAP-19] only admins switch guest access, and the switch is audited", async () => {
    context = await createTestApp();
    const ctx = context;
    const staff = await signIn(ctx, "redakteur", ["staff"]);
    expect((await setAccess(ctx, staff, false)).statusCode).toBe(403);
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await setAccess(ctx, admin, false);
    expect(ctx.event.auditEntries().map((entry) => entry.action)).toContain("world.guest_access");
  });
});

describe("the welcome dialogue (GAME-17)", () => {
  const pick = (ctx: TestContext, headers: Headers, dialogue: string | null) =>
    ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/welcome-dialogue",
      headers,
      payload: { dialogue },
    });
  const makeDialogue = (ctx: TestContext, headers: Headers, npcName: string) =>
    ctx.app.inject({
      method: "POST",
      url: "/api/admin/dialogues",
      headers,
      payload: { npcName, lines: ["Willkommen!"] },
    });

  it("[GAME-17] no dialogue is picked by default; the admin picks one, which the game's world names, and picks another or none", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    const guest = await signIn(ctx, "gast", ["vip"]);
    const publicWorld = async () =>
      bodyOf<PublicWorld>(await ctx.app.inject({ url: "/api/world", headers: guest }));
    expect(await publicWorld()).toMatchObject({ welcomeDialogue: null });

    await makeDialogue(ctx, admin, "Wirt");
    await makeDialogue(ctx, admin, "Braut");
    expect(bodyOf<WorldStatus>(await pick(ctx, admin, "wirt")).welcomeDialogue).toBe("wirt");
    expect(await publicWorld()).toMatchObject({ welcomeDialogue: "wirt" });
    // Only one dialogue welcomes.
    await pick(ctx, admin, "braut");
    expect(await publicWorld()).toMatchObject({ welcomeDialogue: "braut" });
    expect(bodyOf<WorldStatus>(await pick(ctx, admin, null)).welcomeDialogue).toBeNull();
    expect(await publicWorld()).toMatchObject({ welcomeDialogue: null });
  });

  it("[GAME-17] an unknown dialogue is refused, deleting the welcome dialogue ends the welcome, and only admins pick; each change is audited", async () => {
    context = await createTestApp();
    const ctx = context;
    const staff = await signIn(ctx, "redakteur", ["staff"]);
    expect((await pick(ctx, staff, null)).statusCode).toBe(403);
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    expect((await pick(ctx, admin, "gibt-es-nicht")).statusCode).toBe(422);
    await makeDialogue(ctx, admin, "Wirt");
    await pick(ctx, admin, "wirt");
    await ctx.app.inject({ method: "DELETE", url: "/api/admin/dialogues/wirt", headers: admin });
    const status = await ctx.app.inject({ url: "/api/admin/world", headers: admin });
    expect(bodyOf<WorldStatus>(status).welcomeDialogue).toBeNull();
    expect(ctx.event.auditEntries().map((entry) => entry.action)).toContain(
      "world.welcome_dialogue",
    );
  });
});

describe("the NPCs in Erlebniswelt: action and indicator like an object; name and greeting from the dialogue (MAP-21, CNT-09, GAME-37)", () => {
  const objects = async (ctx: TestContext, headers: Headers) =>
    bodyOf<WorldObjects>(await ctx.app.inject({ url: "/api/admin/world/objects", headers }));
  const world = async (ctx: TestContext, headers: Headers) =>
    bodyOf<PublicWorld>(await ctx.app.inject({ url: "/api/world", headers }));
  const npcOf = (list: WorldObjects, map: string, name: string) =>
    list.maps.find((item) => item.id === map)?.npcs.find((item) => item.name === name);
  const makeDialogue = (ctx: TestContext, headers: Headers, payload: object) =>
    ctx.app.inject({ method: "POST", url: "/api/admin/dialogues", headers, payload });
  const assign = (ctx: TestContext, headers: Headers, map: string, name: string, action: unknown) =>
    ctx.app.inject({
      method: "PUT",
      url: `/api/admin/world/objects/${map}/${name}`,
      headers,
      payload: { action },
    });

  /** The test world without the sexton of the church, to see what a new import does with his assignment. */
  const worldWithoutSexton = (): Buffer => {
    const files = testWorldFiles();
    interface Layer {
      objects?: { name: string }[];
      layers?: Layer[];
    }
    const map = JSON.parse(files["maps/kirche.json"]?.toString("utf8") ?? "{}") as {
      layers: Layer[];
    };
    const drop = (layers: Layer[]): void => {
      for (const layer of layers) {
        if (layer.objects) layer.objects = layer.objects.filter((item) => item.name !== "kuester");
        if (layer.layers) drop(layer.layers);
      }
    };
    drop(map.layers);
    files["maps/kirche.json"] = Buffer.from(JSON.stringify(map));
    return buildArchive(files);
  };

  it("[MAP-21] each map lists its NPCs with the label and the preset of the Tiled file, an action and an indicator like an object, and no texts of their own", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    const list = await objects(ctx, admin);
    expect(npcOf(list, "kirche", "kuester")).toEqual({
      name: "kuester",
      label: "Küster",
      preset: { kind: "page", page: "programme" },
      missing: false,
      showIndicator: true,
    });
    expect(npcOf(list, "garten", "gaertner")).toEqual({
      name: "gaertner",
      missing: false,
      showIndicator: true,
    });
    expect(npcOf(list, "saal", "kuester")).toBeUndefined();
  });

  it("[MAP-21][CNT-09][GAME-37] an NPC whose action is a dialogue has the dialogue's figure name and greeting, live at once for the game; without a greeting there is no bubble text", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    ctx.event.setSetting("platformOpen", true, "cli");
    const player = await signIn(ctx, "gast", ["vip"]);
    await upload(ctx, admin, buildTestWorld());
    // No dialogue assigned: the NPC has no texts, and the world names no dialogue.
    expect((await world(ctx, player)).npcs).toEqual([]);
    expect((await world(ctx, player)).dialogues).toEqual([]);

    const made = await makeDialogue(ctx, admin, {
      npcName: "Gärtner Hans",
      greeting: "Schöne Rosen, nicht wahr?",
      lines: ["Die Rosen blühen dieses Jahr früh."],
    });
    expect(made.json<{ id: string }>().id).toBe("gaertner-hans");
    expect(
      (
        await assign(ctx, admin, "garten", "gaertner", {
          kind: "dialog",
          dialogId: "gaertner-hans",
        })
      ).statusCode,
    ).toBe(200);
    expect((await world(ctx, player)).npcs).toEqual([
      {
        map: "garten",
        name: "gaertner",
        title: "Gärtner Hans",
        dialog: "Schöne Rosen, nicht wahr?",
      },
    ]);
    // The figure names of the dialogues name the objects that show one (GAME-40).
    expect((await world(ctx, player)).dialogues).toEqual([
      { id: "gaertner-hans", name: "Gärtner Hans" },
    ]);

    // The greeting is the dialogue's: changing it there is live; an empty greeting leaves the name and no bubble text.
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/dialogues/gaertner-hans",
      headers: admin,
      payload: {
        npcName: "Gärtner Hans",
        greeting: "",
        lines: ["Die Rosen blühen dieses Jahr früh."],
      },
    });
    expect((await world(ctx, player)).npcs).toEqual([
      { map: "garten", name: "gaertner", title: "Gärtner Hans" },
    ]);
    // Another action (or none, back at the preset) leaves the NPC without texts of its own.
    await assign(ctx, admin, "garten", "gaertner", null);
    expect((await world(ctx, player)).npcs).toEqual([]);
    expect(npcOf(await objects(ctx, admin), "garten", "gaertner")).toEqual({
      name: "gaertner",
      missing: false,
      showIndicator: true,
    });
  });

  it("[GAME-37][CNT-09] a clickable object whose dialogue has a greeting is listed with it for the game; an object with an empty greeting, another action or no dialogue is not, and an NPC is listed under its NPCs", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    expect((await world(ctx, admin)).greetings).toEqual([]);

    await makeDialogue(ctx, admin, { npcName: "Wirt", greeting: "Prost!", lines: ["Hallo!"] });
    await makeDialogue(ctx, admin, { npcName: "Koch", greeting: "", lines: ["Hunger?"] });
    await assign(ctx, admin, "kirche", "altar", { kind: "dialog", dialogId: "wirt" });
    await assign(ctx, admin, "kirche", "schild", { kind: "dialog", dialogId: "koch" });
    await assign(ctx, admin, "kirche", "kuester", { kind: "dialog", dialogId: "wirt" });
    const listed = await world(ctx, admin);
    // The object with the greeting; not the one with an empty greeting, and the NPC is under `npcs`.
    expect(listed.greetings).toEqual([{ map: "kirche", object: "altar", greeting: "Prost!" }]);
    expect(listed.npcs).toEqual([
      { map: "kirche", name: "kuester", title: "Wirt", dialog: "Prost!" },
    ]);

    // The greeting is the dialogue's: changing it is live; another action takes the bubble away.
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/dialogues/wirt",
      headers: admin,
      payload: { npcName: "Wirt", greeting: "Zum Wohl!", lines: ["Hallo!"] },
    });
    expect((await world(ctx, admin)).greetings).toEqual([
      { map: "kirche", object: "altar", greeting: "Zum Wohl!" },
    ]);
    await assign(ctx, admin, "kirche", "altar", { kind: "page", page: "profile" });
    expect((await world(ctx, admin)).greetings).toEqual([]);
  });

  it("[MAP-21] there is no route for an NPC's own name and short dialog any more", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    const put = await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/npcs/garten/gaertner",
      headers: admin,
      payload: { title: "Geheim", dialog: "Auch geheim" },
    });
    expect(put.statusCode).toBe(404);
  });

  it("[MAP-21][GAME-38] an NPC's action is assigned like an object's, and returns to its preset", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    const assigned = await assign(ctx, admin, "garten", "gaertner", {
      kind: "page",
      page: "profile",
    });
    expect(assigned.statusCode).toBe(200);
    expect(npcOf(assigned.json<WorldObjects>(), "garten", "gaertner")).toMatchObject({
      override: { kind: "page", page: "profile" },
    });
    expect((await world(ctx, admin)).actions).toEqual([
      { map: "garten", object: "gaertner", action: { kind: "page", page: "profile" } },
    ]);
    await assign(ctx, admin, "garten", "gaertner", null);
    expect((await world(ctx, admin)).actions).toEqual([]);
    // The preset of the sexton applies until the admin picks another action.
    expect(npcOf(await objects(ctx, admin), "kirche", "kuester")?.preset).toEqual({
      kind: "page",
      page: "programme",
    });
  });

  it("[MAP-21] the assignment follows the NPC by its map and name: a new import without the NPC neither shows nor serves it, and it is back with the NPC", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await makeDialogue(ctx, admin, {
      npcName: "Küster Fritz",
      greeting: "Psst!",
      lines: ["Hier entlang."],
    });
    await assign(ctx, admin, "kirche", "kuester", { kind: "dialog", dialogId: "kuester-fritz" });
    expect((await world(ctx, admin)).npcs).toHaveLength(1);

    expect((await upload(ctx, admin, worldWithoutSexton())).statusCode).toBe(200);
    expect(npcOf(await objects(ctx, admin), "kirche", "kuester")).toBeUndefined();
    expect((await world(ctx, admin)).npcs).toEqual([]);

    await upload(ctx, admin, buildTestWorld());
    expect(npcOf(await objects(ctx, admin), "kirche", "kuester")).toMatchObject({
      override: { kind: "dialog", dialogId: "kuester-fritz" },
    });
    expect((await world(ctx, admin)).npcs).toEqual([
      { map: "kirche", name: "kuester", title: "Küster Fritz", dialog: "Psst!" },
    ]);
  });

  it("[MAP-21][GAME-37] the portrait of the NPC's dialogue is named by its address (the portrait's id and version) once the action is that dialogue", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    const made = await makeDialogue(ctx, admin, {
      npcName: "Küster",
      greeting: "",
      lines: ["Grüss Gott!"],
    });
    expect(made.statusCode).toBe(201);
    expect(made.json<{ id: string }>().id).toBe("kuester");
    await assign(ctx, admin, "kirche", "kuester", { kind: "dialog", dialogId: "kuester" });
    // The dialogue has no portrait and no greeting yet: the NPC has its name only.
    expect((await world(ctx, admin)).npcs).toEqual([
      { map: "kirche", name: "kuester", title: "Küster" },
    ]);

    const png = await sharp({ create: { width: 32, height: 32, channels: 3, background: "#369" } })
      .png()
      .toBuffer();
    const madePortrait = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/portraits?name=K%C3%BCster",
      headers: { ...admin, "content-type": "image/png" },
      payload: png,
    });
    const { id, version } = madePortrait.json<{ id: number; version: number }>();
    // Picking the portrait for the dialogue names its address by the portrait's id, with the version (CNT-11).
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/dialogues/kuester",
      headers: admin,
      payload: { npcName: "Küster", greeting: "", lines: ["Grüss Gott!"], portraitId: id },
    });
    expect((await world(ctx, admin)).npcs).toEqual([
      {
        map: "kirche",
        name: "kuester",
        title: "Küster",
        portrait: `/api/portraits/${String(id)}/picture?v=${String(version)}`,
      },
    ]);
    // An action that is no dialogue has no portrait.
    await assign(ctx, admin, "kirche", "kuester", { kind: "page", page: "profile" });
    expect((await world(ctx, admin)).npcs).toEqual([]);
  });
});

describe("the edge indicator and label of an object or NPC (GAME-26, GAME-41)", () => {
  const setIndicator = (
    ctx: TestContext,
    headers: Headers,
    map: string,
    object: string,
    body: object,
  ) =>
    ctx.app.inject({
      method: "PUT",
      url: `/api/admin/world/objects/${map}/${object}/indicator`,
      headers,
      payload: body,
    });
  const objects = async (ctx: TestContext, headers: Headers) =>
    bodyOf<WorldObjects>(await ctx.app.inject({ url: "/api/admin/world/objects", headers }));
  const world = async (ctx: TestContext, headers: Headers) =>
    bodyOf<PublicWorld>(await ctx.app.inject({ url: "/api/world", headers }));

  it("[GAME-26][GAME-41] every object and NPC shows its indicator and label unless the admin turned them off, live at once", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    expect((await world(ctx, admin)).indicators).toEqual([]);
    const kirche = (await objects(ctx, admin)).maps.find((map) => map.id === "kirche");
    expect(kirche?.clickables.every((item) => item.showIndicator)).toBe(true);
    expect(kirche?.npcs.every((item) => item.showIndicator)).toBe(true);

    // An object and an NPC.
    expect(
      (await setIndicator(ctx, admin, "kirche", "altar", { showIndicator: false })).statusCode,
    ).toBe(200);
    const off = await setIndicator(ctx, admin, "kirche", "kuester", { showIndicator: false });
    const list = off.json<WorldObjects>().maps.find((map) => map.id === "kirche");
    expect(list?.clickables.find((item) => item.name === "altar")?.showIndicator).toBe(false);
    expect(list?.npcs.find((item) => item.name === "kuester")?.showIndicator).toBe(false);
    expect(list?.clickables.find((item) => item.name === "pastor")?.showIndicator).toBe(true);
    expect((await world(ctx, admin)).indicators).toEqual([
      { map: "kirche", object: "altar", showIndicator: false },
      { map: "kirche", object: "kuester", showIndicator: false },
    ]);

    await setIndicator(ctx, admin, "kirche", "altar", { showIndicator: true });
    expect((await world(ctx, admin)).indicators).toEqual([
      { map: "kirche", object: "kuester", showIndicator: false },
    ]);
    // Names only in the audit log.
    const entries = ctx.event.auditEntries().filter((item) => item.action === "world.indicator");
    expect(entries.map((item) => item.details)).toContainEqual({
      map: "kirche",
      object: "kuester",
    });
    expect(entries).toHaveLength(3);
  });

  it("[GAME-26][GAME-41] a portal has the setting too: the admin's list carries it, the world lists the portals that are off, and the audit entry names map and portal only", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    const kirche = (await objects(ctx, admin)).maps.find((map) => map.id === "kirche");
    expect(kirche?.portals.every((item) => item.showIndicator)).toBe(true);

    const off = await setIndicator(ctx, admin, "kirche", "zum-garten", { showIndicator: false });
    expect(off.statusCode).toBe(200);
    const list = off.json<WorldObjects>().maps.find((map) => map.id === "kirche");
    expect(list?.portals.find((item) => item.name === "zum-garten")?.showIndicator).toBe(false);
    expect((await world(ctx, admin)).indicators).toEqual([
      { map: "kirche", object: "zum-garten", showIndicator: false },
    ]);

    await setIndicator(ctx, admin, "kirche", "zum-garten", { showIndicator: true });
    expect((await world(ctx, admin)).indicators).toEqual([]);
    const entries = ctx.event.auditEntries().filter((item) => item.action === "world.indicator");
    expect(entries.map((item) => item.details)).toEqual([
      { map: "kirche", object: "zum-garten" },
      { map: "kirche", object: "zum-garten" },
    ]);
  });

  it("[GAME-41] the object must exist, the body is a boolean, and only admins set it", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    const staff = await signIn(ctx, "crew", ["staff"]);
    await upload(ctx, admin, buildTestWorld());
    const gone = await setIndicator(ctx, admin, "kirche", "nobody", { showIndicator: false });
    expect(gone.statusCode).toBe(404);
    expect(gone.json<{ error: { code: string } }>().error.code).toBe("object_not_found");
    expect(
      (await setIndicator(ctx, admin, "kirche", "zum-nirgendwo", { showIndicator: false }))
        .statusCode,
    ).toBe(404);
    expect(
      (await setIndicator(ctx, admin, "kirche", "altar", { showIndicator: "no" })).statusCode,
    ).toBe(400);
    expect((await setIndicator(ctx, admin, "kirche", "altar", {})).statusCode).toBe(400);
    expect(
      (await setIndicator(ctx, staff, "kirche", "altar", { showIndicator: false })).statusCode,
    ).toBe(403);
  });

  it("[GAME-41] the setting follows the object by its map and name: a new import without it neither shows nor serves the row, and it is back with the object", async () => {
    context = await createTestApp();
    const ctx = context;
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await setIndicator(ctx, admin, "kirche", "kuester", { showIndicator: false });
    const files = testWorldFiles();
    interface Layer {
      objects?: { name: string }[];
      layers?: Layer[];
    }
    const map = JSON.parse(files["maps/kirche.json"]?.toString("utf8") ?? "{}") as {
      layers: Layer[];
    };
    const drop = (layers: Layer[]): void => {
      for (const layer of layers) {
        if (layer.objects) layer.objects = layer.objects.filter((item) => item.name !== "kuester");
        if (layer.layers) drop(layer.layers);
      }
    };
    drop(map.layers);
    files["maps/kirche.json"] = Buffer.from(JSON.stringify(map));
    await upload(ctx, admin, buildArchive(files));
    expect((await world(ctx, admin)).indicators).toEqual([]);
    await upload(ctx, admin, buildTestWorld());
    expect((await world(ctx, admin)).indicators).toEqual([
      { map: "kirche", object: "kuester", showIndicator: false },
    ]);
  });
});

describe("the collectibles a guest picked up (GAME-47)", () => {
  let context: TestContext | undefined;
  afterEach(async () => {
    await context?.close();
    context = undefined;
  });

  const find = (ctx: TestContext, headers: Headers, map: string, object: string) =>
    ctx.app.inject({
      method: "POST",
      url: `/api/world/collectibles/${map}/${object}`,
      headers,
    });
  const open = (ctx: TestContext, admin: Headers) =>
    ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/guest-access",
      headers: admin,
      payload: { enabled: true },
    });
  const collected = async (ctx: TestContext, headers: Headers) =>
    bodyOf<PublicWorld>(await ctx.app.inject({ url: "/api/world", headers })).collected;

  it("[GAME-47] a find is stored per account, repeating it changes nothing, and other guests do not see it", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await open(ctx, admin);
    const guest = await signIn(ctx, "gast", ["vip"]);
    const other = await signIn(ctx, "andere", ["vip"]);
    expect(await collected(ctx, guest)).toEqual([]);

    expect((await find(ctx, guest, "garten", "ring-1")).statusCode).toBe(200);
    expect((await find(ctx, guest, "garten", "ring-1")).statusCode).toBe(200);
    expect(await collected(ctx, guest)).toEqual([{ map: "garten", object: "ring-1" }]);
    expect(await collected(ctx, other)).toEqual([]);
  });

  it("[GAME-60] the answer of a find names the set with the guest's finds after it and all items of the set", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await open(ctx, admin);
    const guest = await signIn(ctx, "gast", ["vip"]);
    const other = await signIn(ctx, "andere", ["vip"]);
    const set = async (headers: Headers, object: string) =>
      bodyOf<{ set: unknown }>(await find(ctx, headers, "garten", object)).set;
    expect(await set(guest, "ring-1")).toEqual({
      id: "ringe",
      label: "Ringe",
      found: 1,
      total: 2,
      icon: null,
      shown: true,
      quest: null,
    });
    // Repeating the find counts nothing twice; the other guest counts for themselves.
    expect(await set(guest, "ring-1")).toMatchObject({ found: 1, total: 2 });
    expect(await set(other, "ring-2")).toMatchObject({ found: 1, total: 2 });
    expect(await set(guest, "ring-2")).toMatchObject({ found: 2, total: 2 });
    // A refused find answers as before.
    expect((await find(ctx, guest, "garten", "gibt-es-nicht")).statusCode).toBe(404);
  });

  it("[GAME-47] only a collectible of the active world can be found", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const guest = await signIn(ctx, "gast", ["vip"]);
    await open(ctx, admin);
    expect((await find(ctx, guest, "garten", "ring-1")).statusCode).toBe(404);
    await upload(ctx, admin, buildTestWorld());
    expect((await find(ctx, guest, "garten", "gibt-es-nicht")).statusCode).toBe(404);
    expect((await find(ctx, guest, "kirche", "altar")).statusCode).toBe(404);
    expect(await collected(ctx, guest)).toEqual([]);
  });

  const overview = async (ctx: TestContext, headers: Headers) =>
    bodyOf<WorldCollectiblesAdmin>(
      await ctx.app.inject({ url: "/api/admin/world/collectibles", headers }),
    );

  it("[MAP-26] the admin sees per guest the items found of each set, only guests with a find", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await open(ctx, admin);
    const guest = await signIn(ctx, "gast", ["vip"]);
    await signIn(ctx, "andere", ["vip"]);
    expect(await overview(ctx, admin)).toMatchObject({
      sets: [{ id: "ringe", label: "Ringe", total: 2 }],
      guests: [],
    });
    await find(ctx, guest, "garten", "ring-1");
    const list = await overview(ctx, admin);
    expect(list.guests).toHaveLength(1);
    expect(list.guests[0]).toMatchObject({ found: { ringe: 1 } });
    expect(
      (await ctx.app.inject({ url: "/api/admin/world/collectibles", headers: guest })).statusCode,
    ).toBe(403);
  });

  it("[MAP-19][GAME-47] collecting is refused with 403 while guest access is off, and nothing is stored", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await open(ctx, admin);
    const guest = await signIn(ctx, "gast", ["vip"]);
    const switchAccess = (enabled: boolean) =>
      ctx.app.inject({
        method: "PUT",
        url: "/api/admin/world/guest-access",
        headers: admin,
        payload: { enabled },
      });
    await switchAccess(false);
    const refused = await find(ctx, guest, "garten", "ring-1");
    expect(refused.statusCode).toBe(403);
    expect(refused.json()).toMatchObject({ error: { code: "world_access_disabled" } });
    await switchAccess(true);
    expect(await collected(ctx, guest)).toEqual([]);
  });

  it("[MAP-26] a reset gives the guest's items back, leaves other guests alone, and is audited with ids only", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await open(ctx, admin);
    const guest = await signIn(ctx, "gast", ["vip"]);
    const other = await signIn(ctx, "andere", ["vip"]);
    await find(ctx, guest, "garten", "ring-1");
    await find(ctx, guest, "garten", "ring-2");
    await find(ctx, other, "garten", "ring-1");
    const before = await overview(ctx, admin);
    const target = before.guests.find((item) => item.found.ringe === 2);
    expect(target).toBeDefined();
    const reset = (user: number, set: string, headers: Headers) =>
      ctx.app.inject({
        method: "DELETE",
        url: `/api/admin/world/collectibles/${String(user)}/${set}`,
        headers,
      });
    expect((await reset(target?.userId ?? 0, "ringe", guest)).statusCode).toBe(403);
    expect((await reset(target?.userId ?? 0, "gibt-es-nicht", admin)).statusCode).toBe(404);
    // A guest that does not exist: refused, and nothing is audited for it (story 6.4e).
    expect((await reset(99_999, "ringe", admin)).statusCode).toBe(404);
    const response = await reset(target?.userId ?? 0, "ringe", admin);
    expect(response.statusCode).toBe(200);
    expect(bodyOf<WorldCollectiblesAdmin>(response).guests).toHaveLength(1);
    expect(await collected(ctx, guest)).toEqual([]);
    expect(await collected(ctx, other)).toEqual([{ map: "garten", object: "ring-1" }]);
    const entries = ctx.event
      .auditEntries()
      .filter((item) => item.action === "world.collectibles_reset");
    expect(entries.map((item) => item.details)).toEqual([{ user: target?.userId, set: "ringe" }]);
  });
});

describe("achievements of collectible sets (ACH-01 – ACH-06, stories 6.4d.1, 6.4d.2)", () => {
  let context: TestContext | undefined;
  afterEach(async () => {
    await context?.close();
    context = undefined;
  });

  const find = (ctx: TestContext, headers: Headers, object: string) =>
    ctx.app.inject({ method: "POST", url: `/api/world/collectibles/garten/${object}`, headers });
  const achievements = async (ctx: TestContext, headers: Headers) =>
    bodyOf<AchievementsResponse>(await ctx.app.inject({ url: "/api/achievements", headers }))
      .achievements;
  const overview = async (ctx: TestContext, headers: Headers) =>
    bodyOf<WorldCollectiblesAdmin>(
      await ctx.app.inject({ url: "/api/admin/world/collectibles", headers }),
    );
  const icon = (side = 16) =>
    sharp({ create: { width: side, height: side, channels: 4, background: "#e0a81c" } })
      .png()
      .toBuffer()
      .then((bytes) => bytes.toString("base64"));
  /** The editor's request (ACH-06) for the set `ringe` unless another trigger is given. */
  const request = async (over: object = {}) => ({
    title: "Alle Ringe",
    text: null,
    hint: null,
    trigger: { kind: "collectibles", target: "ringe" },
    icon: await icon(),
    ...over,
  });
  const editor = (
    ctx: TestContext,
    headers: Headers,
    method: "GET" | "POST" | "PUT" | "DELETE",
    url: string,
    payload?: object,
  ) => ctx.app.inject({ method, url: `/api/admin/achievements${url}`, headers, payload });
  const editorList = async (ctx: TestContext, headers: Headers) =>
    bodyOf<AchievementsAdmin>(await editor(ctx, headers, "GET", ""));

  /** A copy of the test world whose garden's collectibles are changed. */
  function withGardenItems(change: (objects: { name: string; id: number; x: number }[]) => void) {
    const files = testWorldFiles();
    interface Layer {
      objects?: { name: string; id: number; x: number }[];
      layers?: Layer[];
    }
    const map = JSON.parse(files["maps/garten.json"]?.toString("utf8") ?? "{}") as {
      layers: Layer[];
    };
    const visit = (layers: Layer[]): void => {
      for (const layer of layers) {
        if (layer.objects?.some((item) => item.name === "ring-2")) change(layer.objects);
        if (layer.layers) visit(layer.layers);
      }
    };
    visit(map.layers);
    files["maps/garten.json"] = Buffer.from(JSON.stringify(map));
    return buildArchive(files);
  }

  /**
   * The event with the test world. The server makes the achievements of the sets once at start (story 6.4d.1); the
   * test app does not start that way, so the step runs here, as after an update, unless a test wants to see before.
   */
  async function setUp(migrate = true) {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/guest-access",
      headers: admin,
      payload: { enabled: true },
    });
    if (migrate) ctx.auth.world.migrateSetAchievements();
    const guest = await signIn(ctx, "gast", ["vip"]);
    return { ctx, admin, guest };
  }

  it("[ACH-03] the step set-achievements makes an achievement of every set with the admin's texts and the set's icon, keeps the stored unlocks, and runs once (Q2)", async () => {
    const { ctx, guest } = await setUp(false);
    const sqlite = ctx.database.sqlite;
    const eventId = ctx.event.eventId;
    // What an installation before the achievements editor has: the admin's texts (achievement_texts) and an unlock.
    sqlite
      .prepare(
        "INSERT INTO achievement_texts (event_id, achievement_id, title, text, hint) VALUES (?, 'collectibles:ringe', NULL, 'Alle da', 'Im Garten')",
      )
      .run(eventId);
    const user = sqlite
      .prepare("SELECT user_id AS id FROM memberships ORDER BY user_id DESC")
      .get() as { id: number };
    sqlite
      .prepare(
        "INSERT INTO achievement_unlocks (event_id, user_id, achievement_id, unlocked_at) VALUES (?, ?, 'collectibles:ringe', 1000)",
      )
      .run(eventId, user.id);
    expect(await achievements(ctx, guest)).toEqual([]);

    expect(ctx.auth.world.migrateSetAchievements()).toBe(true);
    const [achievement] = await achievements(ctx, guest);
    expect(achievement).toMatchObject({
      id: "collectibles:ringe",
      title: "Ringe",
      text: "Alle da",
      hint: "Im Garten",
      picture: expect.stringMatching(/icon\?v=\d+$/) as unknown,
    });
    // The unlock stored before keeps pointing to it.
    expect(achievement?.unlockedAt).toBe("1970-01-01T00:00:01.000Z");

    // A second start changes nothing, and an achievement the admin deleted later is not made again.
    sqlite.prepare("DELETE FROM achievements").run();
    expect(ctx.auth.world.migrateSetAchievements()).toBe(false);
    expect(await achievements(ctx, guest)).toEqual([]);
  });

  it("[ACH-03][ACH-04][ACH-02] the find of the last item of a set unlocks its achievement once, with the set's label and icon", async () => {
    const { ctx, guest } = await setUp();
    expect(bodyOf<CollectResponse>(await find(ctx, guest, "ring-1"))).toEqual({
      unlocked: [],
      shown: [],
      npcs: [],
      set: {
        id: "ringe",
        label: "Ringe",
        found: 1,
        total: 2,
        icon: null,
        shown: true,
        quest: null,
      },
    });
    const last = bodyOf<CollectResponse>(await find(ctx, guest, "ring-2"));
    expect(last.unlocked).toHaveLength(1);
    expect(last.unlocked[0]).toMatchObject({ id: "collectibles:ringe", title: "Ringe" });
    expect(last.unlocked[0]?.picture).toMatch(
      /^\/api\/achievements\/collectibles%3Aringe\/icon\?v=\d+$/,
    );
    // The picture is the set's icon, copied into the achievement and served from there.
    const icon = await ctx.app.inject({ url: last.unlocked[0]?.picture ?? "", headers: guest });
    expect(icon.statusCode).toBe(200);
    expect(icon.headers["content-type"]).toBe("image/png");
    expect(
      icon.rawPayload.equals(testWorldFiles()["collectibles/ringe/icon.png"] ?? Buffer.alloc(0)),
    ).toBe(true);
    // Finding it again unlocks nothing new.
    expect(bodyOf<CollectResponse>(await find(ctx, guest, "ring-2"))).toEqual({
      unlocked: [],
      shown: [],
      npcs: [],
      set: {
        id: "ringe",
        label: "Ringe",
        found: 2,
        total: 2,
        icon: null,
        shown: true,
        quest: null,
      },
    });
    const [achievement] = await achievements(ctx, guest);
    expect(achievement).toMatchObject({ id: "collectibles:ringe", text: null, hint: null });
    expect(achievement?.unlockedAt).not.toBeNull();
  });

  it("[ACH-01] the guest sees every set's achievement, the locked ones with no hint by default, and only their own unlocks", async () => {
    const { ctx, guest } = await setUp();
    const other = await signIn(ctx, "andere", ["vip"]);
    expect(await achievements(ctx, guest)).toEqual([
      expect.objectContaining({
        id: "collectibles:ringe",
        title: "Ringe",
        hint: null,
        unlockedAt: null,
      }),
    ]);
    await find(ctx, guest, "ring-1");
    await find(ctx, guest, "ring-2");
    expect((await achievements(ctx, guest))[0]?.unlockedAt).not.toBeNull();
    expect((await achievements(ctx, other))[0]?.unlockedAt).toBeNull();
  });

  it("[ACH-01] there are no achievements without a world, and none while guest access is off", async () => {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    const guest = await signIn(ctx, "gast", ["vip"]);
    expect(await achievements(ctx, guest)).toEqual([]);
    await upload(ctx, admin, buildTestWorld());
    // The first import turns guest access on; the admin turns it off again.
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/guest-access",
      headers: admin,
      payload: { enabled: false },
    });
    expect((await ctx.app.inject({ url: "/api/achievements", headers: guest })).statusCode).toBe(
      403,
    );
  });

  it("[ACH-03] an unlock stays when a new package adds an item to the set, and a set completed by a package that drops the missing item unlocks", async () => {
    const { ctx, admin, guest } = await setUp();
    await find(ctx, guest, "ring-1");
    await find(ctx, guest, "ring-2");
    await upload(
      ctx,
      admin,
      withGardenItems((objects) => {
        const ring = objects.find((item) => item.name === "ring-2");
        if (ring) objects.push({ ...ring, name: "ring-3", id: 900, x: ring.x + 64 });
      }),
    );
    expect((await achievements(ctx, guest))[0]?.unlockedAt).not.toBeNull();
    expect((await overview(ctx, admin)).sets[0]).toMatchObject({ total: 3 });

    const other = await signIn(ctx, "andere", ["vip"]);
    await find(ctx, other, "ring-1");
    await find(ctx, other, "ring-2");
    expect((await achievements(ctx, other))[0]?.unlockedAt).toBeNull();
    await upload(
      ctx,
      admin,
      withGardenItems((objects) => {
        const index = objects.findIndex((item) => item.name === "ring-2");
        objects.splice(index, 1);
      }),
    );
    // ring-3 is gone again and "andere" has found every item that is left.
    expect((await achievements(ctx, other))[0]?.unlockedAt).not.toBeNull();
  });

  it("[MAP-26] a reset also deletes the guest's finds of the set's items that the world no longer has", async () => {
    const { ctx, admin, guest } = await setUp();
    await find(ctx, guest, "ring-1");
    await find(ctx, guest, "ring-2");
    const target = (await overview(ctx, admin)).guests[0]?.userId ?? 0;
    // A package without ring-2; the reset happens while it is gone.
    await upload(
      ctx,
      admin,
      withGardenItems((objects) => {
        objects.splice(
          objects.findIndex((item) => item.name === "ring-2"),
          1,
        );
      }),
    );
    const reset = await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/world/collectibles/${String(target)}/ringe`,
      headers: admin,
    });
    expect(reset.statusCode).toBe(200);
    // ring-2 is back with the next package, and back in the world for the guest too.
    await upload(ctx, admin, buildTestWorld());
    const world = bodyOf<PublicWorld>(await ctx.app.inject({ url: "/api/world", headers: guest }));
    expect(world.collected).toEqual([]);
  });

  it("[ACH-03] a reset of the guest's finds of a set locks its achievement again, and a new find unlocks it again", async () => {
    const { ctx, admin, guest } = await setUp();
    await find(ctx, guest, "ring-1");
    await find(ctx, guest, "ring-2");
    const target = (await overview(ctx, admin)).guests[0]?.userId ?? 0;
    await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/world/collectibles/${String(target)}/ringe`,
      headers: admin,
    });
    expect((await achievements(ctx, guest))[0]?.unlockedAt).toBeNull();
    await find(ctx, guest, "ring-1");
    expect(bodyOf<CollectResponse>(await find(ctx, guest, "ring-2")).unlocked).toHaveLength(1);
  });

  it("[ACH-06] the sets of the package are the triggers on offer, the migrated achievements are listed with their set and the unlocks", async () => {
    const { ctx, admin, guest } = await setUp();
    await find(ctx, guest, "ring-1");
    await find(ctx, guest, "ring-2");
    const list = await editorList(ctx, admin);
    expect(list.achievements).toEqual([
      expect.objectContaining({
        id: "collectibles:ringe",
        title: "Ringe",
        trigger: { kind: "collectibles", target: "ringe" },
        triggerLabel: "Ringe",
        missing: false,
        unlocked: 1,
      }),
    ]);
    expect(list.triggers).toEqual([
      {
        kind: "collectibles",
        target: "ringe",
        label: "Ringe",
        takenBy: { id: "collectibles:ringe", title: "Ringe" },
        minigame: null,
      },
    ]);
  });

  it("[ACH-03] a set without a linked achievement unlocks nothing, and is not listed", async () => {
    const { ctx, guest } = await setUp(false);
    expect(await achievements(ctx, guest)).toEqual([]);
    await find(ctx, guest, "ring-1");
    expect(bodyOf<CollectResponse>(await find(ctx, guest, "ring-2")).unlocked).toEqual([]);
    expect(await achievements(ctx, guest)).toEqual([]);
    const stored = ctx.database.sqlite
      .prepare("SELECT count(*) AS n FROM achievement_unlocks")
      .get() as {
      n: number;
    };
    expect(stored.n).toBe(0);
  });

  it("[ACH-06] the admin creates an achievement for a set: blank texts are none, the picture is served, a find unlocks it, and it is audited with ids", async () => {
    const { ctx, admin, guest } = await setUp(false);
    const created = await editor(
      ctx,
      admin,
      "POST",
      "",
      await request({ title: " Alle Ringe ", text: " ", hint: "Im Garten" }),
    );
    expect(created.statusCode).toBe(200);
    const { id, achievements: items } = bodyOf<AchievementsAdmin & { id: string }>(created);
    expect(items).toEqual([
      expect.objectContaining({
        id,
        title: "Alle Ringe",
        text: null,
        hint: "Im Garten",
        unlocked: 0,
      }),
    ]);
    const listed = await achievements(ctx, guest);
    expect(listed).toEqual([
      expect.objectContaining({ id, title: "Alle Ringe", hint: "Im Garten" }),
    ]);
    const served = await ctx.app.inject({ url: listed[0]?.picture ?? "", headers: guest });
    expect(served.statusCode).toBe(200);
    expect(served.headers["content-type"]).toBe("image/png");
    await find(ctx, guest, "ring-1");
    expect(bodyOf<CollectResponse>(await find(ctx, guest, "ring-2")).unlocked).toHaveLength(1);
    const entries = ctx.event
      .auditEntries()
      .filter((item) => item.action.startsWith("achievement."));
    expect(entries.map((item) => [item.action, item.details])).toEqual([
      ["achievement.create", { achievement: id }],
    ]);
  });

  it("[ACH-06] a set is the trigger of at most one achievement, and the set must be in the active world", async () => {
    const { ctx, admin } = await setUp();
    const taken = await editor(ctx, admin, "POST", "", await request());
    expect(taken.statusCode).toBe(409);
    expect(bodyOf<{ error: { code: string } }>(taken).error.code).toBe("achievement_trigger_taken");
    const unknown = await editor(
      ctx,
      admin,
      "POST",
      "",
      await request({ trigger: { kind: "collectibles", target: "gibt-es-nicht" } }),
    );
    expect(unknown.statusCode).toBe(422);
    // The migrated achievement may keep its own set when it is saved again.
    const own = await editor(
      ctx,
      admin,
      "PUT",
      "/collectibles%3Aringe",
      await request({ icon: undefined }),
    );
    expect(own.statusCode).toBe(200);
  });

  it("[ACH-06] the icon is required, a PNG up to 128 × 128 pixels and 100 KB, kept as uploaded; without one in an update the picture stays", async () => {
    const { ctx, admin } = await setUp(false);
    const none = await editor(ctx, admin, "POST", "", await request({ icon: undefined }));
    expect(none.statusCode).toBe(422);
    expect(bodyOf<{ error: { code: string } }>(none).error.code).toBe("achievement_icon_required");
    const big = await editor(ctx, admin, "POST", "", await request({ icon: await icon(129) }));
    expect(big.statusCode).toBe(413);
    const jpeg = (
      await sharp({ create: { width: 8, height: 8, channels: 3, background: "#369" } })
        .jpeg()
        .toBuffer()
    ).toString("base64");
    expect((await editor(ctx, admin, "POST", "", await request({ icon: jpeg }))).statusCode).toBe(
      415,
    );
    expect(
      (
        await editor(
          ctx,
          admin,
          "POST",
          "",
          await request({ icon: Buffer.from("kein Bild").toString("base64") }),
        )
      ).statusCode,
    ).toBe(415);
    expect((await editor(ctx, admin, "POST", "", await request({ icon: "***" }))).statusCode).toBe(
      422,
    );
    const exact = await editor(ctx, admin, "POST", "", await request({ icon: await icon(128) }));
    expect(exact.statusCode).toBe(200);
    const { id } = bodyOf<{ id: string }>(exact);
    const before = ctx.database.sqlite
      .prepare("SELECT icon FROM achievements WHERE id = ?")
      .get(id) as { icon: Buffer };
    const changed = await editor(
      ctx,
      admin,
      "PUT",
      `/${id}`,
      await request({ title: "Neu", icon: undefined }),
    );
    expect(changed.statusCode).toBe(200);
    const after = ctx.database.sqlite
      .prepare("SELECT icon FROM achievements WHERE id = ?")
      .get(id) as { icon: Buffer };
    expect(after.icon.equals(before.icon)).toBe(true);
  });

  /** An achievement whose set the world does not have (a package dropped it), as an older package leaves it. */
  function addVanished(ctx: TestContext, position: number) {
    ctx.database.sqlite
      .prepare(
        "INSERT INTO achievements (event_id, id, position, title, trigger_kind, trigger_target, updated_at) VALUES (?, 'weg', ?, 'Verschwunden', 'collectibles', 'verschwunden', 1000)",
      )
      .run(ctx.event.eventId, position);
  }

  it("[ACH-06] an achievement whose set the world no longer has is marked and not shown to guests, and keeps its unlocks when saved unchanged", async () => {
    const { ctx, admin, guest } = await setUp();
    addVanished(ctx, 1);
    const gone = (await editorList(ctx, admin)).achievements.find((item) => item.id === "weg");
    expect(gone).toMatchObject({ missing: true, triggerLabel: "verschwunden", picture: null });
    expect((await achievements(ctx, guest)).map((item) => item.id)).toEqual(["collectibles:ringe"]);
    // It has no picture yet, so a save without one is refused; with one it keeps the trigger it has.
    const bare = await request({
      icon: undefined,
      trigger: { kind: "collectibles", target: "verschwunden" },
    });
    expect((await editor(ctx, admin, "PUT", "/weg", bare)).statusCode).toBe(422);
    const saved = await editor(ctx, admin, "PUT", "/weg", { ...bare, icon: await icon() });
    expect(saved.statusCode).toBe(200);
    expect(
      bodyOf<AchievementsAdmin>(saved).achievements.find((item) => item.id === "weg")?.picture,
    ).toMatch(/icon\?v=\d+$/);
  });

  it("[ACH-06] saves an achievement without a trigger (also several), marks it in the list, hides it from guests and never unlocks it (story 6.5f)", async () => {
    const { ctx, admin, guest } = await setUp();
    const made: string[] = [];
    for (const title of ["Ohne eins", "Ohne zwei"]) {
      const created = await editor(
        ctx,
        admin,
        "POST",
        "",
        await request({ title, trigger: null, icon: await icon() }),
      );
      expect(created.statusCode).toBe(200);
      made.push(bodyOf<{ id: string }>(created).id);
    }
    const listed = (await editorList(ctx, admin)).achievements.filter((item) =>
      made.includes(item.id),
    );
    expect(listed).toHaveLength(2);
    for (const item of listed) {
      expect(item).toMatchObject({ trigger: null, triggerLabel: null, missing: false });
    }
    const row = ctx.database.sqlite
      .prepare(
        "SELECT trigger_kind AS kind, trigger_target AS target FROM achievements WHERE id = ?",
      )
      .get(made[0]) as { kind: string | null; target: string | null };
    expect(row).toEqual({ kind: null, target: null });
    // Guests do not see them, also not after the set they might have stood for is complete.
    await find(ctx, guest, "ring-1");
    await find(ctx, guest, "ring-2");
    expect((await achievements(ctx, guest)).map((item) => item.id)).toEqual(["collectibles:ringe"]);
    const stored = ctx.database.sqlite
      .prepare("SELECT achievement_id AS id FROM achievement_unlocks")
      .all() as { id: string }[];
    expect(stored.map((item) => item.id)).toEqual(["collectibles:ringe"]);
  });

  it("[ACH-06] an achievement can lose its trigger and get one again; the set is free meanwhile (story 6.5f)", async () => {
    const { ctx, admin, guest } = await setUp();
    const bare = await request({ trigger: null, icon: undefined });
    const cleared = await editor(ctx, admin, "PUT", "/collectibles%3Aringe", bare);
    expect(cleared.statusCode).toBe(200);
    const item = bodyOf<AchievementsAdmin>(cleared).achievements.find(
      (entry) => entry.id === "collectibles:ringe",
    );
    expect(item).toMatchObject({ trigger: null, triggerLabel: null, missing: false });
    expect(bodyOf<AchievementsAdmin>(cleared).triggers[0]?.takenBy).toBeNull();
    expect(await achievements(ctx, guest)).toEqual([]);
    await find(ctx, guest, "ring-1");
    await find(ctx, guest, "ring-2");
    expect(await achievements(ctx, guest)).toEqual([]);
    // With its trigger back the complete set unlocks it at the guest's next profile load.
    const back = await request({ icon: undefined });
    expect((await editor(ctx, admin, "PUT", "/collectibles%3Aringe", back)).statusCode).toBe(200);
    expect((await achievements(ctx, guest))[0]).toMatchObject({ id: "collectibles:ringe" });
    expect((await achievements(ctx, guest))[0]?.unlockedAt).not.toBeNull();
  });

  it("[ACH-06] the admin orders the achievements, and the guests' list follows the order; deleting one deletes its unlocks and frees the set", async () => {
    const { ctx, admin, guest } = await setUp();
    addVanished(ctx, 1);
    await find(ctx, guest, "ring-1");
    await find(ctx, guest, "ring-2");
    expect((await achievements(ctx, guest))[0]?.unlockedAt).not.toBeNull();
    const ids = (list: AchievementsAdmin) => list.achievements.map((item) => item.id);
    const ordered = await editor(ctx, admin, "PUT", "/order", {
      ids: ["weg", "collectibles:ringe"],
    });
    expect(ids(bodyOf<AchievementsAdmin>(ordered))).toEqual(["weg", "collectibles:ringe"]);
    for (const bad of [["weg"], ["weg", "weg"], ["weg", "anders"]]) {
      expect((await editor(ctx, admin, "PUT", "/order", { ids: bad })).statusCode).toBe(422);
    }
    const deleted = await editor(ctx, admin, "DELETE", "/collectibles%3Aringe");
    expect(ids(bodyOf<AchievementsAdmin>(deleted))).toEqual(["weg"]);
    const unlocks = ctx.database.sqlite
      .prepare("SELECT count(*) AS n FROM achievement_unlocks")
      .get() as { n: number };
    expect(unlocks.n).toBe(0);
    // The set is free again: a new achievement for it unlocks at the next look, with the finds still there.
    expect((await editorList(ctx, admin)).triggers[0]?.takenBy).toBeNull();
    expect((await editor(ctx, admin, "POST", "", await request())).statusCode).toBe(200);
    expect((await achievements(ctx, guest))[0]?.unlockedAt).not.toBeNull();
    const actions = ctx.event
      .auditEntries()
      .map((item) => item.action)
      .filter((action) => action.startsWith("achievement."));
    // The newest entry first.
    expect(actions).toEqual(["achievement.create", "achievement.delete", "achievement.order"]);
  });

  it("[ACH-06] only an admin may use the editor, within its limits, and an unknown achievement is 404", async () => {
    const { ctx, admin, guest } = await setUp();
    expect((await editor(ctx, guest, "POST", "", await request())).statusCode).toBe(403);
    expect((await editor(ctx, guest, "GET", "")).statusCode).toBe(403);
    expect((await editor(ctx, guest, "PUT", "/order", { ids: [] })).statusCode).toBe(403);
    expect((await editor(ctx, guest, "DELETE", "/collectibles%3Aringe")).statusCode).toBe(403);
    expect(
      (await editor(ctx, admin, "POST", "", await request({ title: "x".repeat(41) }))).statusCode,
    ).toBe(400);
    expect((await editor(ctx, admin, "POST", "", await request({ title: " " }))).statusCode).toBe(
      400,
    );
    expect(
      (await editor(ctx, admin, "POST", "", await request({ text: "x".repeat(201) }))).statusCode,
    ).toBe(400);
    expect(
      (await editor(ctx, admin, "POST", "", await request({ hint: "x".repeat(121) }))).statusCode,
    ).toBe(400);
    expect((await editor(ctx, admin, "POST", "", await request({ extra: 1 }))).statusCode).toBe(
      400,
    );
    expect((await editor(ctx, admin, "PUT", "/gibt-es-nicht", await request())).statusCode).toBe(
      404,
    );
    expect((await editor(ctx, admin, "DELETE", "/gibt-es-nicht")).statusCode).toBe(404);
  });

  it("[ACH-06] the achievements survive a new package while the set's id stays", async () => {
    const { ctx, admin, guest } = await setUp();
    await editor(
      ctx,
      admin,
      "PUT",
      "/collectibles%3Aringe",
      await request({ icon: undefined, hint: "Im Garten" }),
    );
    await upload(ctx, admin, buildTestWorld());
    expect((await achievements(ctx, guest))[0]?.hint).toBe("Im Garten");
  });
});

describe("the talks of a guest and the collectibles of a quest (QST-03, QST-06)", () => {
  let context: TestContext | undefined;
  afterEach(async () => {
    await context?.close();
    context = undefined;
  });

  const talk = (ctx: TestContext, headers: Headers, map: string, name: string) =>
    ctx.app.inject({ method: "POST", url: `/api/world/npcs/${map}/${name}/talk`, headers });
  const find = (ctx: TestContext, headers: Headers, map: string, object: string) =>
    ctx.app.inject({ method: "POST", url: `/api/world/collectibles/${map}/${object}`, headers });
  const world = async (ctx: TestContext, headers: Headers) =>
    bodyOf<PublicWorld>(await ctx.app.inject({ url: "/api/world", headers }));

  /** The groom's quest as the editor stores it (QST-01): the sexton starts it, the two rings are its first stage. */
  const ringQuest = {
    title: "Die Ringe",
    start: { map: "kirche", object: "kuester" },
    stages: [
      {
        name: "Ringe suchen",
        tasks: ["ring-1", "ring-2"].map((object) => ({
          kind: "collect" as const,
          map: "garten",
          object,
        })),
      },
    ],
    dialogues: [],
  };
  const createQuest = async (ctx: TestContext, admin: Headers, quest: object = ringQuest) => {
    const response = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world/quests",
      headers: admin,
      payload: quest,
    });
    expect(response.statusCode).toBe(200);
    return bodyOf<{ id: string }>(response).id;
  };

  /** A world, guest access on, one guest; the quest of the groom: the sexton starts it, the two rings follow. */
  async function setup(withQuest = true) {
    context = await createTestApp();
    const ctx = context;
    ctx.event.setSetting("platformOpen", true, "cli");
    const admin = await signIn(ctx, "boss", ["admin"]);
    await upload(ctx, admin, buildTestWorld());
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/guest-access",
      headers: admin,
      payload: { enabled: true },
    });
    const guest = await signIn(ctx, "gast", ["vip"]);
    if (withQuest) await createQuest(ctx, admin);
    return { ctx, admin, guest };
  }

  it("[QST-03] a talk is stored per account, repeating it is harmless, and only an NPC of the active world can be talked to", async () => {
    const { ctx, guest } = await setup(false);
    expect((await talk(ctx, guest, "kirche", "kuester")).statusCode).toBe(200);
    expect(bodyOf<TalkResponse>(await talk(ctx, guest, "kirche", "kuester"))).toEqual({
      shown: [],
      npcs: [],
      unlocked: [],
    });
    const rows = ctx.database.db.select().from(worldNpcTalks).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.lastTalkAt.getTime()).toBeGreaterThanOrEqual(
      rows[0]?.firstTalkAt.getTime() ?? 0,
    );
    expect((await talk(ctx, guest, "kirche", "gibt-es-nicht")).statusCode).toBe(404);
    // A collectible and a map object that is no NPC are not NPCs.
    expect((await talk(ctx, guest, "garten", "ring-1")).statusCode).toBe(404);
    expect((await talk(ctx, guest, "wiese", "kuester")).statusCode).toBe(404);
  });

  it("[QST-03] talking needs a signed-in guest and open guest access", async () => {
    const { ctx, admin, guest } = await setup(false);
    expect(
      (await ctx.app.inject({ method: "POST", url: "/api/world/npcs/kirche/kuester/talk" }))
        .statusCode,
    ).toBe(401);
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/guest-access",
      headers: admin,
      payload: { enabled: false },
    });
    expect((await talk(ctx, guest, "kirche", "kuester")).statusCode).toBe(403);
  });

  it("[QST-03] a talk survives a new world package while the NPC stays", async () => {
    const { ctx, admin, guest } = await setup(false);
    await talk(ctx, guest, "kirche", "kuester");
    await upload(ctx, admin, buildTestWorld());
    expect(ctx.database.db.select().from(worldNpcTalks).all()).toHaveLength(1);
  });

  it("[QST-06] the rings of a quest that is not started are hidden, cannot be picked up, and appear when the start talk is stored", async () => {
    const { ctx, guest } = await setup();
    const other = await signIn(ctx, "andere", ["vip"]);
    const rings = [
      { map: "garten", object: "ring-1" },
      { map: "garten", object: "ring-2" },
    ];
    expect((await world(ctx, guest)).hiddenCollectibles).toEqual(rings);
    expect((await find(ctx, guest, "garten", "ring-1")).statusCode).toBe(404);
    expect((await world(ctx, guest)).collected).toEqual([]);

    // A talk to another NPC starts nothing; the sexton's talk does, and the answer names what appeared.
    expect(
      bodyOf<{ shown: unknown[] }>(await talk(ctx, guest, "garten", "gaertner")).shown,
    ).toEqual([]);
    expect(bodyOf<{ shown: unknown[] }>(await talk(ctx, guest, "kirche", "kuester")).shown).toEqual(
      rings,
    );
    expect((await world(ctx, guest)).hiddenCollectibles).toEqual([]);
    expect(bodyOf<{ shown: unknown[] }>(await talk(ctx, guest, "kirche", "kuester")).shown).toEqual(
      [],
    );
    expect((await find(ctx, guest, "garten", "ring-1")).statusCode).toBe(200);

    // The start is per guest: another guest still has the rings hidden.
    expect((await world(ctx, other)).hiddenCollectibles).toEqual(rings);
    expect((await find(ctx, other, "garten", "ring-2")).statusCode).toBe(404);
  });

  it("[QST-06] a find made before the quest existed stays valid, and repeating it is harmless", async () => {
    const { ctx, admin, guest } = await setup(false);
    expect((await find(ctx, guest, "garten", "ring-1")).statusCode).toBe(200);
    await createQuest(ctx, admin);
    expect((await find(ctx, guest, "garten", "ring-1")).statusCode).toBe(200);
    expect((await world(ctx, guest)).collected).toEqual([{ map: "garten", object: "ring-1" }]);
  });

  it("[QST-06] the collectibles of a later stage are hidden until it is current, and appear silently", async () => {
    const { ctx, admin, guest } = await setup(false);
    await createQuest(ctx, admin, {
      ...ringQuest,
      start: null,
      stages: [
        { name: "", tasks: [{ kind: "collect", map: "garten", object: "ring-1" }] },
        { name: "", tasks: [{ kind: "collect", map: "garten", object: "ring-2" }] },
      ],
    });
    expect((await world(ctx, guest)).hiddenCollectibles).toEqual([
      { map: "garten", object: "ring-2" },
    ]);
    expect((await find(ctx, guest, "garten", "ring-2")).statusCode).toBe(404);
    expect((await find(ctx, guest, "garten", "ring-1")).statusCode).toBe(200);
    expect((await world(ctx, guest)).hiddenCollectibles).toEqual([]);
    expect((await find(ctx, guest, "garten", "ring-2")).statusCode).toBe(200);
  });

  it("[QST-02] the completion is stored when a find completes the quest, and stays after a reset of the set's finds", async () => {
    const { ctx, admin, guest } = await setup();
    await talk(ctx, guest, "kirche", "kuester");
    await find(ctx, guest, "garten", "ring-1");
    // The start talk stored the stage reached (decision 16), not a completion.
    expect(ctx.database.db.select().from(questProgress).all()).toMatchObject([
      { completedAt: null, stage: 1 },
    ]);
    await find(ctx, guest, "garten", "ring-2");
    const [stored] = ctx.database.db.select().from(questProgress).all();
    expect(stored?.completedAt).toBeInstanceOf(Date);
    // A reset in Sammelobjekte (MAP-26) gives the rings back but does not undo the quest: nothing is hidden again.
    const guestId = stored?.userId ?? 0;
    await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/world/collectibles/${String(guestId)}/ringe`,
      headers: admin,
    });
    expect((await world(ctx, guest)).collected).toEqual([]);
    expect((await world(ctx, guest)).hiddenCollectibles).toEqual([]);
    expect(ctx.database.db.select().from(questProgress).all()[0]?.completedAt).toEqual(
      stored?.completedAt,
    );
  });

  it("[QST-02] the completion is stored when a talk completes the quest", async () => {
    const { ctx, admin, guest } = await setup(false);
    await createQuest(ctx, admin, {
      ...ringQuest,
      start: null,
      stages: [{ name: "", tasks: [{ kind: "talk", map: "garten", object: "gaertner" }] }],
    });
    await talk(ctx, guest, "garten", "gaertner");
    expect(ctx.database.db.select().from(questProgress).all()[0]?.completedAt).toBeInstanceOf(Date);
  });

  /** Makes a dialogue of the figure `npcName` and answers its id. */
  const dialogueOf = async (ctx: TestContext, admin: Headers, npcName: string) =>
    bodyOf<{ id: string }>(
      await ctx.app.inject({
        method: "POST",
        url: "/api/admin/dialogues",
        headers: admin,
        payload: { npcName, lines: ["Hallo"], greeting: `Gruss von ${npcName}` },
      }),
    ).id;
  const npcOf = (body: PublicWorld, name: string) =>
    body.npcs.find((item) => item.map === "kirche" && item.name === name);

  it("[QST-04] the sexton shows the dialogue of the guest's stage, and a find or a talk that changes it says so in its answer", async () => {
    const { ctx, admin, guest } = await setup(false);
    const lost = await dialogueOf(ctx, admin, "Ringe verloren");
    const bring = await dialogueOf(ctx, admin, "Ringe bringen");
    const thanks = await dialogueOf(ctx, admin, "Danke");
    const kuester = { map: "kirche", object: "kuester" };
    await createQuest(ctx, admin, {
      ...ringQuest,
      stages: [
        ringQuest.stages[0],
        { name: "Zurückbringen", tasks: [{ kind: "talk", map: "kirche", object: "kuester" }] },
      ],
      dialogues: [
        { stage: 0, ...kuester, dialogue: lost },
        { stage: 2, ...kuester, dialogue: bring },
        { stage: 3, ...kuester, dialogue: thanks },
      ],
    });
    const actionOf = (body: PublicWorld) =>
      body.actions.find((item) => item.map === "kirche" && item.object === "kuester")?.action;

    // Not started: the dialogue of the state, with its figure name and greeting, instead of the sexton's own action.
    let body = await world(ctx, guest);
    expect(actionOf(body)).toEqual({ kind: "dialog", dialogId: lost });
    expect(npcOf(body, "kuester")).toMatchObject({
      title: "Ringe verloren",
      dialog: "Gruss von Ringe verloren",
    });

    // The start talk keeps the state's dialogue (stage 1 has no entry) and says which rings are shown now.
    const started = bodyOf<TalkResponse>(await talk(ctx, guest, "kirche", "kuester"));
    expect(started.shown).toEqual([
      { map: "garten", object: "ring-1" },
      { map: "garten", object: "ring-2" },
    ]);
    expect(started.npcs).toEqual([]);

    // The second ring completes stage 1: the sexton now asks for the rings, and the answer carries the new dialogue.
    expect(bodyOf<CollectResponse>(await find(ctx, guest, "garten", "ring-1")).npcs).toEqual([]);
    const second = bodyOf<CollectResponse>(await find(ctx, guest, "garten", "ring-2"));
    expect(second.npcs).toMatchObject([
      {
        map: "kirche",
        name: "kuester",
        action: { kind: "dialog", dialogId: bring },
        npc: { title: "Ringe bringen", dialog: "Gruss von Ringe bringen" },
      },
    ]);
    body = await world(ctx, guest);
    expect(actionOf(body)).toEqual({ kind: "dialog", dialogId: bring });
    expect(npcOf(body, "kuester")?.title).toBe("Ringe bringen");

    // Brought back: complete, and the last entry stays for good.
    const done = bodyOf<TalkResponse>(await talk(ctx, guest, "kirche", "kuester"));
    expect(done.npcs).toHaveLength(1);
    expect(done.npcs[0]?.action).toEqual({ kind: "dialog", dialogId: thanks });
    expect(actionOf(await world(ctx, guest))).toEqual({ kind: "dialog", dialogId: thanks });
    // Another guest is not affected (progress is per account).
    const other = await signIn(ctx, "zweiter", ["vip"]);
    expect(actionOf(await world(ctx, other))).toEqual({ kind: "dialog", dialogId: lost });
  });

  it("[QST-04] an entry 'normal action' gives the NPC its own action back, and the answer sends it as no assignment", async () => {
    const { ctx, admin, guest } = await setup(false);
    const quest = await dialogueOf(ctx, admin, "Aus der Quest");
    const kuester = { map: "kirche", object: "kuester" };
    await createQuest(ctx, admin, {
      title: "Zum Pfarrer",
      start: null,
      stages: [{ name: "", tasks: [{ kind: "talk", map: "garten", object: "gaertner" }] }],
      dialogues: [
        { stage: 1, ...kuester, dialogue: quest },
        { stage: 2, ...kuester, dialogue: null },
      ],
    });
    const actionOf = (body: PublicWorld) =>
      body.actions.find((item) => item.map === "kirche" && item.object === "kuester");
    expect(actionOf(await world(ctx, guest))?.action).toEqual({ kind: "dialog", dialogId: quest });
    const answer = bodyOf<TalkResponse>(await talk(ctx, guest, "garten", "gaertner"));
    // The sexton's own action is the map's preset (no assignment of the admin): the game drops its override.
    expect(answer.npcs).toMatchObject([{ map: "kirche", name: "kuester", action: null }]);
    expect(actionOf(await world(ctx, guest))).toBeUndefined();
  });

  it("[QST-02] the stage is stored when a find or a talk moves it on, and a quest reset deletes it (QST-07)", async () => {
    const { ctx, admin, guest } = await setup(false);
    const id = await createQuest(ctx, admin, {
      ...ringQuest,
      stages: [
        ringQuest.stages[0],
        { name: "", tasks: [{ kind: "talk", map: "kirche", object: "kuester" }] },
      ],
    });
    const rows = () => ctx.database.db.select().from(questProgress).all();
    await talk(ctx, guest, "kirche", "kuester");
    expect(rows()).toMatchObject([{ stage: 1, completedAt: null }]);
    await find(ctx, guest, "garten", "ring-1");
    await find(ctx, guest, "garten", "ring-2");
    expect(rows()).toMatchObject([{ stage: 2, completedAt: null }]);
    // The stored moment is the one the second stage became current at: the second find.
    expect(rows()[0]?.stageAt).toBeInstanceOf(Date);
    const userId = rows()[0]?.userId ?? 0;
    const reset = await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/world/quests/${id}/guests/${String(userId)}`,
      headers: admin,
    });
    expect(reset.statusCode).toBe(200);
    expect(rows()).toMatchObject([{ stage: null, stageAt: null, completedAt: null }]);
    expect(rows()[0]?.resetAt).toBeInstanceOf(Date);
  });

  it("[QST-02] a talk to the only NPC of a quest without a start completes it, whatever its dialogue entry says", async () => {
    const { ctx, admin, guest } = await setup(false);
    const kuester = { map: "kirche", object: "kuester" };
    await createQuest(ctx, admin, {
      title: "Den Küster grüssen",
      start: null,
      stages: [{ name: "", tasks: [{ kind: "talk", ...kuester }] }],
      dialogues: [{ stage: 2, ...kuester, dialogue: null }],
    });
    const answer = bodyOf<TalkResponse>(await talk(ctx, guest, "kirche", "kuester"));
    expect(answer).toEqual({ shown: [], npcs: [], unlocked: [] });
    expect(ctx.database.db.select().from(questProgress).all()[0]?.completedAt).toBeInstanceOf(Date);
  });

  /** The editor's request for an achievement unlocked by the quest `quest` (ACH-06). */
  const questAchievement = async (quest: string) => ({
    title: "Ringe gefunden",
    text: null,
    hint: null,
    trigger: { kind: "quest", target: quest },
    icon: (
      await sharp({ create: { width: 16, height: 16, channels: 4, background: "#e0a81c" } })
        .png()
        .toBuffer()
    ).toString("base64"),
  });
  const makeAchievement = async (ctx: TestContext, admin: Headers, quest: string) => {
    const response = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/achievements",
      headers: admin,
      payload: await questAchievement(quest),
    });
    expect(response.statusCode).toBe(200);
    return bodyOf<{ id: string }>(response).id;
  };
  const mine = async (ctx: TestContext, headers: Headers) =>
    bodyOf<AchievementsResponse>(await ctx.app.inject({ url: "/api/achievements", headers }))
      .achievements;

  it("[QST-05][ACH-02] the find that completes a quest unlocks its achievement once, a talk that completes it says so in its answer", async () => {
    const { ctx, admin, guest } = await setup(false);
    const rings = await createQuest(ctx, admin);
    const greeting = await createQuest(ctx, admin, {
      title: "Den Gärtner grüssen",
      start: null,
      stages: [{ name: "", tasks: [{ kind: "talk", map: "garten", object: "gaertner" }] }],
      dialogues: [],
    });
    const ringsAchievement = await makeAchievement(ctx, admin, rings);
    const greetingAchievement = await makeAchievement(ctx, admin, greeting);
    expect((await mine(ctx, guest)).map((item) => item.unlockedAt)).toEqual([null, null]);

    await talk(ctx, guest, "kirche", "kuester");
    const first = bodyOf<{ unlocked: { id: string }[] }>(
      await find(ctx, guest, "garten", "ring-1"),
    );
    expect(first.unlocked).toEqual([]);
    const last = bodyOf<{ unlocked: { id: string; title: string }[] }>(
      await find(ctx, guest, "garten", "ring-2"),
    );
    expect(last.unlocked).toMatchObject([{ id: ringsAchievement, title: "Ringe gefunden" }]);
    // Repeating the find unlocks nothing new.
    expect(
      bodyOf<{ unlocked: unknown[] }>(await find(ctx, guest, "garten", "ring-2")).unlocked,
    ).toEqual([]);

    const answer = bodyOf<TalkResponse>(await talk(ctx, guest, "garten", "gaertner"));
    expect(answer.unlocked).toMatchObject([{ id: greetingAchievement }]);
    expect(bodyOf<TalkResponse>(await talk(ctx, guest, "garten", "gaertner")).unlocked).toEqual([]);
    expect((await mine(ctx, guest)).every((item) => item.unlockedAt !== null)).toBe(true);
  });

  it("[QST-05][ACH-06] a quest is the trigger of at most one achievement, a deleted quest marks its achievement and hides it from guests", async () => {
    const { ctx, admin, guest } = await setup(false);
    const quest = await createQuest(ctx, admin);
    const id = await makeAchievement(ctx, admin, quest);
    const again = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/achievements",
      headers: admin,
      payload: await questAchievement(quest),
    });
    expect(again.statusCode).toBe(409);
    const unknown = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/achievements",
      headers: admin,
      payload: await questAchievement("no-such-quest"),
    });
    expect(unknown.statusCode).toBe(422);

    const list = bodyOf<AchievementsAdmin>(
      await ctx.app.inject({ url: "/api/admin/achievements", headers: admin }),
    );
    expect(list.achievements[0]).toMatchObject({
      trigger: { kind: "quest", target: quest },
      triggerLabel: "Die Ringe",
      missing: false,
    });
    expect(list.triggers.find((item) => item.kind === "quest")).toMatchObject({
      target: quest,
      takenBy: { id, title: "Ringe gefunden" },
    });
    expect(await mine(ctx, guest)).toHaveLength(1);

    await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/world/quests/${quest}`,
      headers: admin,
    });
    const after = bodyOf<AchievementsAdmin>(
      await ctx.app.inject({ url: "/api/admin/achievements", headers: admin }),
    );
    expect(after.achievements[0]).toMatchObject({ missing: true });
    expect(await mine(ctx, guest)).toEqual([]);
  });

  it("[QST-07][ACH-06] resetting a quest for a guest locks its achievement again, and the achievement of a set stays unlocked", async () => {
    const { ctx, admin, guest } = await setup(false);
    const quest = await createQuest(ctx, admin);
    const questUnlock = await makeAchievement(ctx, admin, quest);
    const set = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/achievements",
      headers: admin,
      payload: {
        ...(await questAchievement(quest)),
        title: "Alle Ringe",
        trigger: { kind: "collectibles", target: "ringe" },
      },
    });
    const setUnlock = bodyOf<{ id: string }>(set).id;
    await talk(ctx, guest, "kirche", "kuester");
    await find(ctx, guest, "garten", "ring-1");
    await find(ctx, guest, "garten", "ring-2");
    const unlocked = async () =>
      (await mine(ctx, guest)).filter((item) => item.unlockedAt !== null).map((item) => item.id);
    expect((await unlocked()).sort()).toEqual([questUnlock, setUnlock].sort());

    const userId = ctx.database.db.select().from(questProgress).all()[0]?.userId ?? 0;
    const reset = await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/world/quests/${quest}/guests/${String(userId)}`,
      headers: admin,
    });
    expect(reset.statusCode).toBe(200);
    // The reset deleted the rings' finds, but the achievement of the complete set is kept (decision 18).
    expect(await unlocked()).toEqual([setUnlock]);
  });

  it("[QST-06] a quest without a start hides nothing of its first stage", async () => {
    const { ctx, admin, guest } = await setup(false);
    await createQuest(ctx, admin, { ...ringQuest, start: null });
    expect((await world(ctx, guest)).hiddenCollectibles).toEqual([]);
    expect((await find(ctx, guest, "garten", "ring-1")).statusCode).toBe(200);
  });
});
