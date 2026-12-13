// The page game world › Welt & Import (MAP-05, MAP-06, MAP-08, MAP-09; UX mock admin-world, variant "import").
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { initI18n } from "../i18n/i18n.ts";
import { anna, fakeBackend, hold, renderAt, user } from "../test/backend.tsx";

beforeAll(async () => {
  await initI18n();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const admin = { ...anna, id: 9, username: "lea", displayName: "Lea", roles: ["admin"] };
const asAdmin = () => ({ status: 200, body: { user: admin, csrfToken: "csrf-9" } });

const sommerfest = {
  importId: "imp-2",
  name: "Sommerfest",
  formatVersion: 4,
  importedAt: "2026-11-14T18:04:00.000Z",
  startMap: "kirche",
  tileWidth: 64,
  tileHeight: 32,
  figures: 2,
  maps: [
    { id: "garten", name: "Garten", clickable: 2, portals: 2 },
    { id: "kirche", name: "Kirche & Garten", clickable: 4, portals: 1 },
  ],
  hasDoor: true,
  warnings: [
    {
      file: "maps/kirche.json",
      object: "infotafel",
      code: "preset_missing",
      severity: "warning",
      detail: "the page p/geschichte does not exist",
    },
  ],
};
const previous = { name: "Erste Welt", importedAt: "2026-11-10T20:40:00.000Z" };

/** The file input of the card. */
function fileInput(): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error("no file input on the page");
  return input;
}

describe("game world › Welt & Import", () => {
  it("[MAP-05] shows the active world with its format, start map and maps with their counts", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": () => ({
        status: 200,
        body: { guestAccess: true, welcomeDialogue: null, active: sommerfest, previous: null },
      }),
    });
    renderAt("/admin/world");
    expect(await screen.findByText("Aktiv: Sommerfest")).toBeVisible();
    expect(
      screen.getByText(
        /Format 4 · Kachel 64 × 32 Pixel · 2 Figuren · importiert am .* · Startkarte: kirche/,
      ),
    ).toBeVisible();
    const kirche = screen.getByText("Kirche & Garten").closest("tr");
    expect(kirche).not.toBeNull();
    expect(within(kirche as HTMLElement).getByText("4")).toBeVisible();
    expect(within(kirche as HTMLElement).getByText("kirche")).toBeVisible();
    expect(within(kirche as HTMLElement).getByText("★")).toBeVisible();
    expect(screen.getByText("Karten (2)")).toBeVisible();
    // Without a previous world there is no way back.
    expect(screen.queryByRole("button", { name: "Zurückrollen" })).toBeNull();
  });

  it("[MAP-05] without a world the page says so and guests land on the website", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": () => ({
        status: 200,
        body: { guestAccess: false, welcomeDialogue: null, active: null, previous: null },
      }),
    });
    renderAt("/admin/world");
    expect(await screen.findByText("Keine Welt")).toBeVisible();
    expect(screen.getByText(/Noch keine Erlebniswelt importiert/)).toBeVisible();
    expect(screen.getByText("Welt importieren")).toBeVisible();
  });

  it("[MAP-08] the warnings of an accepted world stay listed with it", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": () => ({
        status: 200,
        body: { guestAccess: true, welcomeDialogue: null, active: sommerfest, previous: null },
      }),
    });
    renderAt("/admin/world");
    const warnings = await screen.findByText("Warnungen (1)");
    expect(warnings).toBeVisible();
    // The warnings come last, below the table of maps.
    const maps = screen.getByRole("table");
    expect(maps.compareDocumentPosition(warnings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      screen.getByText(
        "warning: maps/kirche.json › infotafel: the page p/geschichte does not exist",
      ),
    ).toBeVisible();
  });

  it("[MAP-06] a refused package lists every finding; the active world stays as it was", async () => {
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": () => ({
        status: 200,
        body: { guestAccess: true, welcomeDialogue: null, active: sommerfest, previous: null },
      }),
      "POST /api/admin/world": () => ({
        status: 422,
        body: {
          error: { code: "world_refused", message: "the package was refused" },
          findings: [
            {
              file: "maps/linde.json",
              object: "zum-garten",
              code: "map_reference",
              severity: "error",
              detail: "spawn tor not found in map kirche",
            },
            {
              file: "avatar/wedding-guest/Idle/rotations/south.png",
              code: "figure_frame",
              severity: "error",
              detail: "the frame is 32 × 32; the canvas is 48 × 48",
            },
          ],
        },
      }),
    });
    renderAt("/admin/world");
    await screen.findByText("Aktiv: Sommerfest");
    fireEvent.change(fileInput(), {
      target: { files: [new File(["x"], "welt.tar.gz", { type: "application/gzip" })] },
    });
    expect(await screen.findByText("Das Paket wurde abgelehnt")).toBeVisible();
    expect(
      screen.getByText("error: maps/linde.json › zum-garten: spawn tor not found in map kirche"),
    ).toBeVisible();
    expect(
      screen.getByText(
        "error: avatar/wedding-guest/Idle/rotations/south.png: the frame is 32 × 32; the canvas is 48 × 48",
      ),
    ).toBeVisible();
    expect(screen.getByText("Aktiv: Sommerfest")).toBeVisible();
    expect(calls.filter((call) => call.method === "POST")).toHaveLength(1);
  });

  it("[MAP-05] an accepted package is sent with the world's media type and shown at once", async () => {
    let active: typeof sommerfest | null = null;
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": () => ({
        status: 200,
        body: { guestAccess: true, welcomeDialogue: null, active, previous: null },
      }),
      "POST /api/admin/world": () => {
        active = sommerfest;
        return {
          status: 200,
          body: { guestAccess: true, welcomeDialogue: null, active, previous: null },
        };
      },
    });
    renderAt("/admin/world");
    await screen.findByText("Keine Welt");
    fireEvent.change(fileInput(), {
      target: { files: [new File(["x"], "welt.tar.gz", { type: "application/gzip" })] },
    });
    expect(await screen.findByText("Aktiv: Sommerfest")).toBeVisible();
    const post = calls.find((call) => call.method === "POST");
    expect(post?.contentType).toBe("application/vnd.zappaloo.world");
  });

  it("[MAP-09] the return to the previous world takes a second click", async () => {
    let active: typeof sommerfest = sommerfest;
    let before: typeof previous | null = previous;
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": () => ({
        status: 200,
        body: { guestAccess: true, welcomeDialogue: null, active, previous: before },
      }),
      "POST /api/admin/world/rollback": () => {
        active = { ...sommerfest, name: "Erste Welt", importId: "imp-1" };
        before = { name: "Sommerfest", importedAt: sommerfest.importedAt };
        return {
          status: 200,
          body: { guestAccess: true, welcomeDialogue: null, active, previous: before },
        };
      },
    });
    renderAt("/admin/world");
    await screen.findByText("Aktiv: Sommerfest");
    expect(screen.getByText(/Vorherige Welt: «Erste Welt»/)).toBeVisible();
    user.click(screen.getByRole("button", { name: "Zurückrollen" }));
    // The first click only asks.
    expect(await screen.findByRole("button", { name: "Ja, zurückrollen" })).toBeVisible();
    expect(calls.some((call) => call.method === "POST")).toBe(false);
    user.click(screen.getByRole("button", { name: "Abbrechen" }));
    expect(screen.queryByRole("button", { name: "Ja, zurückrollen" })).toBeNull();
    user.click(screen.getByRole("button", { name: "Zurückrollen" }));
    hold(await screen.findByRole("button", { name: "Ja, zurückrollen" }));
    expect(await screen.findByText("Aktiv: Erste Welt")).toBeVisible();
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "POST")).toHaveLength(1);
    });
  });
});

