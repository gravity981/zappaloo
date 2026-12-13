// "Minispiele" (sw-architecture.md 4.6; WEB-05, MG-09, MG-10, MG-13; UX mock `highscores`) and its entry in
// "Mehr", with a fake backend; the score formats as unit tests.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { MinigameRankingGame, MinigameRankingVariant } from "@zappaloo/shared";
import { initI18n } from "../i18n/i18n.ts";
import { anna, event, fakeBackend, renderAt } from "../test/backend.tsx";
import { formatScore, requiredNames } from "./games.ts";

beforeAll(async () => {
  await initI18n();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const asAnna = () => ({ status: 200, body: { user: anna, csrfToken: "csrf-1" } });
const world = {
  version: "w1",
  name: "Testwelt",
  startMap: "kirche",
  tileWidth: 64,
  tileHeight: 32,
  maps: ["kirche"],
  figures: [],
  actions: [],
};

const top = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    rank: index + 1,
    name: `Gast ${String(index + 1)}`,
    score: 60_000 + index * 1000,
    me: false,
  }));

const puzzle: MinigameRankingGame = {
  id: "puzzle",
  name: "Hochzeitspuzzle",
  version: "1.0.0",
  description: "Setz das Bild des Brautpaars zusammen.",
  orientation: "any",
  thumbnail: null,
  entrypoint: "/minigames/puzzle/imp1/game/index.html",
  scoring: { type: "time", ranking: "ascending" },
  variantLabel: "Schwierigkeit",
  variants: [
    {
      id: "leicht",
      name: "Leicht",
      requires: [],
      unlocked: true,
      attempts: 4,
      best: 112_300,
      completed: true,
      completions: 12,
      leaderboard: { entries: top(10), me: { rank: 14, score: 112_300 } },
    },
    {
      id: "schwer",
      name: "Schwer",
      requires: ["leicht", "mittel"],
      unlocked: false,
      attempts: 0,
      best: null,
      completed: false,
      completions: 1,
      leaderboard: {
        entries: [{ rank: 1, name: "Lukas", score: 300_000, me: false }],
        me: null,
      },
    },
    {
      id: "mittel",
      name: "Mittel",
      requires: [],
      unlocked: true,
      attempts: 1,
      best: 90_000,
      completed: true,
      completions: 3,
      leaderboard: {
        entries: [
          { rank: 1, name: "Anna", score: 90_000, me: true },
          { rank: 2, name: "Ben", score: 95_000, me: false },
        ],
        me: { rank: 1, score: 90_000 },
      },
    },
  ],
};

const [leicht, schwer] = puzzle.variants as [MinigameRankingVariant, MinigameRankingVariant];

const riddle: MinigameRankingGame = {
  ...puzzle,
  id: "raetsel",
  name: "Brauträtsel",
  description: "Rätsel rund um das Brautpaar.",
  scoring: { type: "completion", ranking: "none" },
  variantLabel: "Rätsel",
  variants: [
    { ...leicht, id: "r1", name: "Rätsel 1", completions: 18, leaderboard: null },
    {
      ...leicht,
      id: "r2",
      name: "Rätsel 2",
      completed: false,
      attempts: 2,
      completions: 2,
      leaderboard: null,
    },
  ],
};

function rankingsBackend(games: MinigameRankingGame[], extra = {}) {
  return fakeBackend({
    "GET /api/session": asAnna,
    "GET /api/world": () => ({ status: 200, body: world }),
    "GET /api/minigames/rankings": () => ({ status: 200, body: { games } }),
    ...extra,
  });
}

describe("the score on the page (4.1 Scoring)", () => {
  it("[MG-10] a time shows as m:ss.cc, a number with the language's grouping and its unit", () => {
    expect(formatScore(112_300, { type: "time", ranking: "ascending" }, "de")).toBe("1:52.30");
    expect(formatScore(0, { type: "time", ranking: "ascending" }, "de")).toBe("0:00.00");
    expect(formatScore(4_820, { type: "points", ranking: "descending" }, "de")).toBe("4.820");
    expect(formatScore(412.5, { type: "distance", ranking: "descending", unit: "m" }, "de")).toBe(
      "412,5 m",
    );
    expect(formatScore(37, { type: "moves", ranking: "ascending" }, "de")).toBe("37");
  });

  it("[WEB-05] a locked variant names the variants it requires, as a list in the language", () => {
    expect(requiredNames(puzzle, schwer, "de")).toBe("Leicht und Mittel");
  });
});

