// The dialogues of the game world (CNT-02, CNT-03, CNT-08, CNT-09; sw-architecture.md 6.2, 14.4): editing, the id made
// from the figure's name, the greeting, the use by objects (a preset in Tiled or the admin's assignment), deleting only
// what no object shows, the portrait it picks from the library (CNT-11), and what the guest reads. The test world's object "pastor" of the map "kirche" has the preset
// `dialog` with the contentId "pfarrer-keller".
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import type {
  DialogueDetail,
  DialogueGuest,
  DialoguesResponse,
  Portrait,
  WorldObjects,
} from "@zappaloo/shared";
import { auditLog, questStageDialogues, worldObjectActions } from "../database/schema.ts";
import { createTestApp, signIn } from "../test-support.ts";
import type { TestContext } from "../test-support.ts";
import { buildTestWorld } from "../world/build.ts";

let context: TestContext | undefined;
afterEach(async () => {
  await context?.close();
  context = undefined;
});

type Headers = Record<string, string>;

async function setup(withWorld = true) {
  const ctx = await createTestApp();
  context = ctx;
  ctx.event.setSetting("platformOpen", true, "cli");
  const admin = await signIn(ctx, "boss", ["admin"]);
  if (withWorld) {
    const imported = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world",
      headers: { ...admin, "content-type": "application/vnd.zappaloo.world" },
      payload: buildTestWorld(),
    });
    expect(imported.statusCode).toBe(200);
  }
  const guest = await signIn(ctx, "gast", ["vip"]);
  return { ctx, admin, guest };
}

const body = (changes: Record<string, unknown> = {}) => ({
  npcName: "Pfarrer Keller",
  greeting: "Grüss Gott!",
  lines: ["Grüss Gott! Schön, dass du da bist.", "Die Trauung beginnt um **14:00**."],
  ...changes,
});

const create = (ctx: TestContext, admin: Headers, payload: Record<string, unknown> = body()) =>
  ctx.app.inject({ method: "POST", url: "/api/admin/dialogues", headers: admin, payload });

const update = (ctx: TestContext, admin: Headers, id: string, payload: Record<string, unknown>) =>
  ctx.app.inject({ method: "PUT", url: `/api/admin/dialogues/${id}`, headers: admin, payload });

const remove = (ctx: TestContext, admin: Headers, id: string) =>
  ctx.app.inject({ method: "DELETE", url: `/api/admin/dialogues/${id}`, headers: admin });

const list = async (ctx: TestContext, admin: Headers) =>
  (await ctx.app.inject({ url: "/api/admin/dialogues", headers: admin })).json<DialoguesResponse>()
    .dialogues;

const worldObjects = async (ctx: TestContext, admin: Headers) =>
  (await ctx.app.inject({ url: "/api/admin/world/objects", headers: admin })).json<WorldObjects>();

