// Erlebniswelt › Quests (QST-01, QST-07; UX mock admin-world, variants "Quests", "Neue Quest", "Quest bearbeiten").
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

const choices = {
  maps: [
    {
      id: "kirche",
      name: "Kirche",
      npcs: [
        { name: "braeutigam", label: null, dialogue: false },
        { name: "pfarrer", label: null, dialogue: false },
      ],
      collectibles: [],
    },
    {
      id: "garten",
      name: "Garten",
      npcs: [],
      collectibles: [
        { name: "ring-a", set: "ringe", setLabel: "Eheringe" },
        { name: "ring-b", set: "ringe", setLabel: "Eheringe" },
        { name: "muschel", set: "muscheln", setLabel: "Muscheln" },
      ],
    },
  ],
  dialogues: [
    { id: "verloren", npcName: "Bräutigam" },
    { id: "danke", npcName: "Bräutigam" },
  ],
};

const rings = {
  id: "q1",
  title: "Die verlorenen Ringe",
  startHint: null,
  start: { map: "kirche", object: "braeutigam", missing: false },
  stages: [
    {
      name: "Ringe suchen",
      hint: "Schau im Garten nach.",
      tasks: [
        { kind: "collect", map: "garten", object: "ring-a", missing: false },
        { kind: "collect", map: "garten", object: "ring-x", missing: true },
      ],
    },
    {
      name: null,
      hint: null,
      tasks: [{ kind: "talk", map: "kirche", object: "braeutigam", missing: false }],
    },
  ],
  dialogues: [
    { stage: 0, map: "kirche", object: "braeutigam", dialogue: "verloren" },
    { stage: 3, map: "kirche", object: "braeutigam", dialogue: "danke" },
  ],
  missing: true,
  icon: null,
  completed: 12,
};
const greet = {
  id: "q2",
  title: "Alle begrüssen",
  startHint: null,
  start: null,
  stages: [
    {
      name: null,
      hint: null,
      tasks: [{ kind: "talk", map: "kirche", object: "pfarrer", missing: false }],
    },
  ],
  dialogues: [],
  missing: false,
  icon: null,
  completed: 1,
};
const list = (quests: unknown[]) => () => ({ status: 200, body: { quests, choices } });

async function openQuests() {
  renderAt("/admin/world");
  user.click(await screen.findByRole("button", { name: "Quests" }));
}

