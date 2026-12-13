import { afterEach, describe, expect, it } from "vitest";
import type { QuestGuests, QuestRequest, QuestsAdmin } from "@zappaloo/shared";
import { QUEST_LIMITS } from "@zappaloo/shared";
import {
  auditLog,
  questProgress,
  questStages,
  questTasks,
  worldCollectibleFinds,
} from "../database/schema.ts";
import { createTestApp, signIn } from "../test-support.ts";
import type { TestContext } from "../test-support.ts";
import { buildTestWorld } from "../world/build.ts";

let context: TestContext | undefined;
afterEach(async () => {
  await context?.close();
  context = undefined;
});

type Headers = Record<string, string>;
// The JSON body of a response, typed by the caller.
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the caller names the body type
const bodyOf = <T>(response: { json: () => unknown }): T => response.json() as T;
const PATH = "/api/admin/world/quests";

/** A world with guest access, an admin and a guest. The test world: kirche › kuester, garten › gaertner, ring-1, ring-2. */
async function setup() {
  const ctx = await createTestApp();
  context = ctx;
  ctx.event.setSetting("platformOpen", true, "cli");
  const admin = await signIn(ctx, "boss", ["admin"]);
  const imported = await ctx.app.inject({
    method: "POST",
    url: "/api/admin/world",
    headers: { ...admin, "content-type": "application/vnd.zappaloo.world" },
    payload: buildTestWorld(),
  });
  expect(imported.statusCode).toBe(200);
  await ctx.app.inject({
    method: "PUT",
    url: "/api/admin/world/guest-access",
    headers: admin,
    payload: { enabled: true },
  });
  const guest = await signIn(ctx, "gast", ["vip"]);
  return { ctx, admin, guest };
}

const collect = (object: string) => ({ kind: "collect" as const, map: "garten", object });

/** The groom's quest of decision 6: the sexton starts it, stage 1 the rings, stage 2 back to the sexton. */
const rings = (changes: Partial<QuestRequest> = {}): QuestRequest => ({
  title: "Die verlorenen Ringe",
  startHint: "",
  start: { map: "kirche", object: "kuester" },
  stages: [
    { name: "Ringe suchen", hint: "", tasks: [collect("ring-1"), collect("ring-2")] },
    { name: "", hint: "", tasks: [{ kind: "talk", map: "kirche", object: "kuester" }] },
  ],
  dialogues: [],
  ...changes,
});

const create = (ctx: TestContext, admin: Headers, payload: object = rings()) =>
  ctx.app.inject({ method: "POST", url: PATH, headers: admin, payload });
const update = (ctx: TestContext, admin: Headers, id: string, payload: object) =>
  ctx.app.inject({ method: "PUT", url: `${PATH}/${id}`, headers: admin, payload });
const list = async (ctx: TestContext, admin: Headers) =>
  bodyOf<QuestsAdmin>(await ctx.app.inject({ url: PATH, headers: admin }));
const idOf = async (ctx: TestContext, admin: Headers, payload: object = rings()) => {
  const response = await create(ctx, admin, payload);
  expect(response.statusCode).toBe(200);
  return bodyOf<{ id: string }>(response).id;
};
const errorOf = (response: { json: () => unknown }) =>
  bodyOf<{ error: { code: string } }>(response).error.code;