describe("the page Minispiele", () => {
  it("[WEB-05][MG-09][MG-10] the leaderboard of the first variant: the top 10, the guest's own row below a gap, and their best, rank and attempts in it", async () => {
    rankingsBackend([puzzle]);
    renderAt("/games");
    expect(await screen.findByRole("heading", { name: "Minispiele" })).toBeVisible();
    expect(await screen.findByText("Hochzeitspuzzle")).toBeVisible();
    // One game: no chips to choose it.
    expect(screen.queryByRole("group", { name: "Spiel" })).toBeNull();
    const table = screen.getByTestId("games-leaderboard");
    const rows = within(table).getAllByRole("row");
    // The heading, 10 entries and the guest's own row; the gap «…» is hidden from screen readers.
    expect(rows).toHaveLength(12);
    expect(table).toHaveTextContent("…");
    expect(within(table).getByRole("columnheader", { name: "Zeit" })).toBeVisible();
    expect(rows[1]).toHaveTextContent("Gast 1");
    expect(rows[1]).toHaveTextContent("1:00.00");
    const own = rows.at(-1);
    expect(own).toHaveClass("me");
    expect(own).toHaveTextContent("14");
    expect(own).toHaveTextContent("Anna");
    expect(own).toHaveTextContent("1:52.30");
    const card = screen.getByTestId("games-own");
    expect(card).toHaveTextContent("1:52.30 · Rang 14");
    expect(card).toHaveTextContent("4 Versuche in «Leicht»");
  });

  it("[WEB-05][MG-09] the chips of the variants choose the leaderboard; the guest's own row among the top entries is highlighted", async () => {
    rankingsBackend([puzzle]);
    renderAt("/games");
    const chips = await screen.findByRole("group", { name: "Schwierigkeit" });
    fireEvent.click(within(chips).getByRole("button", { name: "Mittel" }));
    const rows = within(screen.getByTestId("games-leaderboard")).getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveClass("me");
    expect(screen.getByTestId("games-own")).toHaveTextContent("1:30.00 · Rang 1");
    expect(screen.getByTestId("games-own")).toHaveTextContent("1 Versuch in «Mittel»");
  });

  it("[WEB-05] a locked variant is greyed with a lock and can still be chosen; it says what unlocks it", async () => {
    rankingsBackend([puzzle]);
    renderAt("/games");
    const locked = await screen.findByRole("button", { name: "Schwer (gesperrt)" });
    expect(locked).toHaveClass("locked");
    expect(locked).toBeEnabled();
    fireEvent.click(locked);
    expect(screen.getByTestId("games-locked")).toHaveTextContent(
      "Freigeschaltet, wenn du Leicht und Mittel geschafft hast.",
    );
    expect(screen.getByTestId("games-leaderboard")).toHaveTextContent("Lukas");
    expect(screen.getByTestId("games-own")).toHaveTextContent("Noch kein Ergebnis");
    expect(screen.getByTestId("games-own")).toHaveTextContent("Schwer ist noch gesperrt.");
  });

  it("[WEB-05] with several games, chips choose the game; a game without ranking shows who completed each variant", async () => {
    rankingsBackend([puzzle, riddle]);
    renderAt("/games");
    const games = await screen.findByRole("group", { name: "Spiel" });
    fireEvent.click(within(games).getByRole("button", { name: "Brauträtsel" }));
    expect(screen.queryByTestId("games-leaderboard")).toBeNull();
    expect(screen.getByText("Geschafft von 18 Personen")).toBeVisible();
    expect(screen.getByText("Geschafft von 2 Personen")).toBeVisible();
    expect(screen.getByText("Noch nicht")).toBeVisible();
    expect(screen.getByTestId("games-own")).toHaveTextContent("1 von 2 geschafft");
  });

  it("[WEB-05][MG-10] a locked variant of a game without ranking shows the lock and what unlocks it", async () => {
    const [first, second] = riddle.variants as [MinigameRankingVariant, MinigameRankingVariant];
    rankingsBackend([
      { ...riddle, variants: [first, { ...second, unlocked: false, requires: [first.id] }] },
    ]);
    renderAt("/games");
    expect(await screen.findByTestId("games-locked")).toHaveTextContent(
      "Freigeschaltet, wenn du Rätsel 1 geschafft hast.",
    );
  });

  it("[WEB-05] the card of a game is a region named by the game", async () => {
    rankingsBackend([puzzle]);
    renderAt("/games");
    expect(await screen.findByRole("region", { name: "Hochzeitspuzzle" })).toBeVisible();
  });

  it("[WEB-05] without an active game the page says so", async () => {
    rankingsBackend([]);
    renderAt("/games");
    expect(
      await screen.findByText("Gerade gibt es keine Spiele. Schau später wieder vorbei."),
    ).toBeVisible();
  });

  it("[MG-13] Jetzt spielen opens the game full screen in a sandboxed frame, without a confirmation", async () => {
    rankingsBackend([puzzle]);
    renderAt("/games");
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    fireEvent.click(await screen.findByRole("button", { name: "Jetzt spielen" }));
    const frame = within(screen.getByTestId("minigame-overlay")).getByTitle("Hochzeitspuzzle");
    expect(frame).toHaveAttribute("src", "/minigames/puzzle/imp1/game/index.html");
    expect(frame).toHaveAttribute("sandbox", "allow-scripts");
    expect(screen.queryByRole("button", { name: "Spielen" })).toBeNull();
  });

  it("[WEB-05] with the feature off the page leads back to Mehr", async () => {
    fakeBackend({
      "GET /api/session": asAnna,
      "GET /api/world": () => ({ status: 200, body: world }),
      "GET /api/event": () => ({
        status: 200,
        body: { ...event, features: { ...event.features, minigames: false } },
      }),
    });
    renderAt("/games");
    expect(await screen.findByRole("heading", { name: "Mehr" })).toBeVisible();
  });

  it("[WEB-05] with the guests' access to the world off the page leads back to Mehr", async () => {
    rankingsBackend([puzzle], {
      "GET /api/minigames/rankings": () => ({
        status: 403,
        body: { error: { code: "world_access_disabled", message: "off" } },
      }),
    });
    renderAt("/games");
    expect(await screen.findByRole("heading", { name: "Mehr" })).toBeVisible();
  });
});

