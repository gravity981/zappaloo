// The admin page "Minispiele" (MG-17, MG-21; sw-architecture.md 4.7).
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { MinigameItem } from "@zappaloo/shared";
import { initI18n } from "../i18n/i18n.ts";
import { anna, event, fakeBackend, hold, renderAt, user } from "../test/backend.tsx";

beforeAll(async () => {
  await initI18n();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const admin = { ...anna, id: 9, username: "lea", displayName: "Lea", roles: ["admin"] };
const asAdmin = () => ({ status: 200, body: { user: admin, csrfToken: "csrf-9" } });

const puzzle: MinigameItem = {
  id: "puzzle",
  name: "Hochzeitspuzzle",
  version: "1.2.0",
  description: "Setz das Bild des Brautpaars zusammen.",
  author: "Zappaloo World",
  engine: { name: "phaser", version: "4.2.1" },
  scoring: { type: "time", ranking: "ascending" },
  variantLabel: "Schwierigkeit",
  variants: [
    { id: "leicht", name: "Leicht", requires: [] },
    { id: "schwer", name: "Schwer", requires: ["leicht"] },
  ],
  orientation: "any",
  credits: null,
  thumbnail: "/minigames/puzzle/imp1/preview/thumbnail.png",
  entrypoint: "/minigames/puzzle/imp1/index.html",
  active: false,
  importId: "imp1",
  importedAt: "2026-12-10T17:04:00.000Z",
  sizeBytes: 1_258_291,
  warnings: [
    {
      file: "game/index.html",
      code: "sdk_script_missing",
      severity: "warning",
      detail: "the entrypoint does not load the SDK",
    },
  ],
  stats: { players: 0, attempts: 0, completions: [], people: [] },
  usedBy: [{ map: "garten", object: "puzzle-tisch", kind: "object", label: "Puzzle" }],
};

const fileInput = (): HTMLInputElement => {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error("no file input on the page");
  return input;
};

describe("the page Minispiele", () => {
  it("[MG-17] the statistics count the guests who played, the attempts and, per variant, the guests who completed it", async () => {
    const played = {
      ...puzzle,
      stats: {
        players: 3,
        attempts: 1,
        completions: [
          { variant: "leicht", guests: 1 },
          { variant: "schwer", guests: 0 },
        ],
        people: [],
      },
    };
    const single = {
      ...puzzle,
      id: "raetsel",
      name: "Rätsel",
      variantLabel: null,
      variants: [],
      stats: { players: 1, attempts: 4, completions: [{ variant: "", guests: 2 }], people: [] },
    };
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/minigames": () => ({ status: 200, body: { games: [played, single] } }),
    });
    renderAt("/admin/minigames");
    expect(await screen.findByText("3 Gäste haben 1 Versuch gemacht.")).toBeVisible();
    expect(screen.getByText("Leicht: 1 Gast")).toBeVisible();
    expect(screen.getByText("Schwer: 0 Gäste")).toBeVisible();
    expect(screen.getByText("1 Gast hat 4 Versuche gemacht.")).toBeVisible();
    expect(screen.getByText("2 Gäste haben es geschafft.")).toBeVisible();
  });

  it("[MG-17] lists each game with its metadata, its objects in the world and its import warnings", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/minigames": () => ({ status: 200, body: { games: [puzzle] } }),
    });
    renderAt("/admin/minigames");
    expect(await screen.findByText("Hochzeitspuzzle")).toBeVisible();
    expect(screen.getByText(/puzzle · Version 1\.2\.0/)).toBeVisible();
    expect(screen.getByText("Zappaloo World")).toBeVisible();
    expect(screen.getByText("phaser 4.2.1")).toBeVisible();
    expect(screen.getByText("Zeit, weniger ist besser")).toBeVisible();
    expect(screen.getByText("Leicht, Schwer")).toBeVisible();
    expect(screen.getByText("Noch keine Versuche.")).toBeVisible();
    expect(screen.getByText("Objekt «Puzzle» auf der Karte garten")).toBeVisible();
    expect(screen.getByText(/die Einstiegsseite lädt das SDK nicht/)).toBeVisible();
    expect(screen.getByText("Ausgeschaltet")).toBeVisible();
    // The thumbnail comes from the game's own folder.
    expect(document.querySelector("img.minigame-thumb")).toHaveAttribute(
      "src",
      "/minigames/puzzle/imp1/preview/thumbnail.png",
    );
  });

  it("[MG-22] Testen opens the game in a frame without a close button of the platform, even while the game is off", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/minigames": () => ({ status: 200, body: { games: [puzzle] } }),
    });
    renderAt("/admin/minigames");
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const button = await screen.findByRole("button", { name: "Testen" });
    await waitFor(() => {
      expect(button).toBeEnabled();
    });
    fireEvent.click(button);
    const frame = document.querySelector("iframe");
    expect(frame).toHaveAttribute("src", "/minigames/puzzle/imp1/index.html");
    expect(frame).toHaveAttribute("sandbox", "allow-scripts");
    expect(screen.queryByRole("button", { name: /schliessen/i })).toBeNull();
  });

  it("[MG-22] Testen is off while the minigames feature is off", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/event": () => ({
        status: 200,
        body: { ...event, features: { ...event.features, minigames: false } },
      }),
      "GET /api/admin/minigames": () => ({ status: 200, body: { games: [puzzle] } }),
    });
    renderAt("/admin/minigames");
    expect(await screen.findByRole("button", { name: "Testen" })).toBeDisabled();
    expect(screen.getByText(/Funktion «Minispiele» eingeschaltet/)).toBeVisible();
  });

  it("[MG-17] without a game the page says where games come from", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/minigames": () => ({ status: 200, body: { games: [] } }),
    });
    renderAt("/admin/minigames");
    expect(await screen.findByText(/Noch kein Minispiel importiert/)).toBeVisible();
  });

  it("[MG-17] a refused package lists every finding, and the list stays as it was", async () => {
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/minigames": () => ({ status: 200, body: { games: [puzzle] } }),
      "POST /api/admin/minigames": () => ({
        status: 422,
        body: {
          error: { code: "minigame_refused", message: "refused" },
          findings: [
            {
              file: "game/index.html",
              code: "entrypoint_missing",
              severity: "error",
              detail: "the entrypoint is not in the package",
            },
            { file: "manifest.json", code: "json_field", severity: "error", detail: "id: bad" },
          ],
        },
      }),
    });
    renderAt("/admin/minigames");
    await screen.findByText("Hochzeitspuzzle");
    fireEvent.change(fileInput(), {
      target: { files: [new File(["x"], "spiel.tar.gz", { type: "application/gzip" })] },
    });
    expect(await screen.findByText("Das Paket wurde abgelehnt")).toBeVisible();
    expect(screen.getByText(/game\/index\.html: Einstiegsseite fehlt/)).toBeVisible();
    expect(screen.getByText(/manifest\.json: Feld unbekannt oder ungültig/)).toBeVisible();
    expect(screen.getByText("Hochzeitspuzzle")).toBeVisible();
    expect(calls.filter((call) => call.method === "POST")).toHaveLength(1);
  });

  it("[MG-17] a package above the upload limit is refused with the package's limit", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/minigames": () => ({ status: 200, body: { games: [puzzle] } }),
      "POST /api/admin/minigames": () => ({
        status: 413,
        body: { error: { code: "fst_err_ctp_body_too_large", message: "too large" } },
      }),
    });
    renderAt("/admin/minigames");
    await screen.findByText("Hochzeitspuzzle");
    fireEvent.change(fileInput(), {
      target: { files: [new File(["x"], "spiel.tar.gz", { type: "application/gzip" })] },
    });
    expect(await screen.findByText("Das Paket ist grösser als 20 MB.")).toBeVisible();
  });

  it("[MG-17] an imported package is added to the list, inactive", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/minigames": () => ({ status: 200, body: { games: [] } }),
      "POST /api/admin/minigames": () => ({
        status: 200,
        body: { id: "puzzle", replaced: false, games: [puzzle] },
      }),
    });
    renderAt("/admin/minigames");
    await screen.findByText(/Noch kein Minispiel importiert/);
    fireEvent.change(fileInput(), {
      target: { files: [new File(["x"], "spiel.tar.gz", { type: "application/gzip" })] },
    });
    expect(
      await screen.findByText("«Hochzeitspuzzle» wurde importiert. Das Spiel ist ausgeschaltet."),
    ).toBeVisible();
    expect(screen.getByText("Ausgeschaltet")).toBeVisible();
  });

  it("[MG-21] the switch turns a game on", async () => {
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/minigames": () => ({ status: 200, body: { games: [puzzle] } }),
      "PUT /api/admin/minigames/puzzle/active": () => ({
        status: 200,
        body: { games: [{ ...puzzle, active: true }] },
      }),
    });
    renderAt("/admin/minigames");
    const toggle = await screen.findByRole("switch", { name: "«Hochzeitspuzzle» ist aktiv" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    user.click(toggle);
    await waitFor(() => {
      expect(screen.getByRole("switch", { name: "«Hochzeitspuzzle» ist aktiv" })).toHaveAttribute(
        "aria-checked",
        "true",
      );
    });
    expect(calls.find((call) => call.method === "PUT")?.body).toEqual({ active: true });
    expect(screen.getByText("Aktiv")).toBeVisible();
  });

  it("[MG-17] removing a game needs the hold-button", async () => {
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/minigames": () => ({ status: 200, body: { games: [puzzle] } }),
      "DELETE /api/admin/minigames/puzzle": () => ({ status: 200, body: { games: [] } }),
    });
    renderAt("/admin/minigames");
    const card = (await screen.findByText("Hochzeitspuzzle")).closest("section");
    if (!card) throw new Error("no card");
    user.click(within(card).getByRole("button", { name: "Entfernen" }));
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
    hold(within(card).getByRole("button", { name: "Entfernen" }));
    expect(await screen.findByText(/Noch kein Minispiel importiert/)).toBeVisible();
    expect(calls.filter((call) => call.method === "DELETE")).toHaveLength(1);
  });

  it("[MG-26] the admin chooses a person with results and holds Zurücksetzen to reset their results in the game", async () => {
    const played = {
      ...puzzle,
      stats: {
        players: 2,
        attempts: 3,
        completions: [],
        people: [
          { id: 1, name: "Anna", username: "anna" },
          { id: 2, name: "Ben", username: null },
        ],
      },
    };
    const calls = fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/minigames": () => ({ status: 200, body: { games: [played] } }),
      "DELETE /api/admin/minigames/puzzle/people/2": () => ({
        status: 200,
        body: {
          games: [
            {
              ...played,
              stats: { ...played.stats, people: [{ id: 1, name: "Anna", username: "anna" }] },
            },
          ],
        },
      }),
    });
    renderAt("/admin/minigames");
    const card = (await screen.findByText("Hochzeitspuzzle")).closest("section");
    if (!card) throw new Error("no card");
    const reset = within(card).getByRole("button", { name: "Zurücksetzen" });
    // Nobody is chosen yet: the button is off.
    expect(reset).toBeDisabled();
    fireEvent.change(within(card).getByRole("combobox", { name: "Person" }), {
      target: { value: "2" },
    });
    expect(reset).toBeEnabled();
    user.click(reset);
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
    hold(reset);
    expect(
      await screen.findByText("Die Ergebnisse von Ben in «Hochzeitspuzzle» wurden zurückgesetzt."),
    ).toBeVisible();
    expect(calls.filter((call) => call.method === "DELETE")).toHaveLength(1);
    expect(within(card).queryByRole("option", { name: "Ben" })).toBeNull();
  });

  it("[MG-26] people with the same name are told apart by their username, or their number without one", async () => {
    const played = {
      ...puzzle,
      stats: {
        players: 3,
        attempts: 3,
        completions: [],
        people: [
          { id: 1, name: "Anna", username: "anna.m" },
          { id: 2, name: "Anna", username: null },
          { id: 3, name: "Ben", username: "ben" },
        ],
      },
    };
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/minigames": () => ({ status: 200, body: { games: [played] } }),
    });
    renderAt("/admin/minigames");
    const card = (await screen.findByText("Hochzeitspuzzle")).closest("section");
    if (!card) throw new Error("no card");
    expect(within(card).getByRole("option", { name: "Anna (anna.m)" })).toBeVisible();
    expect(within(card).getByRole("option", { name: "Anna (#2)" })).toBeVisible();
    expect(within(card).getByRole("option", { name: "Ben" })).toBeVisible();
  });

  it("[MG-26] a game without results offers no reset", async () => {
    fakeBackend({
      "GET /api/session": asAdmin,
      "GET /api/admin/minigames": () => ({ status: 200, body: { games: [puzzle] } }),
    });
    renderAt("/admin/minigames");
    expect(await screen.findByText("Hochzeitspuzzle")).toBeVisible();
    expect(screen.queryByText("Ergebnisse zurücksetzen")).toBeNull();
  });
});
