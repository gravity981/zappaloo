// The guests a player meets (ACH-08): opening a guest dialogue reports the guest to the server, and the card of an
// achievement it unlocks shows once the guest dialogue is closed (ACH-04). The engine, the world data and the requests
// are replaced by stand-ins: the engine is tested elsewhere.
import { act, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { GuestFigure } from "@zappaloo/shared";
import { initI18n } from "../i18n/i18n.ts";
import { SessionContext, type SessionState } from "../app/session.ts";

const engine = {
  onEntered: undefined as undefined | (() => void),
  onGuestTalk: undefined as undefined | ((guest: GuestFigure) => void),
};
vi.mock("@zappaloo/game-engine", () => ({
  applyQuestChanges: vi.fn(),
  createGame: (options: {
    host: { onEntered: () => void; onGuestTalk: (guest: GuestFigure) => void };
  }) => {
    engine.onEntered = options.host.onEntered;
    engine.onGuestTalk = options.host.onGuestTalk;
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
const requests: { method: string; path: string }[] = [];
const gesellig = { id: "g", title: "Gesellig", picture: "/g.png" };
vi.mock("../app/api.ts", () => ({
  apiRequest: (method: string, path: string) => {
    requests.push({ method, path });
    if (path.endsWith("/meet")) {
      return Promise.resolve({ ok: true, status: 200, body: { unlocked: [gesellig] } });
    }
    return Promise.resolve({ ok: false, status: 500, body: null });
  },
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

const session = { user: { id: 7 }, csrfToken: "c" } as unknown as SessionState;
const wrap = (children: ReactNode) => (
  <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
);
const ben: GuestFigure = {
  id: "u12",
  name: "Ben",
  figure: "wedding-guest",
  greeting: null,
  badge: null,
  line: null,
  photo: null,
};

describe("meeting a guest in the world (ACH-08)", () => {
  it("[ACH-08][ACH-04] opening a guest dialogue reports the guest, and the card of what it unlocked waits until the dialogue is closed", async () => {
    const onGuestTalk = vi.fn();
    const canvas = (talkingGuest: string | undefined) => (
      <GameCanvas
        paused={false}
        sound={{ on: false, hushed: false }}
        onActivate={vi.fn()}
        onGuestTalk={onGuestTalk}
        talkingGuest={talkingGuest}
      />
    );
    const { rerender } = render(wrap(canvas(undefined)));
    await screen.findByTestId("game-canvas");
    // The game is made once the world has loaded, which may come after the canvas.
    await waitFor(() => {
      expect(engine.onGuestTalk).toBeDefined();
    });
    act(() => {
      engine.onEntered?.();
    });

    // The engine reports the tap on the bubble; the page opens the guest dialogue.
    act(() => {
      engine.onGuestTalk?.(ben);
    });
    expect(onGuestTalk).toHaveBeenCalledWith(ben);
    rerender(wrap(canvas(ben.id)));
    await waitFor(() => {
      expect(requests).toContainEqual({ method: "POST", path: "/api/world/guests/u12/meet" });
    });
    // While the guest dialogue is open, the card waits.
    expect(screen.queryByRole("dialog", { name: "Gesellig" })).toBeNull();
    rerender(wrap(canvas(undefined)));
    expect(await screen.findByRole("dialog", { name: "Gesellig" })).toBeInTheDocument();
  });
});
