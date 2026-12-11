// The minigame over the whole screen (MG-01, MG-04, MG-12, MG-24; sw-architecture.md 4.2).
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { MinigamePlayItem } from "@zappaloo/shared";
import { initI18n } from "../i18n/i18n.ts";
import MinigameOverlay from "./MinigameOverlay.tsx";
import { SpikeBackend } from "./spike-backend.ts";

beforeAll(async () => {
  await initI18n();
});
afterEach(() => {
  vi.unstubAllGlobals();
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
  const backend = new SpikeBackend("Anna", { id: game.id, version: game.version });
  return render(<MinigameOverlay game={game} backend={backend} onClose={onClose} />);
};

describe("the minigame overlay", () => {
  it("[MG-04][MG-01] the game runs in a frame without an origin, on its own entrypoint", () => {
    stubOrientation(false);
    renderGame(vi.fn());
    const frame = screen.getByTitle("Puzzle");
    // `allow-scripts` alone: no `allow-same-origin`, so the game has no access to the app's cookies or storage.
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
    expect(frame.getAttribute("src")).toBe(game.entrypoint);
  });

  it("[MG-24] the close button is there from the first moment and closes the overlay", async () => {
    stubOrientation(false);
    const onClose = vi.fn();
    renderGame(onClose);
    fireEvent.click(screen.getByRole("button", { name: "Schliessen" }));
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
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
