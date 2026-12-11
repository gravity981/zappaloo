// The minigame over the whole screen (MG-01, MG-04, MG-12, MG-24; sw-architecture.md 4.2).
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MINIGAME_CHANNEL, MINIGAME_PROTOCOL } from "@zappaloo/shared";
import type { MinigameBackend, MinigamePlayItem, ZappalooSession } from "@zappaloo/shared";
import { initI18n } from "../i18n/i18n.ts";
import MinigameOverlay from "./MinigameOverlay.tsx";
import { minigameApiBase, serverMinigameBackend } from "./minigame-backend.ts";

beforeAll(async () => {
  await initI18n();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const game: MinigamePlayItem = {
  id: "puzzle",
  name: "Puzzle",
  version: "1.0.0",
  description: "Ein Puzzle",
  orientation: "landscape",
  thumbnail: null,
  entrypoint: "/minigames/puzzle/abc/game/index.html",
};

/** `matchMedia` for an upright (portrait) or a landscape window. */
function stubOrientation(upright: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: query.includes("portrait") ? upright : !upright,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

const renderGame = (onClose: () => void) => {
  const backend = serverMinigameBackend({
    base: minigameApiBase(game.id, "play"),
    csrfToken: null,
  });
  return render(<MinigameOverlay game={game} backend={backend} onClose={onClose} />);
};

const SESSION: ZappalooSession = {
  sdkVersion: 1,
  mode: "play",
  player: { name: "Anna" },
  game: { id: "puzzle", version: "1.0.0" },
  stats: [],
  progress: null,
  capabilities: { progress: false, leaderboard: false },
};

function fakeBackend() {
  return {
    init: vi.fn(() => Promise.resolve(SESSION)),
    start: vi.fn(),
    finish: vi.fn(),
    saveProgress: vi.fn(),
    getLeaderboard: vi.fn(),
  } satisfies MinigameBackend;
}

/** The SDK in the frame greets the host; returns the port of the welcome, as the game would hold it. */
function greet(): MessagePort {
  const frame = screen.getByTitle<HTMLIFrameElement>("Puzzle").contentWindow;
  if (frame === null) throw new Error("no frame window");
  const sent = vi.spyOn(frame, "postMessage");
  act(() => {
    window.dispatchEvent(
      new MessageEvent("message", {
        source: frame,
        data: { channel: MINIGAME_CHANNEL, protocol: MINIGAME_PROTOCOL, type: "hello" },
      }),
    );
  });
  // The host calls postMessage(message, "*", [port]); the DOM types know the two-argument form only.
  const transfer = (sent.mock.calls[0] as unknown[] | undefined)?.[2] as MessagePort[] | undefined;
  const port = transfer?.[0];
  if (port === undefined) throw new Error("no welcome");
  return port;
}

describe("the minigame overlay", () => {
  it("[MG-04][MG-01] the game runs in a frame without an origin, on its own entrypoint", () => {
    stubOrientation(false);
    renderGame(vi.fn());
    const frame = screen.getByTitle("Puzzle");
    // `allow-scripts` alone: no `allow-same-origin`, so the game has no access to the app's cookies or storage.
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
    expect(frame.getAttribute("src")).toBe(game.entrypoint);
  });

  it("[MG-24] the platform adds no close button to a game that has loaded", () => {
    stubOrientation(false);
    renderGame(vi.fn());
    greet();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("[MG-24][MG-01] the game closes itself with exit(): the overlay sends closing, waits for the game's last calls and closes", async () => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
    });
    stubOrientation(false);
    const onClose = vi.fn();
    renderGame(onClose);
    const port = greet();
    const events: unknown[] = [];
    port.onmessage = (event: MessageEvent) => {
      events.push(event.data);
    };
    port.postMessage({ protocol: MINIGAME_PROTOCOL, notify: "exit" });
    await vi.waitFor(() => {
      expect(events).toContainEqual({ protocol: MINIGAME_PROTOCOL, event: "closing" });
    });
    expect(onClose).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(2_100));
    expect(onClose).toHaveBeenCalledOnce();
    port.close();
  });

  it("[MG-22][MG-24] a render with a new backend keeps the game's port: the game's calls reach the current backend", async () => {
    stubOrientation(false);
    const first = fakeBackend();
    const second = fakeBackend();
    const view = render(<MinigameOverlay game={game} backend={first} onClose={vi.fn()} />);
    const port = greet();
    view.rerender(<MinigameOverlay game={game} backend={second} onClose={vi.fn()} />);
    const answer = new Promise<unknown>((resolve) => {
      port.onmessage = (event: MessageEvent) => {
        resolve(event.data);
      };
    });
    port.postMessage({ protocol: MINIGAME_PROTOCOL, id: 1, method: "init" });
    await expect(answer).resolves.toMatchObject({ id: 1, ok: true });
    expect(second.init).toHaveBeenCalledOnce();
    expect(first.init).not.toHaveBeenCalled();
    port.close();
  });

  it("[MG-24] a game that does not greet the SDK within 10 s gets «Zurück zur Welt», which closes the overlay at once", () => {
    vi.useFakeTimers();
    stubOrientation(false);
    const onClose = vi.fn();
    renderGame(onClose);
    act(() => {
      vi.advanceTimersByTime(9_000);
    });
    expect(screen.queryByRole("button")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Das Spiel lädt nicht.");
    fireEvent.click(screen.getByRole("button", { name: "Zurück zur Welt" }));
    return vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  it("[MG-12] a landscape game on an upright phone asks to turn the phone; on a landscape screen it does not", () => {
    stubOrientation(true);
    const upright = renderGame(vi.fn());
    expect(screen.getByRole("status")).toHaveTextContent("quer");
    upright.unmount();

    stubOrientation(false);
    renderGame(vi.fn());
    expect(screen.queryByRole("status")).toBeNull();
  });
});