describe("the font of the own result", () => {
  it("[MG-10][GAME-61] «Deine Bestleistung» and «Dein Stand» use the countdown's number font, not the heading font", () => {
    const css = readFileSync(join(import.meta.dirname, "../app/ui.css"), "utf8");
    expect(css).toMatch(/\.games-own > b\.h2 \{[^}]*font-family: var\(--a-number-font\);/);
    expect(css).toMatch(/\.countdown-days \{[^}]*font-family: var\(--a-number-font\);/);
  });
});

describe("the entry in Mehr (WEB-05)", () => {
  it("[WEB-05] Mehr lists Minispiele while the minigames are on and the world is open", async () => {
    rankingsBackend([puzzle]);
    renderAt("/mehr");
    expect(await screen.findByRole("link", { name: "Minispiele" })).toHaveAttribute(
      "href",
      "/games",
    );
  });

  it("[WEB-05] Mehr has no entry while the world is not open to the guest", async () => {
    fakeBackend({ "GET /api/session": asAnna });
    renderAt("/mehr");
    expect(await screen.findByRole("link", { name: "Mein Profil" })).toBeVisible();
    await waitFor(() => {
      expect(screen.queryByRole("link", { name: "Minispiele" })).toBeNull();
    });
  });

  it("[WEB-05] Mehr has no entry while the feature Minispiele is off", async () => {
    fakeBackend({
      "GET /api/session": asAnna,
      "GET /api/world": () => ({ status: 200, body: world }),
      "GET /api/event": () => ({
        status: 200,
        body: { ...event, features: { ...event.features, minigames: false } },
      }),
    });
    renderAt("/mehr");
    expect(await screen.findByRole("link", { name: "Mein Profil" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Minispiele" })).toBeNull();
  });
});

describe("reading the page again after a game (MG-13)", () => {
  it("[MG-13] the game shown stays shown when the rankings are read again, also when another game came first meanwhile", async () => {
    let games = [puzzle];
    fakeBackend({
      "GET /api/session": asAnna,
      "GET /api/world": () => ({ status: 200, body: world }),
      "GET /api/minigames/rankings": () => ({ status: 200, body: { games } }),
    });
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    renderAt("/games");
    const play = await screen.findByRole("button", { name: "Jetzt spielen" });
    // Meanwhile another game was switched on and comes first.
    games = [riddle, puzzle];
    // The frame of the test never greets the SDK: after 10 s the overlay offers its way back, which closes it.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      fireEvent.click(play);
      act(() => {
        vi.advanceTimersByTime(10_000);
      });
    } finally {
      vi.useRealTimers();
    }
    fireEvent.click(screen.getByRole("button", { name: "Zurück" }));
    expect(await screen.findByRole("group", { name: "Spiel" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Hochzeitspuzzle" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByTestId("games-leaderboard")).toBeVisible();
  });
});

describe("the entry Erlebniswelt (GAME-61)", () => {
  const board = (available: boolean, me: { rank: number; score: number } | null, entries = 2) => ({
    status: 200,
    body: {
      available,
      leaderboard: {
        entries: Array.from({ length: entries }, (_, index) => ({
          rank: index + 1,
          name: index === 1 && me?.rank === 2 ? "Anna" : `Gast ${String(index + 1)}`,
          score: 5 - index,
          me: index === 1 && me?.rank === 2,
        })),
        me,
      },
    },
  });

  it("[GAME-61] comes first, above the games, with the text, the leaderboard with the guest's own row and the line with their score", async () => {
    rankingsBackend([puzzle], {
      "GET /api/world/leaderboard": () => board(true, { rank: 2, score: 4 }),
    });
    renderAt("/games");
    expect(await screen.findByRole("heading", { name: "Minispiele" })).toBeVisible();
    const entry = await screen.findByTestId("games-world");
    expect(entry).toHaveTextContent("Erlebniswelt");
    expect(entry).toHaveTextContent(
      "Entdecke die Welt, sammle Fundstücke und löse Aufgaben. Wer am meisten abgeschlossen hat, steht oben.",
    );
    // Above the first game.
    const game = await screen.findByText("Hochzeitspuzzle");
    expect(entry.compareDocumentPosition(game) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const table = within(entry).getByTestId("games-world-leaderboard");
    expect(within(table).getByRole("columnheader", { name: "Entdeckungen" })).toBeVisible();
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[2]).toHaveClass("me");
    expect(rows[2]).toHaveTextContent("Anna");
    expect(screen.getByTestId("games-world-own")).toHaveTextContent(
      "Deine abgeschlossenen Entdeckungen: 4",
    );
    expect(screen.getByRole("link", { name: "In die Erlebniswelt" })).toHaveAttribute(
      "href",
      "/game",
    );
  });

  it("[GAME-61] a guest without a score sees 0 and is not in the table; an empty board says so", async () => {
    rankingsBackend([puzzle], {
      "GET /api/world/leaderboard": () => board(true, null, 0),
    });
    renderAt("/games");
    const own = await screen.findByTestId("games-world-own");
    expect(own).toHaveTextContent("Deine abgeschlossenen Entdeckungen: 0");
    expect(screen.queryByTestId("games-world-leaderboard")).toBeNull();
    expect(screen.getByTestId("games-world")).toHaveTextContent(
      "Noch niemand hat eine Entdeckung abgeschlossen.",
    );
  });

  it("[GAME-61] is not shown when the world has no quests and no sets, or when it cannot be read; the games stay", async () => {
    rankingsBackend([puzzle], {
      "GET /api/world/leaderboard": () => board(false, null, 0),
    });
    renderAt("/games");
    expect(await screen.findByText("Hochzeitspuzzle")).toBeVisible();
    expect(screen.queryByTestId("games-world")).toBeNull();
    expect(screen.queryByText("Dein Stand")).toBeNull();
  });
});
