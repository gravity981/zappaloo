// The icons of the discovery log (QST-09, MAP-39, story 7.3g): upload, removal, the log and the guests' loading.
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import type {
  Discoveries,
  QuestRequest,
  QuestsAdmin,
  WorldCollectiblesAdmin,
} from "@zappaloo/shared";
import { createTestApp, signIn } from "../test-support.ts";
import type { TestContext } from "../test-support.ts";
import { buildTestWorld } from "../world/build.ts";

let context: TestContext | undefined;
afterEach(async () => {
  await context?.close();
  context = undefined;
});

type Headers = Record<string, string>;
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the caller names the body type
const bodyOf = <T>(response: { json: () => unknown }): T => response.json() as T;

const png = (side = 16) =>
  sharp({ create: { width: side, height: side, channels: 4, background: "#e0a81c" } })
    .png()
    .toBuffer();
const base64 = async (side = 16) => (await png(side)).toString("base64");

const importWorld = async (ctx: TestContext, admin: Headers) => {
  const imported = await ctx.app.inject({
    method: "POST",
    url: "/api/admin/world",
    headers: { ...admin, "content-type": "application/vnd.zappaloo.world" },
    payload: buildTestWorld(),
  });
  expect(imported.statusCode).toBe(200);
};

async function setup() {
  const ctx = await createTestApp();
  context = ctx;
  ctx.event.setSetting("platformOpen", true, "cli");
  const admin = await signIn(ctx, "boss", ["admin"]);
  await importWorld(ctx, admin);
  await ctx.app.inject({
    method: "PUT",
    url: "/api/admin/world/guest-access",
    headers: admin,
    payload: { enabled: true },
  });
  const guest = await signIn(ctx, "gast", ["vip"]);
  const created = await ctx.app.inject({
    method: "POST",
    url: "/api/admin/world/quests",
    headers: admin,
    payload: {
      title: "Suche",
      startHint: "",
      start: null,
      stages: [
        {
          name: "",
          hint: "",
          tasks: [{ kind: "collect", map: "garten", object: "ring-1" }],
        },
      ],
      dialogues: [],
    } satisfies QuestRequest,
  });
  const quest = bodyOf<{ id: string }>(created).id;
  return { ctx, admin, guest, quest };
}

const put = (ctx: TestContext, headers: Headers, path: string, icon: string) =>
  ctx.app.inject({ method: "PUT", url: `${path}/icon`, headers, payload: { icon } });
const del = (ctx: TestContext, headers: Headers, path: string) =>
  ctx.app.inject({ method: "DELETE", url: `${path}/icon`, headers });
const questPath = (id: string) => `/api/admin/world/quests/${id}`;
const SET = "/api/admin/world/collectible-sets/ringe";
const log = async (ctx: TestContext, headers: Headers) =>
  bodyOf<Discoveries>(await ctx.app.inject({ url: "/api/world/discoveries", headers }));
const findRing = (ctx: TestContext, headers: Headers) =>
  ctx.app.inject({ method: "POST", url: "/api/world/collectibles/garten/ring-1", headers });

describe("the icon of a quest (QST-09)", () => {
  it("[QST-09] is uploaded by the admin as a PNG, listed with a versioned address, replaced and removed, audited with the id only", async () => {
    const { ctx, admin, quest } = await setup();
    const none = bodyOf<QuestsAdmin>(
      await ctx.app.inject({ url: "/api/admin/world/quests", headers: admin }),
    );
    expect(none.quests[0]?.icon).toBeNull();

    const stored = await put(ctx, admin, questPath(quest), await base64());
    expect(stored.statusCode).toBe(200);
    const address = bodyOf<QuestsAdmin>(stored).quests[0]?.icon;
    expect(address).toMatch(new RegExp(`^/api/world/discovery-icons/quest/${quest}\\?v=\\d+$`));
    // A new icon is a new address (the version), so browsers do not keep the old picture.
    const replaced = await put(ctx, admin, questPath(quest), await base64(32));
    expect(replaced.statusCode).toBe(200);

    const removed = await del(ctx, admin, questPath(quest));
    expect(removed.statusCode).toBe(200);
    expect(bodyOf<QuestsAdmin>(removed).quests[0]?.icon).toBeNull();
    expect((await del(ctx, admin, questPath(quest))).statusCode).toBe(404);

    const audit = ctx.event
      .auditEntries()
      .filter((entry) => entry.action === "quest.icon")
      .map((entry) => entry.details);
    expect(audit).toEqual([{ quest, removed: true }, { quest }, { quest }]);
    expect(JSON.stringify(audit)).not.toContain("iVBOR");
  });

  it("[QST-09] refuses a file that is too large or not a PNG, a quest that does not exist, and everyone but an admin", async () => {
    const { ctx, admin, guest, quest } = await setup();
    expect((await put(ctx, admin, questPath(quest), await base64(129))).statusCode).toBe(413);
    const jpeg = await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#fff" },
    })
      .jpeg()
      .toBuffer();
    expect((await put(ctx, admin, questPath(quest), jpeg.toString("base64"))).statusCode).toBe(415);
    expect((await put(ctx, admin, questPath(quest), "###")).statusCode).toBe(422);
    const big = Buffer.alloc(100 * 1024 + 1).toString("base64");
    expect((await put(ctx, admin, questPath(quest), big)).statusCode).toBe(413);
    expect((await put(ctx, admin, questPath("nope"), await base64())).statusCode).toBe(404);
    expect((await put(ctx, guest, questPath(quest), await base64())).statusCode).toBe(403);
    expect((await del(ctx, guest, questPath(quest))).statusCode).toBe(403);
    expect(
      (await put(ctx, { ...admin, "x-csrf-token": "wrong" }, questPath(quest), await base64()))
        .statusCode,
    ).toBe(403);
    expect(ctx.event.auditEntries().filter((entry) => entry.action === "quest.icon")).toEqual([]);
  });

  it("[QST-09][GAME-59] the log gives the guest the address, the guest loads the PNG as uploaded, and the icon goes with a deleted quest", async () => {
    const { ctx, admin, guest, quest } = await setup();
    const bytes = await png(24);
    await put(ctx, admin, questPath(quest), bytes.toString("base64"));
    await findRing(ctx, guest);
    const entries = (await log(ctx, guest)).entries;
    const entry = entries.find((candidate) => candidate.kind === "quest");
    expect(entry?.icon).toMatch(/^\/api\/world\/discovery-icons\/quest\//);

    const loaded = await ctx.app.inject({ url: entry?.icon ?? "", headers: guest });
    expect(loaded.statusCode).toBe(200);
    expect(loaded.headers["content-type"]).toBe("image/png");
    expect(loaded.headers["cache-control"]).toContain("immutable");
    expect(loaded.rawPayload.equals(bytes)).toBe(true);
    expect((await ctx.app.inject({ url: entry?.icon ?? "" })).statusCode).toBe(401);

    await ctx.app.inject({ method: "DELETE", url: questPath(quest), headers: admin });
    expect(
      (await ctx.app.inject({ url: `/api/world/discovery-icons/quest/${quest}`, headers: guest }))
        .statusCode,
    ).toBe(404);
  });
});