describe("game world › guest access (MAP-19)", () => {
  it("[MAP-19] the switch shows whether guests may enter, and flipping it is sent at once", async () => {
    let guestAccess = true;
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": () => ({
        status: 200,
        body: { guestAccess, welcomeDialogue: null, active: sommerfest, previous: null },
      }),
      "PUT /api/admin/world/guest-access": () => {
        guestAccess = false;
        return {
          status: 200,
          body: { guestAccess, welcomeDialogue: null, active: sommerfest, previous: null },
        };
      },
    });
    renderAt("/admin/world");
    const toggle = await screen.findByRole("switch", { name: "Gästezugang zur Erlebniswelt" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("Gäste können die Erlebniswelt betreten.")).toBeVisible();
    user.click(toggle);
    expect(
      await screen.findByText(
        "Gäste können die Erlebniswelt nicht öffnen; die aktive Welt bleibt erhalten.",
      ),
    ).toBeVisible();
    const put = calls.find((call) => call.method === "PUT");
    expect(put?.body).toEqual({ enabled: false });
    expect(put?.csrf).toBe("csrf-9");
    expect(screen.getByRole("switch", { name: "Gästezugang zur Erlebniswelt" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("[MAP-19] without a world there is no switch", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": () => ({
        status: 200,
        body: { guestAccess: false, welcomeDialogue: null, active: null, previous: null },
      }),
    });
    renderAt("/admin/world");
    await screen.findByText("Keine Welt");
    expect(screen.queryByRole("switch")).toBeNull();
  });
});

