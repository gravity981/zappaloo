// The cards of achievements a minigame unlocked show in the world only once it is entered (ACH-07). The engine, the
// world data and the requests are replaced by stand-ins: the engine is tested elsewhere.
import { act, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { initI18n } from "../i18n/i18n.ts";
import { SessionContext, type SessionState } from "../app/session.ts";

const engine = { onEntered: undefined as undefined | (() => void) };
vi.mock("@zappaloo/game-engine", () => ({
  applyQuestChanges: vi.fn(),
  createGame: (options: { host: { onEntered: () => void } }) => {
    engine.onEntered = options.host.onEntered;
    return { destroy: vi.fn() };
  },
  entryPoint: () => ({ mapId: "kirche", spawn: "start" }),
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
vi.mock("../app/api.ts", () => ({
  apiRequest: () => Promise.resolve({ ok: false, status: 500, body: null }),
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
const ringe = { id: "minigames:ringe", title: "Ringe", picture: "/ringe.png" };
const wrap = (children: ReactNode) => (
  <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
);

describe("the card of an achievement a minigame unlocked", () => {
  it("[ACH-07] shows in the world only once it is entered, not while the world is still loading", async () => {
    render(
      wrap(
        <GameCanvas
          paused={false}
          sound={{ on: false, hushed: false }}
          onActivate={vi.fn()}
          unlockedBefore={[ringe]}
        />,
      ),
    );
    await screen.findByTestId("game-canvas");
    expect(engine.onEntered).toBeDefined();
    expect(screen.queryByRole("dialog", { name: "Ringe" })).toBeNull();
    act(() => {
      engine.onEntered?.();
    });
    expect(await screen.findByRole("dialog", { name: "Ringe" })).toBeInTheDocument();
  });
});