describe("editing dialogues (CNT-02)", () => {
  it("[CNT-02][CNT-09] a dialogue is made with the figure's name, a greeting and lines in Markdown, and read back; its id comes from the name", async () => {
    const { ctx, admin } = await setup();
    const made = await create(ctx, admin);
    expect(made.statusCode).toBe(201);
    expect(made.json<DialogueDetail>()).toMatchObject({
      id: "pfarrer-keller",
      npcName: "Pfarrer Keller",
      greeting: "Grüss Gott!",
      lines: body().lines,
      portraitId: null,
    });
    const [item] = await list(ctx, admin);
    expect(item).toMatchObject({
      id: "pfarrer-keller",
      npcName: "Pfarrer Keller",
      greeting: "Grüss Gott!",
      lines: 2,
      portrait: null,
    });
    const read = await ctx.app.inject({
      url: "/api/admin/dialogues/pfarrer-keller",
      headers: admin,
    });
    expect(read.json<DialogueDetail>().lines).toEqual(body().lines);
  });

  it("[CNT-02][CNT-09] the name has 1–60 characters, the greeting at most 120 (and may be empty), there are 1–30 lines of at most 500 characters; the id is not needed, and a second figure of the same name gets -2", async () => {
    const { ctx, admin } = await setup();
    for (const bad of [
      { npcName: "   " },
      { npcName: "n".repeat(61) },
      { greeting: "g".repeat(121) },
      { lines: [] },
      { lines: Array.from({ length: 31 }, () => "x") },
      { lines: ["x".repeat(501)] },
      { lines: ["   "] },
    ]) {
      expect((await create(ctx, admin, body(bad))).statusCode, JSON.stringify(bad)).toBe(400);
    }
    const longest = await create(
      ctx,
      admin,
      body({ npcName: "x".repeat(60), greeting: "g".repeat(120), lines: ["x".repeat(500)] }),
    );
    expect(longest.statusCode).toBe(201);
    expect(longest.json<DialogueDetail>().id).toHaveLength(40);
    // Without a greeting there is no speech bubble: it is stored and read back as empty.
    const silent = await create(ctx, admin, body({ npcName: "Koch", greeting: "" }));
    expect(silent.json<DialogueDetail>()).toMatchObject({ id: "koch", greeting: "" });
    const first = await create(ctx, admin);
    const second = await create(ctx, admin);
    expect(first.json<DialogueDetail>().id).toBe("pfarrer-keller");
    expect(second.statusCode).toBe(201);
    expect(second.json<DialogueDetail>().id).toBe("pfarrer-keller-2");
  });

  it("[CNT-02] a dialogue is changed, and unknown ones are 404", async () => {
    const { ctx, admin } = await setup();
    await create(ctx, admin);
    const changed = await update(
      ctx,
      admin,
      "pfarrer-keller",
      body({ npcName: "Pfarrerin Keller", greeting: "", lines: ["Hallo!"] }),
    );
    expect(changed.statusCode).toBe(200);
    // The id stays, whatever the name is now (CNT-09).
    expect(changed.json<DialogueDetail>()).toMatchObject({
      id: "pfarrer-keller",
      npcName: "Pfarrerin Keller",
      greeting: "",
      lines: ["Hallo!"],
    });
    expect((await update(ctx, admin, "pfarrer-keller", body({ id: "Neu!" }))).statusCode).toBe(400);
    expect((await update(ctx, admin, "gibt-es-nicht", body())).statusCode).toBe(404);
    expect(
      (await ctx.app.inject({ url: "/api/admin/dialogues/gibt-es-nicht", headers: admin }))
        .statusCode,
    ).toBe(404);
  });

  it("[CNT-02] only admins edit dialogues, and every change is audited with ids only", async () => {
    const { ctx, admin, guest } = await setup();
    expect((await create(ctx, guest)).statusCode).toBe(403);
    expect((await ctx.app.inject({ url: "/api/admin/dialogues", headers: guest })).statusCode).toBe(
      403,
    );
    expect((await ctx.app.inject({ url: "/api/admin/dialogues" })).statusCode).toBe(401);
    await create(ctx, admin, body({ npcName: "Koch" }));
    await update(ctx, admin, "koch", body({ npcName: "Koch", greeting: "Servus" }));
    await remove(ctx, admin, "koch");
    const entries = ctx.database.db
      .select()
      .from(auditLog)
      .all()
      .filter((row) => row.action.startsWith("dialogue."));
    expect(entries.map((row) => row.action)).toEqual([
      "dialogue.create",
      "dialogue.update",
      "dialogue.delete",
    ]);
    const logged = entries.map((row) => row.details).join("");
    expect(logged).toContain("koch");
    expect(logged).not.toContain("Koch");
    expect(logged).not.toContain("Servus");
    expect(logged).not.toContain("Grüss");
  });
});