/** The website's content, whose page titles name the pages in the select. */
const site = {
  startMarkdown: "",
  pages: [
    {
      id: 1,
      slug: "anreise",
      title: "Anreise & Parkieren",
      markdown: "",
      inMore: true,
      position: 0,
      placeIds: [],
    },
  ],
  places: [],
  start: { heroImageId: null, heroAlt: null, countdown: true },
};

describe("game world › Objekte, NPCs & Portale (MAP-15)", () => {
  const objects = {
    maps: [
      {
        id: "kirche",
        name: "Kirche & Garten",
        clickables: [
          {
            name: "altar",
            label: "Programm",
            hidden: false,
            preset: { kind: "page", page: "programme" },
            missing: false,
          },
          {
            name: "pastor",
            hidden: false,
            preset: { kind: "dialog", dialogId: "pfarrer-keller" },
            missing: true,
          },
          { name: "osterei", hidden: true, missing: false },
        ],
        portals: [{ name: "zum-garten", targetMap: "garten", targetSpawn: "start" }],
      },
      { id: "garten", name: "Garten", clickables: [], portals: [] },
    ],
    startMap: "kirche",
    pages: ["programme", "rsvp", "profile", "p/anreise"],
    dialogues: [],
  };

  it("[MAP-15] lists each map's clickable objects with their preset, marks what is missing, and shows portals with their target and no action select", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": () => ({
        status: 200,
        body: { guestAccess: true, welcomeDialogue: null, active: sommerfest, previous: null },
      }),
      "GET /api/admin/world/objects": () => ({ status: 200, body: objects }),
      "GET /api/content": () => ({ status: 200, body: site }),
    });
    renderAt("/admin/world");
    user.click(await screen.findByRole("button", { name: "Objekte, NPCs & Portale" }));
    expect(await screen.findByText("Anklickbare Objekte (3)")).toBeVisible();
    // Objects, NPCs and portals are three cards of their own; a card without entries says so.
    expect(screen.getByRole("region", { name: "NPCs (0)" })).toBeVisible();
    expect(screen.getByText("Keine NPCs auf dieser Karte.")).toBeVisible();
    // The select shows the action that applies; the preset has its own column.
    const altar = screen.getByRole("combobox", { name: "Aktion von Programm" });
    expect(altar).toHaveValue("page:programme");
    expect(within(altar).getByRole("option", { name: "Seite: Programm" })).toBeVisible();
    expect(within(altar).getByRole("option", { name: "Seite: Anreise & Parkieren" })).toBeVisible();
    expect(within(altar).getByRole("option", { name: "– keine –" })).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "Vorgabe aus Tiled" })).toBeVisible();
    // A preset that points to nothing is marked; an easter egg is named as such.
    const row = screen.getByRole("combobox", { name: "Aktion von pastor" }).closest("tr");
    expect(row && within(row).getByText("fehlt")).toBeVisible();
    expect(screen.getByText("Easter Egg")).toBeVisible();
    expect(screen.getByText("Portale (1)")).toBeVisible();
    expect(screen.getByText("zum-garten")).toBeVisible();
    expect(screen.getByText("→ Garten · Spawn «start»")).toBeVisible();
    // The target of a portal is read-only (no select); its indicator is a checkbox like an object's.
    const portals = within(screen.getByRole("region", { name: "Portale (1)" }));
    expect(portals.queryByRole("combobox")).toBeNull();
    expect(
      portals.getByRole("checkbox", { name: "Randhinweis und Label von zum-garten zeigen" }),
    ).toBeChecked();
  });

  it("[MAP-15] picking an action saves it at once; the preset can be restored", async () => {
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": () => ({
        status: 200,
        body: { guestAccess: true, welcomeDialogue: null, active: sommerfest, previous: null },
      }),
      "GET /api/admin/world/objects": () => ({ status: 200, body: objects }),
      "GET /api/content": () => ({ status: 200, body: site }),
      "PUT /api/admin/world/objects/kirche/altar": () => ({ status: 200, body: objects }),
    });
    renderAt("/admin/world");
    user.click(await screen.findByRole("button", { name: "Objekte, NPCs & Portale" }));
    const altar = await screen.findByRole("combobox", { name: "Aktion von Programm" });
    fireEvent.change(altar, { target: { value: "page:p/anreise" } });
    expect(await screen.findByText("Gespeichert.")).toBeVisible();
    fireEvent.change(altar, { target: { value: "none" } });
    // Picking what the preset says (the programme) returns to the preset.
    fireEvent.change(altar, { target: { value: "page:programme" } });
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "PUT").map((call) => call.body)).toEqual([
        { action: { kind: "page", page: "p/anreise" } },
        { action: { kind: "none" } },
        { action: null },
      ]);
    });
    expect(calls.find((call) => call.method === "PUT")?.csrf).toBe("csrf-9");
  });

  it("[MAP-15] without a world, the tab says so", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": () => ({
        status: 200,
        body: { guestAccess: false, welcomeDialogue: null, active: null, previous: null },
      }),
      "GET /api/admin/world/objects": () => ({
        status: 200,
        body: { startMap: "", maps: [], pages: ["programme"], dialogues: [] },
      }),
    });
    renderAt("/admin/world");
    user.click(await screen.findByRole("button", { name: "Objekte, NPCs & Portale" }));
    expect(await screen.findByText(/Noch keine Welt importiert/)).toBeVisible();
  });
});

