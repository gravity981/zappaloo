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

/** The server's list of active games: by default the game as the world knows it. */
type ReadGames = () => Promise<ReadonlyMap<string, MinigamePlayItem> | null>;
const serverHas =
  (...games: MinigamePlayItem[]): ReadGames =>
  () =>
    Promise.resolve(new Map(games.map((item) => [item.id, item])));

async function open(overrides: Partial<MinigamePlayItem> = {}, readGames?: ReadGames) {
  const onPlay = vi.fn();
  const onCancel = vi.fn();
  const known = { ...game, ...overrides };
  render(
    <MinigameConfirm
      game={known}
      onPlay={onPlay}
      onCancel={onCancel}
      readGames={readGames ?? serverHas(known)}
    />,
  );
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
    expect(box).toHaveAttribute("aria-modal", "true");
    expect(box).toHaveAccessibleDescription("Setze das Bild wieder zusammen.");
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
    await waitFor(() => {
      expect(onPlay).toHaveBeenCalledTimes(1);
    });
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("[MG-24][MG-17] starts the game at the address of its current import, also after a new version since the world loaded", async () => {
    const newer = {
      ...game,
      version: "1.1.0",
      entrypoint: "/minigames/puzzle/def/game/index.html",
    };
    const { onPlay } = await open({}, serverHas(newer));
    fireEvent.click(screen.getByRole("button", { name: "Spielen" }));
    await waitFor(() => {
      expect(onPlay).toHaveBeenCalledWith(newer);
    });
  });

  it("[MG-24][MG-21] a game switched off or removed since the world loaded is not started: the box says so", async () => {
    const { onPlay } = await open({}, serverHas());
    fireEvent.click(screen.getByRole("button", { name: "Spielen" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Dieses Spiel ist gerade nicht verfügbar.",
    );
    expect(onPlay).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Spielen" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("[MG-24] when the list cannot be read, the game starts as the world knows it", async () => {
    const { onPlay } = await open({}, () => Promise.resolve(null));
    fireEvent.click(screen.getByRole("button", { name: "Spielen" }));
    await waitFor(() => {
      expect(onPlay).toHaveBeenCalledWith(game);
    });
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
    render(
      <MinigameConfirm
        game={game}
        onPlay={onPlay}
        onCancel={onCancel}
        readGames={serverHas(game)}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Spielen" }));
    fireEvent.click(screen.getByTestId("minigame-confirm-layer"));
    expect(onPlay).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });
});