describe("dialogues and the objects that show them (CNT-03, GAME-06)", () => {
  it("[CNT-03] a dialogue shows which objects use it: by a Tiled preset or by the admin's assignment; the preset stops being missing", async () => {
    const { ctx, admin } = await setup();
    const before = (await worldObjects(ctx, admin)).maps
      .find((map) => map.id === "kirche")
      ?.clickables.find((item) => item.name === "pastor");
    expect(before?.missing).toBe(true);
    const made = await create(ctx, admin);
    expect(made.json<DialogueDetail>().usedBy).toEqual([
      {
        map: "kirche",
        mapName: expect.any(String) as string | null,
        object: "pastor",
        label: "Pfarrer",
      },
    ]);
    const after = await worldObjects(ctx, admin);
    expect(after.dialogues).toEqual(["pfarrer-keller"]);
    expect(
      after.maps
        .find((map) => map.id === "kirche")
        ?.clickables.find((item) => item.name === "pastor")?.missing,
    ).toBe(false);
    // The admin points another object to the dialogue; an assignment that replaces the preset removes the use.
    await create(ctx, admin, body({ npcName: "Koch" }));
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/objects/kirche/altar",
      headers: admin,
      payload: { action: { kind: "dialog", dialogId: "koch" } },
    });
    expect(
      (await list(ctx, admin)).find((item) => item.id === "koch")?.usedBy.map((use) => use.object),
    ).toEqual(["altar"]);
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/objects/kirche/pastor",
      headers: admin,
      payload: { action: { kind: "dialog", dialogId: "koch" } },
    });
    const used = await list(ctx, admin);
    expect(used.find((item) => item.id === "pfarrer-keller")?.usedBy).toEqual([]);
    expect(
      used
        .find((item) => item.id === "koch")
        ?.usedBy.map((use) => use.object)
        .sort(),
    ).toEqual(["altar", "pastor"]);
  });

  it("[CNT-09] the id never changes: renaming the figure keeps the id, the assignments and the preset that names it", async () => {
    const { ctx, admin } = await setup();
    await create(ctx, admin, body({ npcName: "Koch" }));
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/objects/kirche/altar",
      headers: admin,
      payload: { action: { kind: "dialog", dialogId: "koch" } },
    });
    expect((await update(ctx, admin, "koch", body({ npcName: "Küchenchef" }))).statusCode).toBe(
      200,
    );
    const altar = (await worldObjects(ctx, admin)).maps
      .find((map) => map.id === "kirche")
      ?.clickables.find((item) => item.name === "altar");
    expect(altar?.override).toEqual({ kind: "dialog", dialogId: "koch" });
    expect(altar?.missing).toBe(false);
    // The preset of "pastor" names pfarrer-keller: missing until a dialogue with that id exists, and it stays valid
    // when its figure is renamed.
    const preset = async () =>
      (await worldObjects(ctx, admin)).maps
        .find((map) => map.id === "kirche")
        ?.clickables.find((item) => item.name === "pastor")?.missing;
    expect(await preset()).toBe(true);
    await create(ctx, admin);
    expect(await preset()).toBe(false);
    await update(ctx, admin, "pfarrer-keller", body({ npcName: "Pfarrerin Keller" }));
    expect(await preset()).toBe(false);
  });

  it("[CNT-03] a dialogue that an object shows cannot be deleted, and the message names the objects; an unused one can", async () => {
    const { ctx, admin } = await setup();
    await create(ctx, admin);
    await create(ctx, admin, body({ npcName: "Koch" }));
    const refused = await remove(ctx, admin, "pfarrer-keller");
    expect(refused.statusCode).toBe(409);
    expect(refused.json<{ error: { code: string }; used: { object: string }[] }>()).toMatchObject({
      error: { code: "dialogue_in_use" },
      used: [{ object: "pastor" }],
    });
    expect((await list(ctx, admin)).map((item) => item.id)).toContain("pfarrer-keller");
    expect((await remove(ctx, admin, "koch")).statusCode).toBe(204);
    expect((await remove(ctx, admin, "koch")).statusCode).toBe(404);
  });
});

