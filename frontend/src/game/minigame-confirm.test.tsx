// The confirmation before a minigame starts from the game world (MG-24; UX mock `game`, state "Minispiel starten").
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { MinigamePlayItem } from "@zappaloo/shared";
import { initI18n } from "../i18n/i18n.ts";
import MinigameConfirm from "./MinigameConfirm.tsx";

beforeAll(async () => {
  await initI18n();
});

const game: MinigamePlayItem = {
  id: "puzzle",
  name: "Das Puzzle",
  version: "1.0.0",
  description: "Setze das Bild wieder zusammen.",
  orientation: "any",
  thumbnail: "/minigames/puzzle/abc/preview/thumbnail.png",
  entrypoint: "/minigames/puzzle/abc/game/index.html",
};

async function open(overrides: Partial<MinigamePlayItem> = {}) {
  const onPlay = vi.fn();
  const onCancel = vi.fn();
  render(<MinigameConfirm game={{ ...game, ...overrides }} onPlay={onPlay} onCancel={onCancel} />);
  // The box takes taps only after it has settled, so the tap that opened it is not its own.
  await waitFor(() => {
    expect(screen.getByTestId("minigame-confirm-layer")).toHaveAttribute("data-settled", "true");
  });
  return { onPlay, onCancel };
}

describe("the confirmation before a minigame (MG-24)", () => {
  it("[MG-24] shows the thumbnail, the name and the description, with Spielen focused", async () => {
    await open();
    const box = screen.getByRole("dialog", { name: "Das Puzzle" });
    expect(box).toHaveTextContent("Das Puzzle");
    expect(box).toHaveTextContent("Setze das Bild wieder zusammen.");
    expect(box.querySelector("img")).toHaveAttribute("src", game.thumbnail);
    expect(screen.getByRole("button", { name: "Spielen" })).toHaveFocus();
  });

  it("[MG-24] a game without a thumbnail shows the first letter of its name", async () => {
    await open({ thumbnail: null });
    expect(screen.getByRole("dialog").querySelector("img")).toBeNull();
    expect(screen.getByRole("dialog")).toHaveTextContent("D");
  });

  it("[MG-24] only Spielen starts the game", async () => {
    const { onPlay, onCancel } = await open();
    fireEvent.click(screen.getByRole("button", { name: "Spielen" }));
    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("[MG-24] Abbrechen, Escape and a tap beside the box leave the world untouched", async () => {
    const { onPlay, onCancel } = await open();
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByTestId("minigame-confirm-layer"));
    expect(onCancel).toHaveBeenCalledTimes(3);
    expect(onPlay).not.toHaveBeenCalled();
  });

  it("[MG-24] a tap on the box's text or picture does nothing", async () => {
    const { onPlay, onCancel } = await open();
    fireEvent.click(screen.getByText("Setze das Bild wieder zusammen."));
    fireEvent.click(screen.getByRole("dialog"));
    expect(onPlay).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("[MG-24] the tap that opened the box does not start the game or close it again", () => {
    const onPlay = vi.fn();
    const onCancel = vi.fn();
    render(<MinigameConfirm game={game} onPlay={onPlay} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole("button", { name: "Spielen" }));
    fireEvent.click(screen.getByTestId("minigame-confirm-layer"));
    expect(onPlay).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });
});