describe("the quest editor (QST-01)", () => {
  it("[QST-01] the admin creates, edits, orders and deletes quests; guests cannot", async () => {
    const { ctx, admin, guest } = await setup();
    expect((await ctx.app.inject({ url: PATH, headers: guest })).statusCode).toBe(403);
    expect((await create(ctx, guest)).statusCode).toBe(403);

    const first = await idOf(ctx, admin);
    const second = await idOf(ctx, admin, {
      title: "Alle begrüssen",
      startHint: "",
      start: null,
      stages: [{ name: "", tasks: [{ kind: "talk", map: "garten", object: "gaertner" }] }],
      dialogues: [],
    });
    const quests = (await list(ctx, admin)).quests;
    expect(quests.map((quest) => quest.title)).toEqual(["Die verlorenen Ringe", "Alle begrüssen"]);
    expect(quests[0]).toMatchObject({
      id: first,
      start: { map: "kirche", object: "kuester", missing: false },
      stages: [
        {
          name: "Ringe suchen",
          tasks: [{ object: "ring-1", missing: false }, { object: "ring-2" }],
        },
        { name: null, tasks: [{ kind: "talk", object: "kuester" }] },
      ],
      missing: false,
      completed: 0,
    });

    const changed = await update(
      ctx,
      admin,
      first,
      rings({ title: "Ringe", startHint: "", start: null }),
    );
    expect(changed.statusCode).toBe(200);
    expect(bodyOf<QuestsAdmin>(changed).quests[0]).toMatchObject({ title: "Ringe", start: null });

    const ordered = await ctx.app.inject({
      method: "PUT",
      url: `${PATH}/order`,
      headers: admin,
      payload: { ids: [second, first] },
    });
    expect(bodyOf<QuestsAdmin>(ordered).quests.map((quest) => quest.id)).toEqual([second, first]);
    const partial = { ids: [second] };
    expect(
      (
        await ctx.app.inject({
          method: "PUT",
          url: `${PATH}/order`,
          headers: admin,
          payload: partial,
        })
      ).statusCode,
    ).toBe(422);

    const removed = await ctx.app.inject({
      method: "DELETE",
      url: `${PATH}/${second}`,
      headers: admin,
    });
    expect(bodyOf<QuestsAdmin>(removed).quests.map((quest) => quest.id)).toEqual([first]);
    expect(
      (await ctx.app.inject({ method: "DELETE", url: `${PATH}/${second}`, headers: admin }))
        .statusCode,
    ).toBe(404);

    // Audited with ids only: no title, no object names.
    const entries = ctx.database.db
      .select()
      .from(auditLog)
      .all()
      .filter((row) => row.action.startsWith("quest."));
    expect(entries.map((row) => [row.action, JSON.parse(row.details) as unknown])).toEqual([
      ["quest.create", { quest: first }],
      ["quest.create", { quest: second }],
      ["quest.update", { quest: first }],
      ["quest.order", { quests: [second, first] }],
      ["quest.delete", { quest: second }],
    ]);
  });

  it("[QST-01] a quest created after deletions goes last: its position follows the last one, not the number of quests (Q3)", async () => {
    const { ctx, admin } = await setup();
    // Talk tasks only: a collectible belongs to one quest, and the quests here need none.
    const talk = (title: string) =>
      rings({
        title,
        start: null,
        stages: [
          { name: "", hint: "", tasks: [{ kind: "talk", map: "kirche", object: "kuester" }] },
        ],
      });
    const ids: string[] = [];
    for (const title of ["A", "B", "C", "D"]) ids.push(await idOf(ctx, admin, talk(title)));
    // A and B go: C and D keep their positions 2 and 3, so the number of quests (2) is no place for E.
    for (const id of ids.slice(0, 2)) {
      await ctx.app.inject({ method: "DELETE", url: `${PATH}/${id}`, headers: admin });
    }
    await idOf(ctx, admin, talk("E"));
    expect((await list(ctx, admin)).quests.map((quest) => quest.title)).toEqual(["C", "D", "E"]);
  });

  it("[QST-01] the stage dialogues are stored per state and NPC, a dialogue or 'normal action'", async () => {
    const { ctx, admin } = await setup();
    const dialogue = bodyOf<{ id: string }>(
      await ctx.app.inject({
        method: "POST",
        url: "/api/admin/dialogues",
        headers: admin,
        payload: { npcName: "Küster", greeting: "", lines: ["Ich habe die Ringe verloren!"] },
      }),
    ).id;
    const dialogues = [
      { stage: 0, map: "kirche", object: "kuester", dialogue },
      { stage: 3, map: "kirche", object: "kuester", dialogue: null },
    ];
    const id = await idOf(ctx, admin, rings({ dialogues }));
    expect((await list(ctx, admin)).quests[0]?.dialogues).toEqual(dialogues);
    expect((await list(ctx, admin)).choices.dialogues).toEqual([
      { id: dialogue, npcName: "Küster" },
    ]);

    // A state the quest does not have, an unknown dialogue, a collectible as an NPC, an NPC twice in a state.
    const refuse = async (entries: unknown[], code: string) => {
      const response = await update(ctx, admin, id, rings({ dialogues: entries as never }));
      expect(errorOf(response)).toBe(code);
    };
    await refuse([{ stage: 4, map: "kirche", object: "kuester", dialogue }], "quest_invalid");
    await refuse(
      [{ stage: 1, map: "kirche", object: "kuester", dialogue: "gibt-es-nicht" }],
      "quest_dialogue_not_found",
    );
    await refuse(
      [{ stage: 1, map: "garten", object: "ring-1", dialogue }],
      "quest_object_not_found",
    );
    await refuse(
      [
        { stage: 1, map: "kirche", object: "kuester", dialogue },
        { stage: 1, map: "kirche", object: "kuester", dialogue: null },
      ],
      "quest_invalid",
    );
    // "nicht begonnen" exists only with a start.
    const noStart = await update(ctx, admin, id, rings({ start: null, dialogues }));
    expect(errorOf(noStart)).toBe("quest_invalid");
  });

  it("[QST-01] the choices say which NPCs show a dialogue as their normal action (Q4): an assignment in Objekte counts", async () => {
    const { ctx, admin } = await setup();
    const dialogue = bodyOf<{ id: string }>(
      await ctx.app.inject({
        method: "POST",
        url: "/api/admin/dialogues",
        headers: admin,
        payload: { npcName: "Küster", greeting: "", lines: ["Guten Tag"] },
      }),
    ).id;
    const shows = async () =>
      (await list(ctx, admin)).choices.maps.flatMap((map) =>
        map.npcs.map((npc) => [`${map.id}/${npc.name}`, npc.dialogue]),
      );
    expect(await shows()).toContainEqual(["kirche/kuester", false]);
    await ctx.app.inject({
      method: "PUT",
      url: "/api/admin/world/objects/kirche/kuester",
      headers: admin,
      payload: { action: { kind: "dialog", dialogId: dialogue } },
    });
    expect(await shows()).toContainEqual(["kirche/kuester", true]);
  });

  it("[QST-01] objects must be in the active world and of the task's kind, and a collectible is in one quest only", async () => {
    const { ctx, admin } = await setup();
    const refused = async (payload: QuestRequest, code: string) => {
      const response = await create(ctx, admin, payload);
      expect(errorOf(response)).toBe(code);
    };
    await refused(rings({ start: { map: "kirche", object: "nobody" } }), "quest_object_not_found");
    await refused(rings({ start: { map: "garten", object: "ring-1" } }), "quest_object_not_found");
    await refused(
      rings({
        stages: [
          { name: "", hint: "", tasks: [{ kind: "talk", map: "garten", object: "ring-1" }] },
        ],
      }),
      "quest_object_not_found",
    );
    await refused(
      rings({ stages: [{ name: "", hint: "", tasks: [collect("ring-1"), collect("ring-1")] }] }),
      "quest_invalid",
    );
    await refused(
      rings({
        stages: [
          { name: "", hint: "", tasks: [collect("ring-1")] },
          { name: "", hint: "", tasks: [collect("ring-1")] },
        ],
      }),
      "quest_collectible_taken",
    );
    await idOf(ctx, admin);
    const taken = await create(
      ctx,
      admin,
      rings({ start: null, stages: [{ name: "", hint: "", tasks: [collect("ring-2")] }] }),
    );
    expect(taken.statusCode).toBe(409);
    expect(errorOf(taken)).toBe("quest_collectible_taken");
    // A stage without a task, and an empty title, are refused by the schema.
    expect(
      (await create(ctx, admin, rings({ stages: [{ name: "", hint: "", tasks: [] }] }))).statusCode,
    ).toBe(400);
    expect((await create(ctx, admin, rings({ title: " " }))).statusCode).toBe(400);
  });

  it("[QST-10] the start hint is saved with the quest, trimmed, empty is none, at most 200 characters, and audited with the quest's id only", async () => {
    const { ctx, admin } = await setup();
    const id = await idOf(ctx, admin, rings({ startHint: "  Sprich mit dem Küster  " }));
    expect((await list(ctx, admin)).quests[0]).toMatchObject({
      id,
      startHint: "Sprich mit dem Küster",
    });

    expect((await update(ctx, admin, id, rings({ startHint: "x".repeat(200) }))).statusCode).toBe(
      200,
    );
    expect((await update(ctx, admin, id, rings({ startHint: "x".repeat(201) }))).statusCode).toBe(
      400,
    );
    expect((await list(ctx, admin)).quests[0]?.startHint).toBe("x".repeat(200));

    expect((await update(ctx, admin, id, rings({ startHint: " " }))).statusCode).toBe(200);
    expect((await list(ctx, admin)).quests[0]?.startHint).toBeNull();
    // A request without the field is no hint.
    const without = { ...rings(), startHint: undefined };
    expect((await update(ctx, admin, id, without)).statusCode).toBe(200);
    expect((await list(ctx, admin)).quests[0]?.startHint).toBeNull();

    const audit = ctx.event.auditEntries().filter((entry) => entry.action === "quest.update");
    expect(audit.length).toBeGreaterThan(0);
    expect(
      audit.every((entry) => JSON.stringify(entry.details) === JSON.stringify({ quest: id })),
    ).toBe(true);
  });

  it("[QST-01] the editor allows 20 quests, 10 stages and 20 tasks per stage", async () => {
    const { ctx, admin } = await setup();
    const talkStage = {
      name: "",
      tasks: [{ kind: "talk" as const, map: "garten", object: "gaertner" }],
    };
    const plain = { title: "Q", startHint: "", start: null, stages: [talkStage], dialogues: [] };
    for (let index = 0; index < QUEST_LIMITS.quests; index += 1) await idOf(ctx, admin, plain);
    const over = await create(ctx, admin, plain);
    expect(over.statusCode).toBe(422);
    expect(errorOf(over)).toBe("quest_limit");
    const id = (await list(ctx, admin)).quests[0]?.id ?? "";
    const stages = Array.from({ length: QUEST_LIMITS.stages + 1 }, () => talkStage);
    expect((await update(ctx, admin, id, { ...plain, stages })).statusCode).toBe(400);
    // The test world has only a few objects: 20 distinct unknown ones pass the schema (no 400) and are
    // refused for their objects (422), 21 are refused by the schema (400).
    const tasksOf = (count: number) =>
      Array.from({ length: count }, (_, index) => collect(`ring-${String(index + 1)}`));
    expect(QUEST_LIMITS.tasks).toBe(20);
    expect(
      (await update(ctx, admin, id, { ...plain, stages: [{ name: "", tasks: tasksOf(20) }] }))
        .statusCode,
    ).toBe(422);
    const tooManyTasks = tasksOf(QUEST_LIMITS.tasks + 1);
    expect(
      (await update(ctx, admin, id, { ...plain, stages: [{ name: "", tasks: tooManyTasks }] }))
        .statusCode,
    ).toBe(400);
  });

  it("[QST-01] a task whose object a new package dropped is marked, and the quest can still be saved unchanged", async () => {
    const { ctx, admin } = await setup();
    const one = (...objects: string[]) =>
      rings({ start: null, stages: [{ name: "", hint: "", tasks: objects.map(collect) }] });
    const id = await idOf(ctx, admin, one("ring-1"));
    // As if a new package had dropped ring-9: the stored task names an object the active world does not have.
    ctx.database.db
      .insert(questTasks)
      .values({
        eventId: "event1",
        questId: id,
        stage: 1,
        position: 1,
        kind: "collect",
        mapId: "garten",
        objectName: "ring-9",
      })
      .run();
    const marked = (await list(ctx, admin)).quests[0];
    expect(marked?.missing).toBe(true);
    expect(marked?.stages[0]?.tasks).toContainEqual({
      kind: "collect",
      map: "garten",
      object: "ring-9",
      missing: true,
    });
    expect((await update(ctx, admin, id, one("ring-1", "ring-9"))).statusCode).toBe(200);
    // A new task with an object the world does not have is refused.
    expect(errorOf(await update(ctx, admin, id, one("ring-1", "ring-8")))).toBe(
      "quest_object_not_found",
    );
  });
});