describe("the Kennung of a dialogue (CNT-12)", () => {
  const errorCode = (response: { json: () => unknown }) =>
    (response.json() as { error: { code: string } }).error.code;
  const pastor = async (ctx: TestContext, admin: Headers) =>
    (await worldObjects(ctx, admin)).maps
      .find((map) => map.id === "kirche")
      ?.clickables.find((item) => item.name === "pastor");

  it("[CNT-12] a dialogue is created with the admin's own Kennung; an invalid or a taken one is refused, so is a taken one when renaming", async () => {
    const { ctx, admin } = await setup();
    const made = await create(ctx, admin, body({ id: "pfarrer-trauung" }));
    expect(made.statusCode).toBe(201);
    expect(made.json<DialogueDetail>().id).toBe("pfarrer-trauung");
    for (const id of ["Pfarrer", "mit leerzeichen", "ä", "", "x".repeat(41)]) {
      expect((await create(ctx, admin, body({ id }))).statusCode).toBe(400);
    }
    const taken = await create(ctx, admin, body({ id: "pfarrer-trauung" }));
    expect(taken.statusCode).toBe(409);
    expect(errorCode(taken)).toBe("dialogue_id_taken");
    await create(ctx, admin, body({ npcName: "Koch" }));
    const clash = await update(ctx, admin, "koch", body({ id: "pfarrer-trauung" }));
    expect(clash.statusCode).toBe(409);
    expect(errorCode(clash)).toBe("dialogue_id_taken");
    expect((await list(ctx, admin)).map((item) => item.id)).toEqual(["koch", "pfarrer-trauung"]);
  });

  it("[CNT-12] a changed Kennung follows into the assignments and the quest stages, keeps the dialogue and is audited once with the old and the new one", async () => {
    const { ctx, admin } = await setup();
    await create(ctx, admin, body({ npcName: "Koch" }));
    await create(ctx, admin, body({ npcName: "Wirt" }));
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/objects/kirche/altar",
      headers: admin,
      payload: { action: { kind: "dialog", dialogId: "koch" } },
    });
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/objects/kirche/pastor",
      headers: admin,
      payload: { action: { kind: "dialog", dialogId: "wirt" } },
    });
    const quest = await ctx.app.inject({
      method: "POST",
      url: "/api/admin/world/quests",
      headers: admin,
      payload: {
        title: "Die verlorenen Ringe",
        start: { map: "kirche", object: "kuester" },
        stages: [{ name: "", tasks: [{ kind: "talk", map: "kirche", object: "kuester" }] }],
        dialogues: [{ stage: 0, map: "kirche", object: "kuester", dialogue: "koch" }],
      },
    });
    expect(quest.statusCode).toBe(200);
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/welcome-dialogue",
      headers: admin,
      payload: { dialogue: "koch" },
    });

    const renamed = await update(ctx, admin, "koch", body({ npcName: "Koch", id: "koch-trauung" }));
    expect(renamed.statusCode).toBe(200);
    expect(renamed.json<DialogueDetail>()).toMatchObject({ id: "koch-trauung", npcName: "Koch" });
    expect(
      renamed
        .json<DialogueDetail>()
        .usedBy.map((use) => use.object)
        .sort(),
    ).toEqual(["altar", "kuester"]);
    expect((await update(ctx, admin, "koch", body())).statusCode).toBe(404);

    const actions = ctx.database.db
      .select()
      .from(worldObjectActions)
      .all()
      .map((row) => JSON.parse(row.action) as unknown);
    expect(actions).toContainEqual({ kind: "dialog", dialogId: "koch-trauung" });
    expect(actions).toContainEqual({ kind: "dialog", dialogId: "wirt" });
    expect(actions).not.toContainEqual({ kind: "dialog", dialogId: "koch" });
    expect(ctx.database.db.select().from(questStageDialogues).all()).toMatchObject([
      { dialogueId: "koch-trauung" },
    ]);
    const altar = (await worldObjects(ctx, admin)).maps
      .find((map) => map.id === "kirche")
      ?.clickables.find((item) => item.name === "altar");
    expect(altar?.missing).toBe(false);
    const status = await ctx.app.inject({ url: "/api/admin/world", headers: admin });
    expect(status.json<{ welcomeDialogue: string | null }>().welcomeDialogue).toBe("koch-trauung");

    const entries = ctx.database.db
      .select()
      .from(auditLog)
      .all()
      .filter((row) => row.action === "dialogue.update");
    expect(entries).toHaveLength(1);
    expect(JSON.parse(entries[0]?.details ?? "{}")).toMatchObject({
      dialogue: "koch-trauung",
      previous: "koch",
    });
  });

  it("[CNT-12][MAP-08] a Tiled preset that names the old Kennung is listed in 'Verwendet von' and marked as missing after the change", async () => {
    const { ctx, admin } = await setup();
    await create(ctx, admin);
    expect((await pastor(ctx, admin))?.missing).toBe(false);
    expect((await list(ctx, admin))[0]?.usedBy.map((use) => use.object)).toEqual(["pastor"]);
    const renamed = await update(ctx, admin, "pfarrer-keller", body({ id: "pfarrer" }));
    expect(renamed.statusCode).toBe(200);
    // The preset still names pfarrer-keller: no longer listed, and marked like a preset of a missing dialogue.
    expect(renamed.json<DialogueDetail>().usedBy).toEqual([]);
    expect((await pastor(ctx, admin))?.missing).toBe(true);
  });
});

