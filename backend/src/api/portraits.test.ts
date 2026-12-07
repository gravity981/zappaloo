// The portrait library of the game world (CNT-08, CNT-11; sw-architecture.md 6.2, 14.4): adding, renaming and replacing
// portraits, the picture checks, deleting only what no dialogue shows (the message names the dialogues), the picture a
// guest reads by the portrait's id, and the audit entries with ids only.
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import type { Portrait, PortraitsResponse } from "@zappaloo/shared";
import { auditLog } from "../database/schema.ts";
import { buildTestWorld } from "../world/build.ts";
import { createTestApp, signIn } from "../test-support.ts";
import type { TestContext } from "../test-support.ts";

let context: TestContext | undefined;
afterEach(async () => {
  await context?.close();
  context = undefined;
});

type Headers = Record<string, string>;

async function setup() {
  const ctx = await createTestApp();
  context = ctx;
  ctx.event.setSetting("platformOpen", true, "cli");
  const admin = await signIn(ctx, "boss", ["admin"]);
  const guest = await signIn(ctx, "gast", ["vip"]);
  return { ctx, admin, guest };
}

const picture = (width: number, height: number, format: "png" | "jpeg" = "png") =>
  sharp({ create: { width, height, channels: 3, background: "#369" } })
    [format]()
    .toBuffer();

const add = (ctx: TestContext, admin: Headers, name: string, bytes: Buffer, type = "image/png") =>
  ctx.app.inject({
    method: "POST",
    url: `/api/admin/portraits?name=${encodeURIComponent(name)}`,
    headers: { ...admin, "content-type": type },
    payload: bytes,
  });

const replace = (ctx: TestContext, admin: Headers, id: number, bytes: Buffer, type = "image/png") =>
  ctx.app.inject({
    method: "PUT",
    url: `/api/admin/portraits/${String(id)}/picture`,
    headers: { ...admin, "content-type": type },
    payload: bytes,
  });

const list = async (ctx: TestContext, admin: Headers) =>
  (await ctx.app.inject({ url: "/api/admin/portraits", headers: admin })).json<PortraitsResponse>()
    .portraits;