describe("the guests of a quest and its reset (QST-07)", () => {
  const talk = (ctx: TestContext, headers: Headers, map: string, name: string) =>
    ctx.app.inject({ method: "POST", url: `/api/world/npcs/${map}/${name}/talk`, headers });
  const find = (ctx: TestContext, headers: Headers, object: string) =>
    ctx.app.inject({ method: "POST", url: `/api/world/collectibles/garten/${object}`, headers });
  const guests = async (ctx: TestContext, admin: Headers, id: string) =>
    bodyOf<QuestGuests>(await ctx.app.inject({ url: `${PATH}/${id}/guests`, headers: admin }))
      .guests;
  const reset = (ctx: TestContext, admin: Headers, id: string, user: number) =>
    ctx.app.inject({
      method: "DELETE",
      url: `${PATH}/${id}/guests/${String(user)}`,
      headers: admin,
    });

  it("[QST-07] lists the guests with progress, the completed first, and counts the completions", async () => {
    const { ctx, admin, guest } = await setup();
    const other = await signIn(ctx, "andere", ["vip"]);
    await signIn(ctx, "niemand", ["vip"]);
    const id = await idOf(ctx, admin);
    expect(await guests(ctx, admin, id)).toEqual([]);

    await talk(ctx, other, "kirche", "kuester");
    await talk(ctx, guest, "kirche", "kuester");
    await find(ctx, guest, "ring-1");
    await find(ctx, guest, "ring-2");
    await talk(ctx, guest, "kirche", "kuester");
    const listed = await guests(ctx, admin, id);
    expect(listed.map((row) => [row.displayName, row.stage, row.complete])).toEqual([
      [expect.any(String), 3, true],
      [expect.any(String), 1, false],
    ]);
    expect(listed[1]).toMatchObject({ done: 0, total: 2 });
    expect((await list(ctx, admin)).quests[0]?.completed).toBe(1);
  });

  it("[QST-07] a reset deletes the finds of the quest's items and the completion, and earlier talks stop counting for this quest only", async () => {
    const { ctx, admin, guest } = await setup();
    const id = await idOf(ctx, admin);
    const greet = await idOf(ctx, admin, {
      title: "Begrüssen",
      startHint: "",
      start: null,
      stages: [{ name: "", tasks: [{ kind: "talk", map: "kirche", object: "kuester" }] }],
      dialogues: [],
    });
    await talk(ctx, guest, "kirche", "kuester");
    await find(ctx, guest, "ring-1");
    await find(ctx, guest, "ring-2");
    await talk(ctx, guest, "kirche", "kuester");
    const userId = (await guests(ctx, admin, id))[0]?.userId ?? 0;
    expect((await list(ctx, admin)).quests.map((quest) => quest.completed)).toEqual([1, 1]);

    const response = await reset(ctx, admin, id, userId);
    expect(response.statusCode).toBe(200);
    expect(ctx.database.db.select().from(worldCollectibleFinds).all()).toEqual([]);
    const [record] = ctx.database.db
      .select()
      .from(questProgress)
      .all()
      .filter((row) => row.questId === id);
    expect(record).toMatchObject({ completedAt: null, resetAt: expect.any(Date) as Date });
    // Not started again: the talks before the reset do not count, the rings are hidden again.
    const world = bodyOf<{ hiddenCollectibles: unknown[] }>(
      await ctx.app.inject({ url: "/api/world", headers: guest }),
    );
    expect(world.hiddenCollectibles).toHaveLength(2);
    expect(bodyOf<QuestGuests>(response).guests).toEqual([]);
    // The other quest keeps its completion and the talks.
    expect((await list(ctx, admin)).quests.map((quest) => quest.completed)).toEqual([0, 1]);
    expect((await guests(ctx, admin, greet))[0]).toMatchObject({ complete: true });

    const entry = ctx.database.db
      .select()
      .from(auditLog)
      .all()
      .find((row) => row.action === "quest.reset");
    expect(JSON.parse(entry?.details ?? "{}")).toEqual({ user: userId, quest: id });
  });

  it("[QST-07] the reset is for admins, and names an existing quest and guest", async () => {
    const { ctx, admin, guest } = await setup();
    const id = await idOf(ctx, admin);
    expect((await reset(ctx, guest, id, 1)).statusCode).toBe(403);
    expect((await reset(ctx, admin, "gibt-es-nicht", 1)).statusCode).toBe(404);
    expect(errorOf(await reset(ctx, admin, id, 9999))).toBe("user_not_found");
  });
});