describe("the portrait a dialogue picks (CNT-08, CNT-11)", () => {
  const addPortrait = async (ctx: TestContext, admin: Headers, name: string) => {
    const bytes = await sharp({
      create: { width: 32, height: 32, channels: 3, background: "#369" },
    })
      .png()
      .toBuffer();
    const made = await ctx.app.inject({
      method: "POST",
      url: `/api/admin/portraits?name=${encodeURIComponent(name)}`,
      headers: { ...admin, "content-type": "image/png" },
      payload: bytes,
    });
    expect(made.statusCode).toBe(201);
    return { ...made.json<Portrait>(), bytes };
  };

  it("[CNT-11] a dialogue picks a portrait of the library or none; several dialogues can pick the same one, and the list names it", async () => {
    const { ctx, admin, guest } = await setup();
    const groom = await addPortrait(ctx, admin, "Bräutigam");
    const first = await create(ctx, admin, body({ portraitId: groom.id }));
    expect(first.statusCode).toBe(201);
    expect(first.json<DialogueDetail>().portraitId).toBe(groom.id);
    await create(ctx, admin, body({ npcName: "Koch", portraitId: groom.id }));
    await create(ctx, admin, body({ npcName: "Wirt" }));
    const items = await list(ctx, admin);
    expect(items.map((item) => [item.id, item.portrait])).toEqual([
      ["koch", { id: groom.id, name: "Bräutigam" }],
      ["pfarrer-keller", { id: groom.id, name: "Bräutigam" }],
      ["wirt", null],
    ]);
    // The guest reads the portrait's id and version, and the picture is the very bytes that were uploaded (CNT-08).
    const read = await ctx.app.inject({ url: "/api/dialogues/pfarrer-keller", headers: guest });
    expect(read.json<DialogueGuest>().portrait).toEqual({ id: groom.id, version: groom.version });
    const served = await ctx.app.inject({
      url: `/api/portraits/${String(groom.id)}/picture?v=${String(groom.version)}`,
      headers: guest,
    });
    expect(served.rawPayload.equals(groom.bytes)).toBe(true);
    // Changing the pick, or choosing none, takes effect at once.
    const none = await update(ctx, admin, "pfarrer-keller", body({ portraitId: null }));
    expect(none.json<DialogueDetail>().portraitId).toBeNull();
    const omitted = await update(ctx, admin, "koch", body({ npcName: "Koch" }));
    expect(omitted.json<DialogueDetail>().portraitId).toBeNull();
    expect(
      (await ctx.app.inject({ url: "/api/dialogues/koch", headers: guest })).json<DialogueGuest>()
        .portrait,
    ).toBeNull();
  });

  it("[CNT-11] a portrait that does not exist, or belongs to nobody, is refused; the choice is audited with ids only", async () => {
    const { ctx, admin } = await setup();
    const refused = await create(ctx, admin, body({ portraitId: 999 }));
    expect(refused.statusCode).toBe(422);
    expect(refused.json<{ error: { code: string } }>().error.code).toBe("portrait_not_found");
    const groom = await addPortrait(ctx, admin, "Bräutigam");
    await create(ctx, admin, body({ portraitId: groom.id }));
    expect((await update(ctx, admin, "pfarrer-keller", body({ portraitId: 999 }))).statusCode).toBe(
      422,
    );
    const logged = ctx.database.db
      .select()
      .from(auditLog)
      .all()
      .filter((row) => row.action === "dialogue.create")
      .map((row) => row.details)
      .join("");
    expect(logged).toContain(`"portrait":${String(groom.id)}`);
    expect(logged).not.toContain("Bräutigam");
  });
});

describe("what the game reads (CNT-02)", () => {
  it("[CNT-02] a signed-in guest reads the NPC and the lines of a dialogue; unknown ones are 404", async () => {
    const { ctx, admin, guest } = await setup();
    await create(ctx, admin);
    const read = await ctx.app.inject({ url: "/api/dialogues/pfarrer-keller", headers: guest });
    expect(read.statusCode).toBe(200);
    expect(read.json<DialogueGuest>()).toMatchObject({
      id: "pfarrer-keller",
      npcName: "Pfarrer Keller",
      lines: body().lines,
      portrait: null,
    });
    expect(JSON.stringify(read.json())).not.toContain("usedBy");
    expect(
      (await ctx.app.inject({ url: "/api/dialogues/gibt-es-nicht", headers: guest })).statusCode,
    ).toBe(404);
    expect((await ctx.app.inject({ url: "/api/dialogues/pfarrer-keller" })).statusCode).toBe(401);
  });

  it("[CNT-02] with guest access to the world switched off, a guest reads no dialogue", async () => {
    const { ctx, admin, guest } = await setup();
    await create(ctx, admin);
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/guest-access",
      headers: admin,
      payload: { enabled: false },
    });
    const refused = await ctx.app.inject({ url: "/api/dialogues/pfarrer-keller", headers: guest });
    expect(refused.statusCode).toBe(403);
    expect(
      (await ctx.app.inject({ url: "/api/dialogues/pfarrer-keller", headers: admin })).statusCode,
    ).toBe(200);
  });
});