describe("game world › Objekte, NPCs & Portale › NPCs (MAP-21, GAME-37)", () => {
  const withNpcs = {
    maps: [
      {
        id: "kirche",
        name: "Kirche & Garten",
        clickables: [{ name: "altar", label: "Programm", hidden: false, missing: false }],
        npcs: [
          {
            name: "kuester",
            label: "Küster",
            preset: { kind: "page", page: "programme" },
            missing: false,
          },
          { name: "gaertner", missing: false },
        ],
        portals: [],
      },
      { id: "garten", name: "Garten", clickables: [], npcs: [], portals: [] },
    ],
    startMap: "kirche",
    pages: ["programme", "rsvp", "profile"],
    dialogues: [],
  };

  const open = async (extra: Record<string, () => { status: number; body: unknown }> = {}) => {
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": () => ({
        status: 200,
        body: { guestAccess: true, welcomeDialogue: null, active: sommerfest, previous: null },
      }),
      "GET /api/admin/world/objects": () => ({ status: 200, body: withNpcs }),
      "GET /api/content": () => ({ status: 200, body: site }),
      ...extra,
    });
    renderAt("/admin/world");
    user.click(await screen.findByRole("button", { name: "Objekte, NPCs & Portale" }));
    await screen.findByText("Anklickbare Objekte (1)");
    return calls;
  };

  it("[MAP-21] a map's NPCs are rows of a card of their own, with the same columns as an object: the action, the preset of the Tiled file and the indicator; they have no name or short dialog of their own", async () => {
    await open();
    const sexton = screen.getByRole("combobox", { name: "Aktion von Küster" }).closest("tr");
    expect(sexton).not.toBeNull();
    if (sexton === null) return;
    expect(
      within(screen.getByRole("region", { name: "NPCs (2)" })).getByText("kuester"),
    ).toBeVisible();
    expect(within(sexton).getByText("kuester")).toBeVisible();
    expect(within(sexton).getByRole("combobox")).toHaveValue("page:programme");
    // The third column is the preset of the Tiled file.
    expect(sexton.querySelectorAll("td")[2]).toHaveTextContent("Seite: Programm");
    expect(
      within(sexton).getByRole("checkbox", { name: "Randhinweis und Label von Küster zeigen" }),
    ).toBeChecked();
    // An NPC without a preset in Tiled is listed too; the object is in the other card, and nothing is marked "NPC".
    expect(screen.getByRole("combobox", { name: "Aktion von gaertner" })).toBeVisible();
    expect(
      within(screen.getByRole("region", { name: "Anklickbare Objekte (1)" })).getByRole(
        "combobox",
        {
          name: "Aktion von Programm",
        },
      ),
    ).toBeVisible();
    expect(screen.queryByText("NPC")).toBeNull();
    // The name and the greeting of a figure are those of its dialogue: there is nothing to type here.
    expect(screen.queryByLabelText(/Kurzer Dialog/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Speichern/ })).toBeNull();
    // The map without objects, NPCs and portals says so in each card.
    user.click(screen.getByRole("button", { name: "Garten" }));
    expect(screen.getByText("Keine anklickbaren Objekte auf dieser Karte.")).toBeVisible();
    expect(screen.getByText("Keine NPCs auf dieser Karte.")).toBeVisible();
    expect(screen.getByText("Keine Portale auf dieser Karte.")).toBeVisible();
  });

  it("[MAP-21][GAME-38] the action of an NPC is picked like an object's and saved at once; the preset can be restored", async () => {
    const calls = await open({
      "PUT /api/admin/world/objects/kirche/kuester": () => ({ status: 200, body: withNpcs }),
    });
    const select = screen.getByRole("combobox", { name: "Aktion von Küster" });
    fireEvent.change(select, { target: { value: "page:profile" } });
    expect(await screen.findByText("Gespeichert.")).toBeVisible();
    fireEvent.change(select, { target: { value: "page:programme" } });
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "PUT").map((call) => call.body)).toEqual([
        { action: { kind: "page", page: "profile" } },
        { action: null },
      ]);
    });
    expect(calls.find((call) => call.method === "PUT")?.csrf).toBe("csrf-9");
  });
});