describe("dialogues that a quest stage shows (QST-01, CNT-02)", () => {
  it("[QST-01][CNT-02] a dialogue a quest stage shows cannot be deleted, and 'Verwendet von' lists the quest", async () => {
    const { ctx, admin } = await setup();
    const dialogue = bodyOf<{ id: string }>(
      await ctx.app.inject({
        method: "POST",
        url: "/api/admin/dialogues",
        headers: admin,
        payload: { npcName: "Küster", greeting: "", lines: ["Danke!"] },
      }),
    ).id;
    const id = await idOf(
      ctx,
      admin,
      rings({ dialogues: [{ stage: 1, map: "kirche", object: "kuester", dialogue }] }),
    );
    const detail = bodyOf<{ usedBy: unknown[] }>(
      await ctx.app.inject({ url: `/api/admin/dialogues/${dialogue}`, headers: admin }),
    );
    const use = {
      map: "kirche",
      object: "kuester",
      quest: { id, title: "Die verlorenen Ringe", stage: 1, stages: 2, stageName: "Ringe suchen" },
    };
    expect(detail.usedBy).toEqual([expect.objectContaining(use)]);
    const refused = await ctx.app.inject({
      method: "DELETE",
      url: `/api/admin/dialogues/${dialogue}`,
      headers: admin,
    });
    expect(refused.statusCode).toBe(409);
    expect(bodyOf<{ used: unknown[] }>(refused).used).toEqual([expect.objectContaining(use)]);
  });
});

