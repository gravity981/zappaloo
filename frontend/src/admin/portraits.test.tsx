// Erlebniswelt › Porträts (CNT-08, CNT-11): the list with the dialogues that use each portrait, adding a portrait with a
// name and a picture (sent as its own bytes), renaming, replacing the picture, and deleting only by a long press and
// never while a dialogue shows the portrait (the message names the dialogues).
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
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

const pfarrer = {
  id: 5,
  name: "Pfarrer",
  version: 2000,
  usedBy: [
    { id: "hochzeitspfarrer", npcName: "Hochzeitspfarrer" },
    { id: "pfarrer", npcName: "Pfarrer Keller" },
  ],
};
const koch = { id: 3, name: "Koch", version: 1000, usedBy: [] };

function backend(extra: Record<string, () => { status: number; body?: unknown }> = {}) {
  return fakeBackend({
    "GET /api/session": () => asAdmin,
    "GET /api/event": () => ({ status: 200, body: event }),
    "GET /api/admin/world": () => ({
      status: 200,
      body: { active: null, previous: null, guestAccess: true, welcomeDialogue: null },
    }),
    "GET /api/admin/portraits": () => ({ status: 200, body: { portraits: [koch, pfarrer] } }),
    ...extra,
  });
}

async function openTab() {
  renderAt("/admin/world");
  user.click(await screen.findByRole("button", { name: "Porträts" }));
}

const png = () => new File([new Uint8Array([1, 2, 3])], "bild.png", { type: "image/png" });

describe("the list of portraits", () => {
  it("[CNT-11] lists the portraits with their picture, name and the dialogues that use them or «nicht verwendet»", async () => {
    backend();
    await openTab();
    const rows = await screen.findAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Koch");
    expect(rows[0]).toHaveTextContent("nicht verwendet");
    expect(rows[0]?.querySelector("img")).toHaveAttribute("src", "/api/portraits/3/picture?v=1000");
    expect(rows[1]).toHaveTextContent("Pfarrer");
    expect(rows[1]).toHaveTextContent("Verwendet von: «Hochzeitspfarrer», «Pfarrer Keller»");
  });

  it("[CNT-11] says so when there are no portraits yet", async () => {
    backend({ "GET /api/admin/portraits": () => ({ status: 200, body: { portraits: [] } }) });
    await openTab();
    expect(await screen.findByText(/Noch keine Porträts/)).toBeVisible();
  });
});