describe("game world › Quests (QST-01)", () => {
  it("[QST-01] lists the quests in order with start, stages, completions and a missing object; ↑ sends the new order", async () => {
    const backend = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/quests": list([rings, greet]),
      "PUT /api/admin/world/quests/order": list([greet, rings]),
    });
    await openQuests();
    expect(await screen.findByText("Quests (2)")).toBeVisible();
    const first = screen.getByRole("button", { name: "Quest Die verlorenen Ringe bearbeiten" });
    expect(within(first).getByText("Aufgabe fehlt im Paket")).toBeVisible();
    expect(
      within(first).getByText(
        "Beginn: Kirche › braeutigam · 2 Stufen · von 12 Gästen abgeschlossen",
      ),
    ).toBeVisible();
    expect(screen.getByText("Sofort aktiv · 1 Stufe · von 1 Gast abgeschlossen")).toBeVisible();
    expect(screen.getByRole("button", { name: "Die verlorenen Ringe nach oben" })).toBeDisabled();
    user.click(screen.getByRole("button", { name: "Alle begrüssen nach oben" }));
    await waitFor(() => {
      expect(backend.find((call) => call.method === "PUT")?.body).toEqual({ ids: ["q2", "q1"] });
    });
  });

  it("[QST-01] says so when there is no quest yet", async () => {
    fakeBackend({ "GET /api/session": asAdmin, "GET /api/admin/world/quests": list([]) });
    await openQuests();
    expect(await screen.findByText(/^Noch keine Quest\./)).toBeVisible();
  });

  it("[QST-01][QST-08][MAP-40] a new quest gets a start talk, a stage with tasks and a dialogue per state; a collectible of another quest is not offered, and the others show their set by its title", async () => {
    const backend = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/quests": list([rings]),
      "POST /api/admin/world/quests": () => ({
        status: 200,
        body: { id: "q3", quests: [rings, { ...greet, id: "q3", title: "Muschelsuche" }], choices },
      }),
    });
    await openQuests();
    user.click(await screen.findByRole("button", { name: "+ Quest" }));
    expect(await screen.findByRole("heading", { name: "Neue Quest" })).toBeVisible();
    user.type(screen.getByLabelText(/^Titel/), "Muschelsuche");
    user.click(screen.getByRole("button", { name: "Mit einem Gespräch" }));
    fireEvent.change(screen.getByLabelText("Figur"), { target: { value: "kirche/pfarrer" } });
    expect(screen.getByText(/Noch keine Stufe/)).toBeVisible();

    user.click(screen.getByRole("button", { name: "+ Stufe hinzufügen" }));
    const object = screen.getByLabelText("Objekt von Aufgabe 1 der Stufe 1");
    // ring-a is in the rings quest, so only ring-b and the shell are offered.
    const offered = within(object)
      .getAllByRole("option")
      .map((option) => option.textContent);
    expect(offered).toEqual([
      "Objekt wählen …",
      "Garten › ring-b (Eheringe)",
      "Garten › muschel (Muscheln)",
    ]);
    fireEvent.change(object, { target: { value: "garten/muschel" } });
    user.click(screen.getByRole("button", { name: "+ Aufgabe hinzufügen" }));
    fireEvent.change(screen.getByLabelText("Art von Aufgabe 2 der Stufe 1"), {
      target: { value: "talk" },
    });
    fireEvent.change(screen.getByLabelText("Objekt von Aufgabe 2 der Stufe 1"), {
      target: { value: "kirche/braeutigam" },
    });
    fireEvent.change(screen.getByLabelText("Name der Stufe 1"), { target: { value: "Suchen" } });
    // [QST-08] the hint for guests, under the tasks, with the mock's help text and placeholder.
    expect(
      screen.getByText(
        "Erscheint in den Entdeckungen der Gäste, solange diese Stufe dran ist. Nur Text, höchstens 200 Zeichen. Leer: kein Hinweis.",
      ),
    ).toBeVisible();
    const hintField = screen.getByLabelText("Hinweis der Stufe 1");
    expect(hintField).toHaveAttribute("maxlength", "200");
    expect(hintField).toHaveAttribute("placeholder", "Optional, z. B. Such den Schlossgarten ab.");
    expect(
      screen
        .getByRole("button", { name: "+ Aufgabe hinzufügen" })
        .compareDocumentPosition(hintField) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Hinweis der Stufe 1"), {
      target: { value: "Such am Strand." },
    });

    // The rows: nicht begonnen, the stage by its name, abgeschlossen.
    fireEvent.change(screen.getByRole("combobox", { name: "Figur hinzufügen …" }), {
      target: { value: "kirche/pfarrer" },
    });
    for (const state of ["nicht begonnen", "Suchen", "abgeschlossen"]) {
      expect(screen.getByLabelText(`Eintrag von Kirche › pfarrer bei «${state}»`)).toBeVisible();
    }
    fireEvent.change(screen.getByLabelText("Eintrag von Kirche › pfarrer bei «nicht begonnen»"), {
      target: { value: "verloren" },
    });
    expect(screen.getAllByText("gilt weiter: Bräutigam")).toHaveLength(2);
    fireEvent.change(screen.getByLabelText("Eintrag von Kirche › pfarrer bei «abgeschlossen»"), {
      target: { value: "@normal" },
    });

    user.click(screen.getByRole("button", { name: "Quest anlegen" }));
    expect(await screen.findByText("Gespeichert.")).toBeVisible();
    expect(backend.find((call) => call.method === "POST")?.body).toEqual({
      title: "Muschelsuche",
      startHint: "",
      start: { map: "kirche", object: "pfarrer" },
      stages: [
        {
          name: "Suchen",
          hint: "Such am Strand.",
          tasks: [
            { kind: "collect", map: "garten", object: "muschel" },
            { kind: "talk", map: "kirche", object: "braeutigam" },
          ],
        },
      ],
      dialogues: [
        { stage: 0, map: "kirche", object: "pfarrer", dialogue: "verloren" },
        { stage: 2, map: "kirche", object: "pfarrer", dialogue: null },
      ],
    });
    // The editor stays open on the new quest, which can now be deleted.
    expect(screen.getByRole("button", { name: "Quest löschen" })).toBeVisible();
  });

  it("[QST-01][QST-08] an object the package no longer has is marked and kept when the quest is saved, and the stage hints with it", async () => {
    const backend = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/quests": list([rings]),
      "GET /api/admin/world/quests/q1/guests": () => ({ status: 200, body: { guests: [] } }),
      "PUT /api/admin/world/quests/q1": list([rings]),
    });
    await openQuests();
    user.click(
      await screen.findByRole("button", { name: "Quest Die verlorenen Ringe bearbeiten" }),
    );
    expect(await screen.findByText("von 12 Gästen abgeschlossen")).toBeVisible();
    expect(screen.getByLabelText("Objekt von Aufgabe 2 der Stufe 1")).toHaveDisplayValue(
      "Garten › ring-x – fehlt im Paket",
    );
    expect(
      screen.getByText(/Das aktive Weltpaket beinhaltet dieses Objekt nicht mehr/),
    ).toBeVisible();
    // The unnamed second stage is «Stufe 2» in the dialogue rows.
    expect(screen.getByLabelText("Eintrag von Kirche › braeutigam bei «Stufe 2»")).toHaveValue("");
    user.click(screen.getByRole("button", { name: "Speichern" }));
    expect(await screen.findByText("Gespeichert.")).toBeVisible();
    const sent = backend.find((call) => call.method === "PUT")?.body as {
      stages: { hint: string; tasks: unknown[] }[];
      dialogues: unknown[];
    };
    expect(sent.stages[0]?.tasks).toContainEqual({
      kind: "collect",
      map: "garten",
      object: "ring-x",
    });
    expect(sent.dialogues).toEqual(rings.dialogues);
    // [QST-08] the stored hint shows in the card and goes back unchanged; a stage without one sends an empty hint.
    expect(screen.getByLabelText("Hinweis der Stufe 1")).toHaveValue("Schau im Garten nach.");
    expect(screen.getByLabelText("Hinweis der Stufe 2")).toHaveValue("");
    expect(sent.stages.map((stage) => stage.hint)).toEqual(["Schau im Garten nach.", ""]);
  });

  it("[QST-10] the quest editor has the field «Start-Hinweis» (200 characters), shows the stored hint and sends the changed one", async () => {
    const withHint = { ...rings, startHint: "Sprich mit ihm." };
    const backend = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/quests": list([withHint]),
      "GET /api/admin/world/quests/q1/guests": () => ({ status: 200, body: { guests: [] } }),
      "PUT /api/admin/world/quests/q1": list([withHint]),
    });
    await openQuests();
    user.click(
      await screen.findByRole("button", { name: "Quest Die verlorenen Ringe bearbeiten" }),
    );
    expect(
      await screen.findByText("Gäste sehen den Titel in den Entdeckungen und beim Fund."),
    ).toBeVisible();
    const field = screen.getByLabelText("Start-Hinweis");
    expect(field.tagName).toBe("TEXTAREA");
    expect(field).toHaveAttribute("maxlength", "200");
    expect(field).toHaveAttribute("rows", "2");
    expect(field).toHaveAttribute(
      "placeholder",
      "Optional, z. B. Der Bräutigam wirkt bedrückt. Sprich mit ihm.",
    );
    expect(field).toHaveValue("Sprich mit ihm.");
    fireEvent.change(field, { target: { value: "Der Bräutigam sucht etwas." } });
    user.click(screen.getByRole("button", { name: "Speichern" }));
    expect(await screen.findByText("Gespeichert.")).toBeVisible();
    const sent = backend.find((call) => call.method === "PUT")?.body as { startHint: string };
    expect(sent.startHint).toBe("Der Bräutigam sucht etwas.");
  });

  it("[QST-01] a quest with dialogues for 20 NPCs says so next to the disabled choice of a further one", async () => {
    const names = Array.from({ length: 21 }, (_, index) => `npc-${String(index + 1)}`);
    const crowd = {
      maps: [
        {
          id: "kirche",
          name: "Kirche",
          npcs: names.map((name) => ({ name, label: null, dialogue: false })),
          collectibles: [],
        },
      ],
      dialogues: choices.dialogues,
    };
    const full = {
      ...greet,
      dialogues: names
        .slice(0, 20)
        .map((object) => ({ stage: 1, map: "kirche", object, dialogue: "verloren" })),
    };
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/quests": () => ({
        status: 200,
        body: { quests: [full], choices: crowd },
      }),
      "GET /api/admin/world/quests/q2/guests": () => ({ status: 200, body: { guests: [] } }),
    });
    await openQuests();
    user.click(await screen.findByRole("button", { name: "Quest Alle begrüssen bearbeiten" }));
    const add = await screen.findByLabelText("Figur hinzufügen …");
    expect(add).toBeDisabled();
    expect(
      screen.getByText("20 von höchstens 20 Figuren mit eigenem Dialog: mehr geht nicht."),
    ).toBeVisible();
  });

  it("[QST-01] a stage takes 20 tasks: «Aufgabe hinzufügen» is disabled at 20 and the hint says so", async () => {
    const task = { kind: "talk", map: "kirche", object: "pfarrer", missing: false };
    const full = {
      ...greet,
      stages: [{ name: null, hint: null, tasks: Array.from({ length: 20 }, () => task) }],
    };
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/quests": list([full]),
      "GET /api/admin/world/quests/q2/guests": () => ({ status: 200, body: { guests: [] } }),
    });
    await openQuests();
    user.click(await screen.findByRole("button", { name: "Quest Alle begrüssen bearbeiten" }));
    expect(await screen.findByRole("button", { name: "+ Aufgabe hinzufügen" })).toBeDisabled();
    expect(screen.getByText(/20 von höchstens 20 Aufgaben/)).toBeVisible();
  });

  it("[QST-01] a talk to an NPC that shows no dialogue at its stage is marked, and the quest is still saved", async () => {
    const backend = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/quests": list([greet]),
      "GET /api/admin/world/quests/q2/guests": () => ({ status: 200, body: { guests: [] } }),
      "PUT /api/admin/world/quests/q2": list([greet]),
    });
    await openQuests();
    user.click(await screen.findByRole("button", { name: "Quest Alle begrüssen bearbeiten" }));
    expect(await screen.findByText("zeigt in dieser Stufe keinen Dialog")).toBeVisible();
    user.click(screen.getByRole("button", { name: "Speichern" }));
    expect(await screen.findByText("Gespeichert.")).toBeVisible();
    expect(backend.some((call) => call.method === "PUT")).toBe(true);
  });

  it("[QST-01] a talk in a stage without an entry of its own keeps the entry before it: no warning", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/quests": list([rings]),
      "GET /api/admin/world/quests/q1/guests": () => ({ status: 200, body: { guests: [] } }),
    });
    await openQuests();
    user.click(
      await screen.findByRole("button", { name: "Quest Die verlorenen Ringe bearbeiten" }),
    );
    expect(await screen.findByText("von 12 Gästen abgeschlossen")).toBeVisible();
    expect(screen.queryByText("zeigt in dieser Stufe keinen Dialog")).not.toBeInTheDocument();
  });

  it("[QST-01] a task without an object is not sent, and a refused quest names the reason", async () => {
    const backend = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/quests": list([]),
      "POST /api/admin/world/quests": () => ({
        status: 409,
        body: { error: { code: "quest_collectible_taken", message: "taken" } },
      }),
    });
    await openQuests();
    user.click(await screen.findByRole("button", { name: "+ Quest" }));
    user.type(await screen.findByLabelText(/^Titel/), "Q");
    user.click(screen.getByRole("button", { name: "+ Stufe hinzufügen" }));
    user.click(screen.getByRole("button", { name: "Quest anlegen" }));
    expect(
      await screen.findByText("Wähle für den Beginn und für jede Aufgabe ein Objekt."),
    ).toBeVisible();
    expect(backend.some((call) => call.method === "POST")).toBe(false);
    fireEvent.change(screen.getByLabelText("Objekt von Aufgabe 1 der Stufe 1"), {
      target: { value: "garten/ring-a" },
    });
    user.click(screen.getByRole("button", { name: "Quest anlegen" }));
    expect(
      await screen.findByText("Ein Sammelobjekt steht schon in einer anderen Quest oder Stufe."),
    ).toBeVisible();
  });

  it("[QST-01] deleting a quest needs the button held", async () => {
    const backend = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/quests": list([greet]),
      "GET /api/admin/world/quests/q2/guests": () => ({ status: 200, body: { guests: [] } }),
      "DELETE /api/admin/world/quests/q2": list([]),
    });
    await openQuests();
    user.click(await screen.findByRole("button", { name: "Quest Alle begrüssen bearbeiten" }));
    const remove = await screen.findByRole("button", { name: "Quest löschen" });
    user.click(remove);
    expect(backend.some((call) => call.method === "DELETE")).toBe(false);
    hold(remove);
    expect(await screen.findByText(/^Noch keine Quest\./)).toBeVisible();
  });
});