describe("the portrait library (CNT-11)", () => {
  it("[CNT-11] a portrait is added with a name and a picture, listed by name, renamed and removed", async () => {
    const { ctx, admin } = await setup();
    expect(await list(ctx, admin)).toEqual([]);
    const pastor = await add(ctx, admin, "Pfarrer", await picture(64, 64));
    expect(pastor.statusCode).toBe(201);
    expect(pastor.json<Portrait>()).toMatchObject({ name: "Pfarrer", usedBy: [] });
    await add(ctx, admin, "Bräutigam", await picture(32, 32));
    expect((await list(ctx, admin)).map((item) => item.name)).toEqual(["Bräutigam", "Pfarrer"]);
    const id = pastor.json<Portrait>().id;
    const renamed = await ctx.app.inject({
      method: "PUT",
      url: `/api/admin/portraits/${String(id)}`,
      headers: admin,
      payload: { name: "Pfarrer Keller" },
    });
    expect(renamed.json<Portrait>().name).toBe("Pfarrer Keller");
    const gone = await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/portraits/${String(id)}`,
      headers: admin,
    });
    expect(gone.statusCode).toBe(204);
    expect((await list(ctx, admin)).map((item) => item.name)).toEqual(["Bräutigam"]);
    expect(
      (
        await ctx.app.inject({
          method: "DELETE",
          url: `/api/admin/portraits/${String(id)}`,
          headers: admin,
        })
      ).statusCode,
    ).toBe(404);
  });

  it("[CNT-11] the name has 1–60 characters", async () => {
    const { ctx, admin } = await setup();
    const bytes = await picture(8, 8);
    expect((await add(ctx, admin, "", bytes)).statusCode).toBe(400);
    expect((await add(ctx, admin, "x".repeat(61), bytes)).statusCode).toBe(400);
    expect((await add(ctx, admin, "x".repeat(60), bytes)).statusCode).toBe(201);
    const made = (await list(ctx, admin))[0];
    const rename = (name: string) =>
      ctx.app.inject({
        method: "PUT",
        url: `/api/admin/portraits/${String(made?.id)}`,
        headers: admin,
        payload: { name },
      });
    expect((await rename("")).statusCode).toBe(400);
    expect((await rename("x".repeat(61))).statusCode).toBe(400);
  });

  it("[CNT-11] a portrait that a dialogue shows cannot be deleted, and the message names the dialogues; it can be once none shows it", async () => {
    const { ctx, admin } = await setup();
    const made = (await add(ctx, admin, "Pfarrer", await picture(8, 8))).json<Portrait>();
    const dialogue = (npcName: string) =>
      ctx.app.inject({
        method: "POST",
        url: "/api/admin/dialogues",
        headers: admin,
        payload: { npcName, greeting: "", lines: ["Hallo"], portraitId: made.id },
      });
    await dialogue("Pfarrer Keller");
    await dialogue("Hochzeitspfarrer");
    const url = `/api/admin/portraits/${String(made.id)}`;
    const refused = await ctx.app.inject({ method: "DELETE", url, headers: admin });
    expect(refused.statusCode).toBe(409);
    expect(
      refused.json<{ error: { code: string }; used: { id: string; npcName: string }[] }>(),
    ).toMatchObject({
      error: { code: "portrait_in_use" },
      used: [
        { id: "hochzeitspfarrer", npcName: "Hochzeitspfarrer" },
        { id: "pfarrer-keller", npcName: "Pfarrer Keller" },
      ],
    });
    expect((await list(ctx, admin))[0]?.usedBy.map((use) => use.id)).toEqual([
      "hochzeitspfarrer",
      "pfarrer-keller",
    ]);
    for (const id of ["hochzeitspfarrer", "pfarrer-keller"]) {
      await ctx.app.inject({
        method: "PUT",
        url: `/api/admin/dialogues/${id}`,
        headers: admin,
        payload: { npcName: id, greeting: "", lines: ["Hallo"], portraitId: null },
      });
    }
    expect((await ctx.app.inject({ method: "DELETE", url, headers: admin })).statusCode).toBe(204);
  });

  it("[CNT-08][CNT-11] a picture is kept as uploaded and a replaced one gets a new version", async () => {
    const { ctx, admin, guest } = await setup();
    const first = await picture(64, 64);
    const made = (await add(ctx, admin, "Pfarrer", first)).json<Portrait>();
    const served = await ctx.app.inject({
      url: `/api/portraits/${String(made.id)}/picture?v=${String(made.version)}`,
      headers: guest,
    });
    expect(served.statusCode).toBe(200);
    expect(served.headers["content-type"]).toBe("image/png");
    expect(served.headers["x-content-type-options"]).toBe("nosniff");
    expect(served.rawPayload.equals(first)).toBe(true);
    // The version is the time of the last change, so make sure a replacement is a later one.
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await picture(40, 40, "jpeg");
    const replaced = await replace(ctx, admin, made.id, second, "image/jpeg");
    expect(replaced.statusCode).toBe(200);
    expect(replaced.json<Portrait>().version).toBeGreaterThan(made.version);
    const again = await ctx.app.inject({
      url: `/api/portraits/${String(made.id)}/picture`,
      headers: guest,
    });
    expect(again.headers["content-type"]).toBe("image/jpeg");
    expect(again.rawPayload.equals(second)).toBe(true);
    // Without a version the browser asks again; with the version it keeps the picture for a year.
    expect(again.headers["cache-control"]).toBe("private, no-cache");
    expect(served.headers["cache-control"]).toBe("private, max-age=31536000, immutable");
    expect(
      (await ctx.app.inject({ url: "/api/portraits/999/picture", headers: guest })).statusCode,
    ).toBe(404);
  });

  it("[CNT-08][CNT-11] only JPEG, PNG and WebP of at most 1 MB and 512 pixels per side are accepted", async () => {
    const { ctx, admin } = await setup();
    expect(
      (await add(ctx, admin, "a", await picture(512, 512, "jpeg"), "image/jpeg")).statusCode,
    ).toBe(201);
    expect((await add(ctx, admin, "b", await picture(513, 100))).statusCode).toBe(413);
    expect((await add(ctx, admin, "c", await picture(100, 513))).statusCode).toBe(413);
    expect((await add(ctx, admin, "d", Buffer.alloc(1024 * 1024 + 1, 1))).statusCode).toBe(413);
    expect((await add(ctx, admin, "e", Buffer.from("hallo"))).statusCode).toBe(415);
    const damaged = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from("kaputt"),
    ]);
    expect((await add(ctx, admin, "f", damaged)).statusCode).toBe(422);
    // Nothing of the refused uploads was kept; replacing is checked the same way, and an unknown portrait is a 404.
    const kept = await list(ctx, admin);
    expect(kept.map((item) => item.name)).toEqual(["a"]);
    const id = kept[0]?.id ?? 0;
    expect((await replace(ctx, admin, id, Buffer.from("hallo"))).statusCode).toBe(415);
    expect((await replace(ctx, admin, id, await picture(600, 8))).statusCode).toBe(413);
    expect((await replace(ctx, admin, 999, await picture(8, 8))).statusCode).toBe(404);
  });

  it("[CNT-11] a guest gets no portrait while guest access to the world is off (403); an admin still gets it", async () => {
    const { ctx, admin, guest } = await setup();
    await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world",
      headers: { ...admin, "content-type": "application/vnd.zappaloo.world" },
      payload: buildTestWorld(),
    });
    const setAccess = (enabled: boolean) =>
      ctx.app.inject({
        method: "PUT",
        url: "/api/admin/world/guest-access",
        headers: admin,
        payload: { enabled },
      });
    expect((await setAccess(true)).statusCode).toBe(200);
    const made = (await add(ctx, admin, "Pfarrer", await picture(8, 8))).json<Portrait>();
    const url = `/api/portraits/${String(made.id)}/picture`;
    expect((await ctx.app.inject({ url, headers: guest })).statusCode).toBe(200);
    expect((await setAccess(false)).statusCode).toBe(200);
    expect((await ctx.app.inject({ url, headers: guest })).statusCode).toBe(403);
    expect((await ctx.app.inject({ url, headers: admin })).statusCode).toBe(200);
  });

  it("[CNT-11] only admins keep the portraits, a guest needs world access to read a picture, and every change is audited with ids only", async () => {
    const { ctx, admin, guest } = await setup();
    const bytes = await picture(8, 8);
    expect((await add(ctx, guest, "x", bytes)).statusCode).toBe(403);
    expect((await ctx.app.inject({ url: "/api/admin/portraits", headers: guest })).statusCode).toBe(
      403,
    );
    expect((await ctx.app.inject({ url: "/api/admin/portraits" })).statusCode).toBe(401);
    const made = (await add(ctx, admin, "Geheimname", bytes)).json<Portrait>();
    expect(
      (await ctx.app.inject({ url: `/api/portraits/${String(made.id)}/picture` })).statusCode,
    ).toBe(401);
    await ctx.app.inject({
      method: "PUT",
      url: `/api/admin/portraits/${String(made.id)}`,
      headers: admin,
      payload: { name: "Neuer Name" },
    });
    await replace(ctx, admin, made.id, bytes);
    await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/portraits/${String(made.id)}`,
      headers: admin,
    });
    const entries = ctx.database.db
      .select()
      .from(auditLog)
      .all()
      .filter((row) => row.action.startsWith("portrait."));
    expect(entries.map((row) => row.action)).toEqual([
      "portrait.create",
      "portrait.update",
      "portrait.picture",
      "portrait.delete",
    ]);
    const logged = entries.map((row) => row.details).join("");
    expect(logged).toContain(`"portrait":${String(made.id)}`);
    expect(logged).not.toContain("Geheimname");
    expect(logged).not.toContain("Neuer Name");
  });
});
