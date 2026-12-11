// Erlebniswelt › Dialoge (CNT-02, CNT-03, CNT-08, CNT-09, CNT-12): the list, the editor with the greeting and the lines, the
// preview, the portrait picked from the library, the Kennung (suggested from the name, editable, errors at the field), and deleting only by a long press and
// never while an object shows the dialogue.
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { initI18n } from "../i18n/i18n.ts";
import { anna, event, fakeBackend, hold, renderAt, user } from "../test/backend.tsx";

beforeAll(async () => {
  await initI18n();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const admin = { ...anna, id: 9, username: "lea", displayName: "Lea", roles: ["admin"] };
const asAdmin = { status: 200, body: { user: admin, csrfToken: "csrf-1" } };

interface Fixture {
  id: string;
  npcName: string;
  greeting: string;
  lines: string[];
  portraitId: number | null;
  usedBy: { map: string; mapName: string | null; object: string; label: string | null }[];
}

const pfarrer: Fixture = {
  id: "pfarrer",
  npcName: "Pfarrer Keller",
  greeting: "Grüss Gott!",
  lines: ["Grüss Gott!", "Die Trauung beginnt um **14:00**.", "Bis gleich!"],
  portraitId: null,
  usedBy: [{ map: "kirche", mapName: "Kirche & Garten", object: "pfarrer", label: "Pfarrer" }],
};
const koch: Fixture = {
  id: "koch",
  npcName: "Koch",
  greeting: "",
  lines: ["Hunger?", "Es gibt Fondue."],
  portraitId: null,
  usedBy: [],
};

const summary = (item: Fixture) => ({
  id: item.id,
  npcName: item.npcName,
  greeting: item.greeting,
  lines: item.lines.length,
  portrait: item.portraitId === null ? null : { id: item.portraitId, name: "Pfarrer" },
  usedBy: item.usedBy,
});

function backend(extra: Record<string, () => { status: number; body?: unknown }> = {}) {
  return fakeBackend({
    "GET /api/session": () => asAdmin,
    "GET /api/event": () => ({ status: 200, body: event }),
    "GET /api/admin/world": () => ({
      status: 200,
      body: { active: null, previous: null, guestAccess: true, welcomeDialogue: null },
    }),
    "GET /api/admin/dialogues": () => ({
      status: 200,
      body: { dialogues: [summary(koch), summary(pfarrer)] },
    }),
    "GET /api/admin/portraits": () => ({
      status: 200,
      body: {
        portraits: [
          { id: 3, name: "Koch", version: 1000, usedBy: [] },
          { id: 5, name: "Pfarrer", version: 2000, usedBy: [] },
        ],
      },
    }),
    "GET /api/admin/dialogues/pfarrer": () => ({ status: 200, body: pfarrer }),
    "GET /api/admin/dialogues/koch": () => ({ status: 200, body: koch }),
    ...extra,
  });
}

async function openTab() {
  renderAt("/admin/world");
  user.click(await screen.findByRole("button", { name: "Dialoge" }));
}

describe("the list of dialogues", () => {
  it("[CNT-02][CNT-12] lists the dialogues with their Kennung as a tag, number of lines and the objects that show them or «nicht verwendet»", async () => {
    backend();
    await openTab();
    const rows = await screen.findAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Koch");
    expect(rows[0]).toHaveTextContent("Koch koch");
    expect(rows[0]).toHaveTextContent("2 Zeilen · nicht verwendet");
    expect(rows[1]).toHaveTextContent("Pfarrer Keller");
    expect(rows[1]).toHaveTextContent("Pfarrer Keller pfarrer");
    expect(rows[1]).toHaveTextContent("3 Zeilen · Kirche & Garten › pfarrer");
  });
});

describe("the editor", () => {
  it("[CNT-02][CNT-12] shows the name, the editable Kennung, the greeting, the lines, a preview of the first line and where the dialogue is used", async () => {
    backend();
    await openTab();
    user.click(await screen.findByRole("button", { name: "Dialog Pfarrer Keller bearbeiten" }));
    expect(await screen.findByLabelText("Name der Figur")).toHaveValue("Pfarrer Keller");
    const id = screen.getByLabelText(/Kennung/);
    expect(id).toHaveValue("pfarrer");
    expect(id).not.toHaveAttribute("readonly");
    expect(screen.getByText(/contentId = pfarrer\) zeigt dann ins Leere/)).toBeVisible();
    expect(screen.getByLabelText(/Begrüssung/)).toHaveValue("Grüss Gott!");
    expect(screen.getByLabelText("Zeile 2")).toHaveValue("Die Trauung beginnt um **14:00**.");
    const preview = screen.getByTestId("dialogue-preview");
    expect(preview).toHaveTextContent("Grüss Gott!");
    expect(preview).toHaveTextContent("1 / 3 · Tippen für weiter");
    expect(screen.getByText("Kirche & Garten › pfarrer")).toBeVisible();
  });

  it("[CNT-02][CNT-12] lines are added, moved and removed, and saving sends the Kennung, the name, the greeting and the whole dialogue", async () => {
    const calls = backend({
      "PUT /api/admin/dialogues/koch": () => ({
        status: 200,
        body: {
          ...koch,
          npcName: "Chefkoch",
          greeting: "Hallo, Hunger?",
          lines: ["Es gibt Fondue.", "Hunger?", "Guten Appetit!"],
        },
      }),
    });
    await openTab();
    user.click(await screen.findByRole("button", { name: "Dialog Koch bearbeiten" }));
    await screen.findByLabelText("Name der Figur");
    user.click(screen.getByRole("button", { name: "Zeile 1 nach unten" }));
    expect(screen.getByLabelText("Zeile 1")).toHaveValue("Es gibt Fondue.");
    user.click(screen.getByRole("button", { name: "+ Zeile" }));
    user.type(screen.getByLabelText("Zeile 3"), "Guten Appetit!");
    user.type(screen.getByLabelText("Name der Figur"), "Chefkoch");
    user.type(screen.getByLabelText(/Begrüssung/), "Hallo, Hunger?");
    user.click(screen.getByRole("button", { name: "Speichern" }));
    await waitFor(() => {
      expect(calls.find((call) => call.method === "PUT")?.body).toEqual({
        id: "koch",
        npcName: "Chefkoch",
        greeting: "Hallo, Hunger?",
        lines: ["Es gibt Fondue.", "Hunger?", "Guten Appetit!"],
        portraitId: null,
      });
    });
    expect(calls.find((call) => call.method === "PUT")?.path).toBe("/api/admin/dialogues/koch");
    expect(calls.find((call) => call.method === "PUT")?.csrf).toBe("csrf-1");
    expect(await screen.findByText("Gespeichert.")).toBeVisible();
    // The last remaining line cannot be removed.
    user.click(screen.getByRole("button", { name: "Zeile 3 entfernen" }));
    user.click(screen.getByRole("button", { name: "Zeile 2 entfernen" }));
    expect(screen.getByRole("button", { name: "Zeile 1 entfernen" })).toBeDisabled();
  });

  it("[CNT-02][CNT-12] a new dialogue has a Kennung field that follows the name until it is edited by hand; saving sends it with the name, the greeting, the lines and the portrait (none)", async () => {
    const calls = backend({
      "POST /api/admin/dialogues": () => ({
        status: 201,
        body: { ...koch, id: "braut-vor-altar", npcName: "Braut", greeting: "Ich freue mich!" },
      }),
      "GET /api/admin/dialogues/braut-vor-altar": () => ({
        status: 200,
        body: { ...koch, id: "braut-vor-altar", npcName: "Braut", greeting: "Ich freue mich!" },
      }),
    });
    await openTab();
    user.click(await screen.findByRole("button", { name: "+ Dialog" }));
    expect(await screen.findByRole("button", { name: "kein Porträt" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const id = screen.getByLabelText(/Kennung/);
    expect(id).toHaveValue("");
    expect(screen.getByRole("button", { name: "Speichern" })).toBeDisabled();
    // The suggestion follows the name (umlauts spelled out) ...
    user.type(screen.getByLabelText("Name der Figur"), "Küster Fritz");
    expect(id).toHaveValue("kuester-fritz");
    // ... until the admin edits the Kennung by hand.
    user.clear(id);
    user.type(id, "braut-vor-altar");
    user.clear(screen.getByLabelText("Name der Figur"));
    user.type(screen.getByLabelText("Name der Figur"), "Braut");
    expect(id).toHaveValue("braut-vor-altar");
    user.type(screen.getByLabelText(/Begrüssung/), "Ich freue mich!");
    user.type(screen.getByLabelText("Zeile 1"), "Ja, ich will!");
    user.click(screen.getByRole("button", { name: "Speichern" }));
    await waitFor(() => {
      expect(calls.find((call) => call.method === "POST")?.body).toEqual({
        id: "braut-vor-altar",
        npcName: "Braut",
        greeting: "Ich freue mich!",
        lines: ["Ja, ich will!"],
        portraitId: null,
      });
    });
    // From then on it is edited under its Kennung.
    expect(await screen.findByLabelText(/Kennung/)).toHaveValue("braut-vor-altar");
  });

  it("[CNT-12] a taken Kennung is shown at the field, a Kennung with forbidden characters is refused before asking the server", async () => {
    const calls = backend({
      "POST /api/admin/dialogues": () => ({
        status: 409,
        body: { error: { code: "dialogue_id_taken", message: "taken" } },
      }),
    });
    await openTab();
    user.click(await screen.findByRole("button", { name: "+ Dialog" }));
    user.type(await screen.findByLabelText("Name der Figur"), "Koch");
    user.type(screen.getByLabelText("Zeile 1"), "Hunger?");
    const id = screen.getByLabelText(/Kennung/);
    expect(id).toHaveValue("koch");
    user.click(screen.getByRole("button", { name: "Speichern" }));
    const alert = await screen.findByText("Diese Kennung ist schon vergeben.");
    expect(alert).toBeVisible();
    expect(id).toHaveAttribute("aria-invalid", "true");
    // Typing in the field takes the message away.
    user.clear(id);
    user.type(id, "Koch!");
    expect(screen.queryByText("Diese Kennung ist schon vergeben.")).toBeNull();
    user.click(screen.getByRole("button", { name: "Speichern" }));
    expect(await screen.findByText(/darf nur a–z, 0–9 und - enthalten/)).toBeVisible();
    expect(calls.filter((call) => call.method === "POST")).toHaveLength(1);
  });

  it("[CNT-12] the Kennung of an existing dialogue can be changed; the editor goes on under the new one", async () => {
    const calls = backend({
      "PUT /api/admin/dialogues/koch": () => ({
        status: 200,
        body: { ...koch, id: "koch-trauung" },
      }),
      "GET /api/admin/dialogues/koch-trauung": () => ({
        status: 200,
        body: { ...koch, id: "koch-trauung" },
      }),
    });
    await openTab();
    user.click(await screen.findByRole("button", { name: "Dialog Koch bearbeiten" }));
    const id = await screen.findByLabelText(/Kennung/);
    user.clear(id);
    user.type(id, "koch-trauung");
    user.click(screen.getByRole("button", { name: "Speichern" }));
    await waitFor(() => {
      expect(calls.find((call) => call.method === "PUT")?.body).toMatchObject({
        id: "koch-trauung",
      });
    });
    expect(await screen.findByText("Gespeichert.")).toBeVisible();
    expect(screen.getByLabelText(/Kennung/)).toHaveValue("koch-trauung");
  });

  it("[CNT-09] the greeting has at most 120 characters and may stay empty (then there is no speech bubble)", async () => {
    backend();
    await openTab();
    user.click(await screen.findByRole("button", { name: "Dialog Koch bearbeiten" }));
    const greeting = await screen.findByLabelText(/Begrüssung/);
    expect(greeting).toHaveValue("");
    expect(greeting).toHaveAttribute("maxlength", "120");
    expect(screen.getByText(/Leer: keine Sprechblase\./)).toBeVisible();
  });
});

describe("the portrait (CNT-08, CNT-11)", () => {
  it("[CNT-11] the editor offers the portraits of the library and «kein Porträt», shows the one the dialogue has, and saving sends the pick", async () => {
    const calls = backend({
      "PUT /api/admin/dialogues/koch": () => ({ status: 200, body: { ...koch, portraitId: 5 } }),
    });
    await openTab();
    user.click(await screen.findByRole("button", { name: "Dialog Koch bearbeiten" }));
    const group = await screen.findByRole("group", { name: "Porträt" });
    const chips = within(group).getAllByRole("button");
    expect(chips.map((chip) => chip.textContent)).toEqual(["Koch", "Pfarrer", "kein Porträt"]);
    // Pictures come from the portraits' addresses, with their versions.
    expect(group.querySelector("img")).toHaveAttribute("src", "/api/portraits/3/picture?v=1000");
    expect(within(group).getByRole("button", { name: "kein Porträt" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // There is no upload in the editor (decided 2026-12-02).
    expect(screen.queryByLabelText("Bild der Figur auswählen")).toBeNull();
    user.click(within(group).getByRole("button", { name: "Pfarrer" }));
    expect(within(group).getByRole("button", { name: "Pfarrer" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    user.click(screen.getByRole("button", { name: "Speichern" }));
    await waitFor(() => {
      expect(calls.find((call) => call.method === "PUT")?.body).toMatchObject({ portraitId: 5 });
    });
  });

  it("[CNT-11] a dialogue that has a portrait shows it as picked", async () => {
    backend({
      "GET /api/admin/dialogues/koch": () => ({ status: 200, body: { ...koch, portraitId: 3 } }),
    });
    await openTab();
    user.click(await screen.findByRole("button", { name: "Dialog Koch bearbeiten" }));
    const group = await screen.findByRole("group", { name: "Porträt" });
    expect(within(group).getByRole("button", { name: "Koch" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(group).getByRole("button", { name: "kein Porträt" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});

describe("deleting (CNT-03)", () => {
  it("[CNT-03] «Dialog löschen» needs a long press; an unused dialogue is deleted and the list comes back", async () => {
    const calls = backend({ "DELETE /api/admin/dialogues/koch": () => ({ status: 204 }) });
    await openTab();
    user.click(await screen.findByRole("button", { name: "Dialog Koch bearbeiten" }));
    const button = await screen.findByRole("button", { name: "Dialog löschen" });
    user.click(button);
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
    hold(button);
    await waitFor(() => {
      expect(calls.find((call) => call.method === "DELETE")?.path).toBe(
        "/api/admin/dialogues/koch",
      );
    });
    expect(await screen.findByRole("button", { name: "+ Dialog" })).toBeVisible();
  });

  it("[CNT-03] a dialogue that an object shows is not deleted, and the message names the objects", async () => {
    backend({
      "DELETE /api/admin/dialogues/pfarrer": () => ({
        status: 409,
        body: {
          error: { code: "dialogue_in_use", message: "x" },
          used: pfarrer.usedBy,
        },
      }),
    });
    await openTab();
    user.click(await screen.findByRole("button", { name: "Dialog Pfarrer Keller bearbeiten" }));
    hold(await screen.findByRole("button", { name: "Dialog löschen" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("noch gezeigt von");
    expect(within(alert).getByText(/Kirche & Garten › pfarrer/)).toBeVisible();
  });
});