describe("game world › Quests › guests (QST-07)", () => {
  it("[QST-07] lists the guests with their state, and holding «Quest zurücksetzen» resets the quest of one guest", async () => {
    const guests = [
      { userId: 4, displayName: "Anna Meier", stage: 3, done: 0, total: 0, complete: true },
      { userId: 5, displayName: "Ben Keller", stage: 1, done: 1, total: 2, complete: false },
      { userId: 6, displayName: "Cora Frei", stage: 0, done: 0, total: 0, complete: false },
    ];
    const backend = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/quests": list([rings]),
      "GET /api/admin/world/quests/q1/guests": () => ({ status: 200, body: { guests } }),
      "DELETE /api/admin/world/quests/q1/guests/4": () => ({
        status: 200,
        body: { guests: guests.slice(1) },
      }),
    });
    await openQuests();
    user.click(
      await screen.findByRole("button", { name: "Quest Die verlorenen Ringe bearbeiten" }),
    );
    expect(await screen.findByText("Gäste (3)")).toBeVisible();
    const row = (name: string) => screen.getByText(name).closest("tr") as HTMLElement;
    expect(within(row("Anna Meier")).getByText("abgeschlossen")).toBeVisible();
    expect(within(row("Ben Keller")).getByText("Ringe suchen")).toBeVisible();
    expect(within(row("Cora Frei")).getByText("nicht begonnen")).toBeVisible();

    const reset = within(row("Anna Meier")).getByRole("button", { name: "Quest zurücksetzen" });
    user.click(reset);
    expect(backend.some((call) => call.method === "DELETE")).toBe(false);
    hold(reset);
    expect(await screen.findByText("Gäste (2)")).toBeVisible();
    expect(screen.getByText("Zurückgesetzt.")).toBeVisible();
    expect(backend.filter((call) => call.method === "DELETE").map((call) => call.path)).toEqual([
      "/api/admin/world/quests/q1/guests/4",
    ]);
  });
});