describe("game world › Objekte, NPCs & Portale › indicator and label (GAME-26, GAME-41)", () => {
  const list = {
    maps: [
      {
        id: "kirche",
        name: "Kirche",
        clickables: [
          { name: "altar", label: "Programm", hidden: false, missing: false, showIndicator: true },
          { name: "glocke", hidden: false, missing: false, showIndicator: false },
        ],
        npcs: [{ name: "kuester", label: "Küster", missing: false, showIndicator: false }],
        portals: [{ name: "zum-garten", targetMap: "kirche", showIndicator: false }],
      },
    ],
    startMap: "kirche",
    pages: ["programme"],
    dialogues: [],
  };

  it("[GAME-41] each object, NPC and portal has a checkbox for its indicator and label, which shows what is set and saves at once", async () => {
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": () => ({
        status: 200,
        body: { guestAccess: true, welcomeDialogue: null, active: sommerfest, previous: null },
      }),
      "GET /api/admin/world/objects": () => ({ status: 200, body: list }),
      "GET /api/content": () => ({ status: 200, body: site }),
      "PUT /api/admin/world/objects/kirche/altar/indicator": () => ({ status: 200, body: list }),
      "PUT /api/admin/world/objects/kirche/kuester/indicator": () => ({ status: 200, body: list }),
      "PUT /api/admin/world/objects/kirche/zum-garten/indicator": () => ({
        status: 200,
        body: list,
      }),
    });
    renderAt("/admin/world");
    user.click(await screen.findByRole("button", { name: "Objekte, NPCs & Portale" }));
    const altar = await screen.findByRole("checkbox", {
      name: "Randhinweis und Label von Programm zeigen",
    });
    expect(altar).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Randhinweis und Label von glocke zeigen" }),
    ).not.toBeChecked();
    const sexton = screen.getByRole("checkbox", {
      name: "Randhinweis und Label von Küster zeigen",
    });
    expect(sexton).not.toBeChecked();
    // A portal has the same checkbox (story 6.4n).
    const portal = screen.getByRole("checkbox", {
      name: "Randhinweis und Label von zum-garten zeigen",
    });
    expect(portal).not.toBeChecked();
    user.click(altar);
    user.click(sexton);
    user.click(portal);
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "PUT").map((call) => call.body)).toEqual([
        { showIndicator: false },
        { showIndicator: true },
        { showIndicator: true },
      ]);
    });
  });
});