describe("a new portrait", () => {
  it("[CNT-11][CNT-08] needs a name and a picture; the picture is sent as its own bytes with its type and the name in the address", async () => {
    const calls = backend({
      "POST /api/admin/portraits?name=Br%C3%A4utigam": () => ({
        status: 201,
        body: { id: 8, name: "Bräutigam", version: 3000, usedBy: [] },
      }),
    });
    await openTab();
    user.click(await screen.findByRole("button", { name: "+ Porträt" }));
    expect(await screen.findByRole("heading", { name: "Neues Porträt" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Porträt anlegen" })).toBeDisabled();
    user.type(screen.getByLabelText(/^Name/), "Bräutigam");
    // Without a picture nothing is sent.
    user.click(screen.getByRole("button", { name: "Porträt anlegen" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Wähle zuerst ein Bild.");
    expect(calls.some((call) => call.method === "POST")).toBe(false);
    fireEvent.change(screen.getByLabelText("Bild auswählen"), { target: { files: [png()] } });
    expect(await screen.findByText("bild.png")).toBeVisible();
    user.click(screen.getByRole("button", { name: "Porträt anlegen" }));
    await waitFor(() => {
      expect(calls.find((call) => call.method === "POST")?.contentType).toBe("image/png");
    });
    // From then on it is edited under its id.
    expect(await screen.findByRole("button", { name: "Bild ersetzen" })).toBeVisible();
  });

  it("[CNT-11] opens an empty form for a second new portrait after the first one was made", async () => {
    backend({
      "POST /api/admin/portraits?name=Br%C3%A4utigam": () => ({
        status: 201,
        body: { id: 8, name: "Bräutigam", version: 3000, usedBy: [] },
      }),
    });
    await openTab();
    user.click(await screen.findByRole("button", { name: "+ Porträt" }));
    user.type(await screen.findByLabelText(/^Name/), "Bräutigam");
    fireEvent.change(screen.getByLabelText("Bild auswählen"), { target: { files: [png()] } });
    user.click(screen.getByRole("button", { name: "Porträt anlegen" }));
    expect(await screen.findByRole("button", { name: "Bild ersetzen" })).toBeVisible();
    user.click(screen.getByRole("button", { name: "‹ Porträts" }));
    user.click(await screen.findByRole("button", { name: "+ Porträt" }));
    expect(await screen.findByRole("heading", { name: "Neues Porträt" })).toBeVisible();
    expect(screen.getByLabelText(/^Name/)).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Bild ersetzen" })).not.toBeInTheDocument();
  });

  it("[CNT-08] a file that is no JPEG, PNG or WebP is refused in the browser, nothing is sent", async () => {
    const calls = backend();
    await openTab();
    user.click(await screen.findByRole("button", { name: "+ Porträt" }));
    fireEvent.change(await screen.findByLabelText("Bild auswählen"), {
      target: { files: [new File(["x"], "bild.gif", { type: "image/gif" })] },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("JPEG, PNG oder WebP");
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("[CNT-08] the server's refusal of a too large picture is shown in words", async () => {
    backend({
      "POST /api/admin/portraits?name=Gross": () => ({
        status: 413,
        body: { error: { code: "portrait_too_large", message: "x" } },
      }),
    });
    await openTab();
    user.click(await screen.findByRole("button", { name: "+ Porträt" }));
    user.type(await screen.findByLabelText(/^Name/), "Gross");
    fireEvent.change(screen.getByLabelText("Bild auswählen"), { target: { files: [png()] } });
    user.click(screen.getByRole("button", { name: "Porträt anlegen" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("zu gross");
  });
});

describe("an existing portrait", () => {
  it("[CNT-11] is renamed with «Speichern» and shows the dialogues that use it", async () => {
    const calls = backend({
      "PUT /api/admin/portraits/3": () => ({
        status: 200,
        body: { ...koch, name: "Küchenchef" },
      }),
    });
    await openTab();
    user.click(await screen.findByRole("button", { name: "Porträt Koch bearbeiten" }));
    const name = await screen.findByLabelText(/^Name/);
    expect(name).toHaveValue("Koch");
    expect(screen.getByText("nicht verwendet")).toBeVisible();
    user.type(name, "Küchenchef");
    user.click(screen.getByRole("button", { name: "Speichern" }));
    await waitFor(() => {
      expect(calls.find((call) => call.method === "PUT")?.body).toEqual({ name: "Küchenchef" });
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Gespeichert.");
  });

  it("[CNT-11][CNT-08] the picture is replaced at once, as its own bytes, and shown from its new version", async () => {
    const calls = backend({
      "PUT /api/admin/portraits/3/picture": () => ({
        status: 200,
        body: { ...koch, version: 4000 },
      }),
    });
    await openTab();
    user.click(await screen.findByRole("button", { name: "Porträt Koch bearbeiten" }));
    fireEvent.change(await screen.findByLabelText("Bild auswählen"), {
      target: { files: [png()] },
    });
    await waitFor(() => {
      expect(
        calls.find((call) => call.path === "/api/admin/portraits/3/picture")?.contentType,
      ).toBe("image/png");
    });
    await waitFor(() => {
      expect(screen.getByAltText("Bild von Koch")).toHaveAttribute(
        "src",
        "/api/portraits/3/picture?v=4000",
      );
    });
  });
});

describe("deleting (CNT-11)", () => {
  it("[CNT-11] «Porträt löschen» needs a long press; an unused portrait is deleted and the list comes back", async () => {
    const calls = backend({ "DELETE /api/admin/portraits/3": () => ({ status: 204 }) });
    await openTab();
    user.click(await screen.findByRole("button", { name: "Porträt Koch bearbeiten" }));
    const button = await screen.findByRole("button", { name: "Porträt löschen" });
    user.click(button);
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
    hold(button);
    await waitFor(() => {
      expect(calls.find((call) => call.method === "DELETE")?.path).toBe("/api/admin/portraits/3");
    });
    expect(await screen.findByRole("button", { name: "+ Porträt" })).toBeVisible();
  });

  it("[CNT-11] a portrait that a dialogue shows is not deleted, and the message names the dialogues", async () => {
    backend({
      "DELETE /api/admin/portraits/5": () => ({
        status: 409,
        body: { error: { code: "portrait_in_use", message: "x" }, used: pfarrer.usedBy },
      }),
    });
    await openTab();
    user.click(await screen.findByRole("button", { name: "Porträt Pfarrer bearbeiten" }));
    hold(await screen.findByRole("button", { name: "Porträt löschen" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("lässt sich nicht löschen");
    expect(within(alert).getByText(/«Hochzeitspfarrer», «Pfarrer Keller»/)).toBeVisible();
  });
});
