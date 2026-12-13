// The pickup toast in the game (GAME-60): its live region is always there, and the toast hides while the game is paused
// (a dialogue, the discovery log or a page stands in front). The engine, the world data and the requests are replaced
// by stand-ins: the engine is tested elsewhere.
import { act, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { initI18n } from "../i18n/i18n.ts";
import { SessionContext, type SessionState } from "../app/session.ts";

interface Collection {
  mapId: string;
  object: string;
}
const engine = {
  onCollect: undefined as undefined | ((collection: Collection) => void),
};
vi.mock("@zappaloo/game-engine", () => ({
  applyQuestChanges: vi.fn(),
  createGame: (options: { host: { onCollect: (collection: Collection) => void } }) => {
    engine.onCollect = options.host.onCollect;
    return { destroy: vi.fn() };
  },
  entryPoint: () => ({ mapId: "garten", spawn: "start" }),
  setGameFigure: vi.fn(),
  setGamePaused: vi.fn(),
  setGamePlayerHeld: vi.fn(),
  setGameGuestDialogue: vi.fn(),
  setGameSound: vi.fn(),
}));
vi.mock("./world-data.ts", () => ({
  loadWorld: () =>
    Promise.resolve({ maps: new Map(), figures: [], collected: new Set(), actions: [] }),
  worldBase: () => "",
}));
vi.mock("./minigame-availability.ts", () => ({
  activeMinigames: () => Promise.resolve(new Map()),
  hideUnavailableMinigames: vi.fn(),
}));
vi.mock("./reduced-motion.ts", () => ({ prefersReducedMotion: () => false }));
vi.mock("../app/api.ts", () => ({
  apiRequest: (method: string, path: string) =>
    Promise.resolve(
      method === "POST" && path.startsWith("/api/world/collectibles/")
        ? {
            ok: true,
            status: 200,
            body: {
              unlocked: [],
              set: {
                id: "ringe",
                label: "Ringe",
                found: 1,
                total: 2,
                icon: null,
                shown: true,
                quest: null,
              },
            },
          }
        : { ok: false, status: 500, body: null },
    ),
}));
vi.mock("./test-hook.ts", () => ({
  exposeGame: vi.fn(),
  exposeState: vi.fn(),
  seedRandomForTests: vi.fn(),
}));

import GameCanvas from "./GameCanvas.tsx";

beforeAll(async () => {
  await initI18n();
});

const session = { user: { id: "me" }, csrfToken: "c" } as unknown as SessionState;
const wrap = (children: ReactNode) => (
  <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
);
const canvas = (paused: boolean, talkingGuest?: string) =>
  wrap(
    <GameCanvas
      paused={paused}
      talkingGuest={talkingGuest}
      sound={{ on: false, hushed: false }}
      onActivate={vi.fn()}
    />,
  );

describe("the pickup toast over the game (GAME-60)", () => {
  it("[GAME-60] the live region is there before any find, the toast shows in it, and hides while the game is paused or a guest dialogue is open", async () => {
    const { rerender } = render(canvas(false));
    await screen.findByTestId("game-canvas");
    // Empty, but present, so that a screen reader announces the toast that appears in it.
    const live = screen.getByRole("status");
    expect(live).toHaveClass("pickup-toast-live");
    expect(live).toBeEmptyDOMElement();

    act(() => {
      engine.onCollect?.({ mapId: "garten", object: "ring-1" });
    });
    // The first render of the game can be slow under load: more time than the default second.
    await waitFor(
      () => {
        expect(live).toHaveTextContent("RingeSammelobjekt gefunden1 von 2 gefunden");
      },
      { timeout: 5_000 },
    );

    // A dialogue, the log or a page pauses the game: the toast does not stand frozen above it.
    rerender(canvas(true));
    expect(screen.getByRole("status")).toBe(live);
    expect(live).toBeEmptyDOMElement();
    rerender(canvas(false));
    expect(live).toHaveTextContent("Ringe");

    // A guest dialogue (PRES-10) does not pause the game, but the toast does not stand above it either.
    rerender(canvas(false, "guest-1"));
    expect(live).toBeEmptyDOMElement();
    rerender(canvas(false));
    expect(live).toHaveTextContent("Ringe");
  });
});