describe("game world › welcome dialogue (GAME-17)", () => {
  const dialogueList = {
    dialogues: [
      { id: "wirt", npcName: "Wirt", greeting: "", lines: 1, portrait: null, usedBy: [] },
      { id: "braut", npcName: "Braut", greeting: "", lines: 2, portrait: null, usedBy: [] },
    ],
  };

  it("[GAME-17] the admin picks the welcome dialogue from the dialogues, or none, and it is sent at once", async () => {
    let welcomeDialogue: string | null = null;
    const status = () => ({
      status: 200,
      body: { guestAccess: true, welcomeDialogue, active: sommerfest, previous: null },
    });
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world": status,
      "GET /api/admin/dialogues": () => ({ status: 200, body: dialogueList }),
      "PUT /api/admin/world/welcome-dialogue": () => {
        const put = calls.filter((call) => call.method === "PUT").at(-1);
        welcomeDialogue = (put?.body as { dialogue: string | null }).dialogue;
        return status();
      },
    });
    renderAt("/admin/world");
    const select = await screen.findByRole("combobox", { name: "Begrüssungsdialog" });
    expect(select).toHaveValue("");
    expect(within(select).getByRole("option", { name: "– keiner –" })).toBeVisible();
    fireEvent.change(select, { target: { value: "braut" } });
    await waitFor(() => {
      expect(screen.getByRole("combobox", { name: "Begrüssungsdialog" })).toHaveValue("braut");
    });
    const put = calls.find((call) => call.method === "PUT");
    expect(put?.body).toEqual({ dialogue: "braut" });
    expect(put?.csrf).toBe("csrf-9");
    fireEvent.change(screen.getByRole("combobox", { name: "Begrüssungsdialog" }), {
      target: { value: "" },
    });
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "PUT")).toHaveLength(2);
    });
    expect(calls.filter((call) => call.method === "PUT")[1]?.body).toEqual({ dialogue: null });
  });
});