describe("game world › Dialoge › used by quests (QST-01)", () => {
  it("[QST-01] «Verwendet von» names the quest and the state that shows the dialogue", async () => {
    const use = {
      map: "kirche",
      mapName: "Kirche",
      object: "braeutigam",
      label: null,
      quest: {
        id: "q1",
        title: "Die verlorenen Ringe",
        stage: 1,
        stages: 2,
        stageName: "Ringe suchen",
      },
    };
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/dialogues": () => ({
        status: 200,
        body: {
          dialogues: [
            {
              id: "danke",
              npcName: "Bräutigam",
              greeting: "",
              lines: 1,
              portrait: null,
              usedBy: [use],
            },
          ],
        },
      }),
    });
    renderAt("/admin/world");
    user.click(await screen.findByRole("button", { name: "Dialoge" }));
    expect(
      await screen.findByText(/Quest «Die verlorenen Ringe», Ringe suchen: Kirche › braeutigam/),
    ).toBeVisible();
  });
});

describe("game world › Quests: icon in the discovery log (QST-09)", () => {
  const png = () =>
    new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "icon.png", { type: "image/png" });

  it("[QST-09] a quest without an icon says «kein Bild» and offers the upload; the file goes as Base64 and the preview shows the answer", async () => {
    const withIcon = { ...rings, icon: "/api/world/discovery-icons/quest/q1?v=5" };
    const backend = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/quests": list([rings]),
      "PUT /api/admin/world/quests/q1/icon": list([withIcon]),
    });
    await openQuests();
    user.click(
      await screen.findByRole("button", { name: "Quest Die verlorenen Ringe bearbeiten" }),
    );
    const card = await cardOf("Icon im Entdeckungen-Log");
    expect(within(card).getByText("kein Bild")).toBeVisible();
    expect(within(card).getByText(/Nicht das Bild eines Erfolgs/)).toBeVisible();
    expect(within(card).getByText("Bild hochladen")).toBeVisible();
    expect(within(card).queryByRole("button", { name: "Entfernen" })).toBeNull();
    fireEvent.change(within(card).getByLabelText("Icon der Quest (PNG)"), {
      target: { files: [png()] },
    });
    await waitFor(() => {
      expect(card.querySelector("img")).toHaveAttribute(
        "src",
        "/api/world/discovery-icons/quest/q1?v=5",
      );
    });
    expect(backend.find((call) => call.method === "PUT")?.body).toEqual({ icon: "iVBORw==" });
    expect(within(card).getByText("Bild ersetzen")).toBeVisible();
    expect(within(card).getByRole("button", { name: "Entfernen" })).toBeVisible();
  });

  it("[QST-09] «Entfernen» deletes the icon, and a refused file shows the server's reason in words", async () => {
    const withIcon = { ...rings, icon: "/api/world/discovery-icons/quest/q1?v=5" };
    const backend = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/world/quests": list([withIcon]),
      "DELETE /api/admin/world/quests/q1/icon": list([rings]),
      "PUT /api/admin/world/quests/q1/icon": () => ({
        status: 413,
        body: { error: { code: "icon_too_large", message: "too large" } },
      }),
    });
    await openQuests();
    user.click(
      await screen.findByRole("button", { name: "Quest Die verlorenen Ringe bearbeiten" }),
    );
    const card = await cardOf("Icon im Entdeckungen-Log");
    fireEvent.change(within(card).getByLabelText("Icon der Quest (PNG)"), {
      target: { files: [png()] },
    });
    expect(
      await within(card).findByText("Das Icon ist zu gross: höchstens 128 × 128 Pixel und 100 KB."),
    ).toBeVisible();
    user.click(within(card).getByRole("button", { name: "Entfernen" }));
    await waitFor(() => {
      expect(within(card).getByText("kein Bild")).toBeVisible();
    });
    expect(backend.some((call) => call.method === "DELETE")).toBe(true);
  });

  it("[QST-09] a new quest cannot take an icon before it is saved", async () => {
    fakeBackend({ "GET /api/session": asAdmin, "GET /api/admin/world/quests": list([rings]) });
    await openQuests();
    user.click(await screen.findByRole("button", { name: "+ Quest" }));
    const card = await cardOf("Icon im Entdeckungen-Log");
    expect(within(card).getByLabelText("Icon der Quest (PNG)")).toBeDisabled();
    expect(within(card).getByText(/Speichere die Quest zuerst/)).toBeVisible();
    // The upload looks disabled too (`.btn[aria-disabled="true"]`, like a disabled button).
    expect(within(card).getByText("Bild hochladen").closest("label")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    // As in the mock: the card stands between «Beginn» and the stages.
    const start = await cardOf("Beginn");
    expect(start.nextElementSibling).toBe(card);
    expect(card.nextElementSibling?.querySelector(".eyebrow")?.textContent).toMatch(/^Stufen \(/);
  });
});

/** The card (a section or a block of the page) that has the given heading text. */
async function cardOf(title: string): Promise<HTMLElement> {
  const card = (await screen.findByText(title)).closest<HTMLElement>(".card");
  if (card === null) throw new Error(`no card with ${title}`);
  return card;
}