describe("the icon of a collectible set (MAP-39)", () => {
  it("[MAP-39] is uploaded and removed by the admin per set, listed in the collectibles, audited with the set id only", async () => {
    const { ctx, admin } = await setup();
    const stored = await put(ctx, admin, SET, await base64());
    expect(stored.statusCode).toBe(200);
    const ringe = bodyOf<WorldCollectiblesAdmin>(stored).sets.find((set) => set.id === "ringe");
    expect(ringe?.logIcon).toMatch(/^\/api\/world\/discovery-icons\/set\/ringe\?v=\d+$/);
    // The set's own icon of the package is untouched.
    expect(ringe?.icon).not.toBe(ringe?.logIcon);

    const removed = await del(ctx, admin, SET);
    expect(
      bodyOf<WorldCollectiblesAdmin>(removed).sets.find((s) => s.id === "ringe")?.logIcon,
    ).toBeNull();
    const audit = ctx.event
      .auditEntries()
      .filter((entry) => entry.action === "collectible-set.icon")
      .map((entry) => entry.details);
    expect(audit).toEqual([{ set: "ringe", removed: true }, { set: "ringe" }]);
  });

  it("[MAP-39] refuses a file that is too large or not a PNG, a set the world does not have, and everyone but an admin", async () => {
    const { ctx, admin, guest } = await setup();
    expect((await put(ctx, admin, SET, await base64(200))).statusCode).toBe(413);
    expect(
      (await put(ctx, admin, SET, Buffer.from("GIF89a....").toString("base64"))).statusCode,
    ).toBe(415);
    expect(
      (await put(ctx, admin, "/api/admin/world/collectible-sets/unbekannt", await base64()))
        .statusCode,
    ).toBe(404);
    expect((await del(ctx, admin, SET)).statusCode).toBe(404);
    expect((await put(ctx, guest, SET, await base64())).statusCode).toBe(403);
  });

  it("[MAP-39][GAME-59] the log shows the set's icon to the guest, and it survives a new world package while the set's id stays", async () => {
    const { ctx, admin, guest } = await setup();
    const bytes = await png(20);
    await put(ctx, admin, SET, bytes.toString("base64"));
    await findRing(ctx, guest);
    const before = (await log(ctx, guest)).entries.find((entry) => entry.kind === "set");
    expect(before?.icon).toMatch(/^\/api\/world\/discovery-icons\/set\/ringe\?v=\d+$/);

    await importWorld(ctx, admin);
    const after = (await log(ctx, guest)).entries.find((entry) => entry.kind === "set");
    expect(after?.icon).toBe(before?.icon);
    const loaded = await ctx.app.inject({ url: after?.icon ?? "", headers: guest });
    expect(loaded.statusCode).toBe(200);
    expect(loaded.rawPayload.equals(bytes)).toBe(true);
  });
});

describe("the guests' loading of an icon (QST-09, MAP-39)", () => {
  it("[QST-09][MAP-39] is refused with 403 to a guest while the world's guest access is off, and an empty id is no address", async () => {
    const { ctx, admin, guest, quest } = await setup();
    await put(ctx, admin, questPath(quest), await base64(16));
    await put(ctx, admin, SET, await base64(16));
    const questIcon = `/api/world/discovery-icons/quest/${quest}`;
    const setIcon = "/api/world/discovery-icons/set/ringe";
    expect((await ctx.app.inject({ url: questIcon, headers: guest })).statusCode).toBe(200);
    expect((await ctx.app.inject({ url: setIcon, headers: guest })).statusCode).toBe(200);

    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/guest-access",
      headers: admin,
      payload: { enabled: false },
    });
    expect((await ctx.app.inject({ url: questIcon, headers: guest })).statusCode).toBe(403);
    expect((await ctx.app.inject({ url: setIcon, headers: guest })).statusCode).toBe(403);
    // The admin still sees the world (MAP-19).
    expect((await ctx.app.inject({ url: setIcon, headers: admin })).statusCode).toBe(200);

    expect(
      (await ctx.app.inject({ url: "/api/world/discovery-icons/set/", headers: admin })).statusCode,
    ).toBe(400);
  });
});