describe("game world › Sammelobjekte", () => {
  const ringe = () => ({
    id: "ringe",
    label: "Ringe",
    packageLabel: "Ringe",
    title: null as string | null,
    hint: null as string | null,
    shown: true,
    total: 2,
    icon: "/api/world/w1/collectibles/ringe/icon.png",
    logIcon: null as string | null,
  });
  const overview = (guests: unknown[]) => ({
    status: 200,
    body: { sets: [ringe()], guests },
  });
  const anna2 = { userId: 4, displayName: "Anna Meier", found: { ringe: 2 } };

  it("[MAP-26] lists the guests with their finds per set and marks a complete set", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/collectibles": () => overview([anna2]),
    });
    renderAt("/admin/world");
    user.click(await screen.findByRole("button", { name: "Sammelobjekte" }));
    expect(await screen.findByText("Anna Meier")).toBeVisible();
    expect(screen.getByText(/2 \/ 2/)).toBeVisible();
    expect(screen.getByText("komplett")).toBeVisible();
  });

  it("[MAP-26] says so when nobody has found anything", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/collectibles": () => overview([]),
    });
    renderAt("/admin/world");
    user.click(await screen.findByRole("button", { name: "Sammelobjekte" }));
    expect(await screen.findByText("Noch hat niemand ein Sammelobjekt gefunden.")).toBeVisible();
  });

  it("[MAP-26] holding «zurücksetzen» resets the guest's finds of the set", async () => {
    const calls: string[] = [];
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/collectibles": () => overview([anna2]),
      "DELETE /api/admin/world/collectibles/4/ringe": () => {
        calls.push("reset");
        return overview([]);
      },
    });
    renderAt("/admin/world");
    user.click(await screen.findByRole("button", { name: "Sammelobjekte" }));
    user.click(await screen.findByRole("button", { name: "Ringe zurücksetzen" }));
    expect(calls).toEqual([]);
    hold(screen.getByRole("button", { name: "Ringe zurücksetzen" }));
    expect(await screen.findByText("Noch hat niemand ein Sammelobjekt gefunden.")).toBeVisible();
    expect(calls).toEqual(["reset"]);
  });

  it("[MAP-39] a set card has the icon upload: upload, replace and remove, and the finds table stays", async () => {
    const calls: string[] = [];
    const withIcon = { ...ringe(), logIcon: "/api/world/discovery-icons/set/ringe?v=7" };
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/collectibles": () => overview([anna2]),
      "PUT /api/admin/world/collectible-sets/ringe/icon": () => {
        calls.push("put");
        return { status: 200, body: { sets: [withIcon], guests: [anna2] } };
      },
      "DELETE /api/admin/world/collectible-sets/ringe/icon": () => {
        calls.push("delete");
        return overview([anna2]);
      },
    });
    renderAt("/admin/world");
    user.click(await screen.findByRole("button", { name: "Sammelobjekte" }));
    const card = await setCard("Ringe");
    expect(within(card).getByText("kein Bild")).toBeVisible();
    expect(within(card).getByText("Bild hochladen")).toBeVisible();
    fireEvent.change(within(card).getByLabelText("Icon von Ringe (PNG)"), {
      target: {
        files: [
          new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "icon.png", { type: "image/png" }),
        ],
      },
    });
    await waitFor(() => {
      expect(card.querySelector("img")).toHaveAttribute(
        "src",
        "/api/world/discovery-icons/set/ringe?v=7",
      );
    });
    expect(within(card).getByText("Bild ersetzen")).toBeVisible();
    user.click(within(card).getByRole("button", { name: "Entfernen" }));
    await waitFor(() => {
      expect(within(card).getByText("kein Bild")).toBeVisible();
    });
    expect(calls).toEqual(["put", "delete"]);
    expect(screen.getByText("Anna Meier")).toBeVisible();
  });

  it("[MAP-40][MAP-41][MAP-42] a set card has the title (placeholder: the package's label), the hint and the switch (on by default); one button saves all three", async () => {
    const backend = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/collectibles": () => overview([]),
      "PUT /api/admin/world/collectible-sets/ringe": () => ({
        status: 200,
        body: {
          sets: [
            {
              ...ringe(),
              label: "Eheringe",
              title: "Eheringe",
              hint: "Am Seeufer.",
              shown: false,
            },
          ],
          guests: [],
        },
      }),
    });
    renderAt("/admin/world");
    user.click(await screen.findByRole("button", { name: "Sammelobjekte" }));
    const card = await setCard("Ringe");
    expect(within(card).getByText("Im Weltpaket: Ringe")).toBeVisible();
    const title = within(card).getByLabelText("Titel");
    expect(title).toHaveAttribute("placeholder", "Ringe");
    expect(title).toHaveAttribute("maxlength", "60");
    expect(title).toHaveValue("");
    const hint = within(card).getByLabelText("Hinweis für Gäste");
    expect(hint.tagName).toBe("TEXTAREA");
    expect(hint).toHaveAttribute("maxlength", "200");
    expect(hint).toHaveAttribute("rows", "2");
    const toggle = within(card).getByRole("switch", { name: "In den Entdeckungen zeigen: Ringe" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    const save = within(card).getByRole("button", { name: "Speichern" });
    expect(save).toBeDisabled();

    fireEvent.change(title, { target: { value: "Eheringe" } });
    fireEvent.change(hint, { target: { value: "Am Seeufer." } });
    user.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(within(card).getByText(/Der Fund zeigt den Toast der Quest/)).toBeVisible();
    expect(save).toBeEnabled();
    user.click(save);
    expect(await within(card).findByText("Gespeichert.")).toBeVisible();
    expect(backend.filter((call) => call.method === "PUT")).toHaveLength(1);
    expect(backend.find((call) => call.method === "PUT")?.body).toEqual({
      title: "Eheringe",
      hint: "Am Seeufer.",
      shown: false,
    });
    expect(save).toBeDisabled();
  });

  it("[MAP-40] a failed save shows the error and keeps the entries", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/collectibles": () => overview([]),
      "PUT /api/admin/world/collectible-sets/ringe": () => ({
        status: 400,
        body: { error: "validation" },
      }),
    });
    renderAt("/admin/world");
    user.click(await screen.findByRole("button", { name: "Sammelobjekte" }));
    const card = await setCard("Ringe");
    fireEvent.change(within(card).getByLabelText("Titel"), { target: { value: "Eheringe" } });
    user.click(within(card).getByRole("button", { name: "Speichern" }));
    expect(await within(card).findByRole("alert")).toBeVisible();
    expect(within(card).getByLabelText("Titel")).toHaveValue("Eheringe");
    expect(within(card).getByRole("button", { name: "Speichern" })).toBeEnabled();
  });
});

/** The card of a set on the tab «Sammelobjekte». */
async function setCard(label: string): Promise<HTMLElement> {
  return await screen.findByRole("region", { name: label });
}