describe("the hint of a quest stage (QST-08)", () => {
  it("[QST-08] the hint is saved and answered per stage, an empty one is none, and it is audited with ids only", async () => {
    const { ctx, admin } = await setup();
    const hint = "Frag den Küster nach den Ringen.";
    const id = await idOf(
      ctx,
      admin,
      rings({
        stages: [
          { name: "Ringe suchen", hint: `  ${hint}  `, tasks: [collect("ring-1")] },
          { name: "", hint: "", tasks: [{ kind: "talk", map: "kirche", object: "kuester" }] },
        ],
      }),
    );
    expect((await list(ctx, admin)).quests[0]?.stages.map((stage) => stage.hint)).toEqual([
      hint,
      null,
    ]);
    const stored = ctx.database.db.select().from(questStages).all();
    expect(stored.map((row) => row.hint)).toEqual([hint, null]);

    // An update replaces it; a stage without the field has none.
    const changed = await update(ctx, admin, id, {
      ...rings(),
      stages: [
        { name: "", hint: "Neu", tasks: [collect("ring-1")] },
        { name: "", tasks: [{ kind: "talk", map: "kirche", object: "kuester" }] },
      ],
    });
    expect(changed.statusCode).toBe(200);
    expect(bodyOf<QuestsAdmin>(changed).quests[0]?.stages.map((stage) => stage.hint)).toEqual([
      "Neu",
      null,
    ]);

    // 200 characters pass, 201 are refused.
    const withHint = (text: string) => ({
      ...rings(),
      stages: [{ name: "", hint: text, tasks: [collect("ring-1")] }],
    });
    expect((await update(ctx, admin, id, withHint("x".repeat(200)))).statusCode).toBe(200);
    expect((await update(ctx, admin, id, withHint("x".repeat(201)))).statusCode).toBe(400);

    const audited = ctx.database.db
      .select()
      .from(auditLog)
      .all()
      .filter((row) => row.action.startsWith("quest."));
    expect(audited.every((row) => !row.details.includes("Küster"))).toBe(true);
    expect(JSON.parse(audited[0]?.details ?? "{}")).toEqual({ quest: id });
  });
});
