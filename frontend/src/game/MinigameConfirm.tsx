// The confirmation before a minigame starts from the game world (MG-24, sw-architecture.md 4.2; UX mock `game`, state
// "Minispiel starten"): the guest dialogue's box with the game's thumbnail, name and description and the buttons
// "Abbrechen" and "Spielen". Only "Spielen" starts the game, and with it the teardown of the world; "Abbrechen",
// Escape or a tap beside the box leave the world as it was. The page holds the player's figure while it is open.
// The world's list of games may be old (a new version imported, a game switched off): the box asks the server again
// and starts the game at its current address, or says that it cannot be played (story 7e).
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { MinigamePlayItem } from "@zappaloo/shared";
import { readActiveMinigames } from "./minigame-availability.ts";

/** As in the dialogue box: a tap or key this soon after the box opened still belongs to what opened it. */
const SETTLE_MS = 300;

export default function MinigameConfirm({
  game,
  onPlay,
  onCancel,
  readGames = readActiveMinigames,
}: {
  game: MinigamePlayItem;
  /** Starts the game as the server has it now. */
  onPlay: (game: MinigamePlayItem) => void;
  onCancel: () => void;
  readGames?: () => Promise<ReadonlyMap<string, MinigamePlayItem> | null>;
}) {
  const { t } = useTranslation();
  const layer = useRef<HTMLDivElement>(null);
  const play = useRef<HTMLButtonElement>(null);
  const settled = useRef(false);
  const [ready, setReady] = useState(false);
  const [gone, setGone] = useState(false);
  // The game as the server has it now; the known one when the list cannot be read (the start then says why).
  const [current] = useState(() =>
    readGames().then(
      (games) => (games === null ? game : (games.get(game.id) ?? null)),
      () => game,
    ),
  );
  const start = () => {
    if (!settled.current || gone) return;
    void current.then((fresh) => {
      if (fresh === null) setGone(true);
      else onPlay(fresh);
    });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      settled.current = true;
      setReady(true);
    }, SETTLE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  // The focus starts on "Spielen" and goes back to where it was; the world behind is inert, so Tab stays in the box.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const world = layer.current?.parentElement?.querySelector<HTMLElement>(".game-window");
    world?.setAttribute("inert", "");
    play.current?.focus({ preventScroll: true });
    return () => {
      world?.removeAttribute("inert");
      previous?.focus();
    };
  }, []);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.repeat) return;
      event.preventDefault();
      onCancel();
    };
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("keydown", keys);
    };
  });

  return (
    <div
      ref={layer}
      className="dialogue-layer game-tap-layer"
      data-testid="minigame-confirm-layer"
      data-settled={ready}
      onClick={(click) => {
        // Only a tap beside the box: a tap on its text or its picture does nothing.
        if (click.target === click.currentTarget && settled.current) onCancel();
      }}
    >
      <div
        className="dialogue-box guest-dialogue minigame-confirm"
        role="dialog"
        aria-modal="true"
        aria-label={game.name}
        aria-describedby="minigame-confirm-description"
        data-testid="minigame-confirm"
      >
        {game.thumbnail === null ? (
          <div className="guest-dialogue-photo" aria-hidden="true">
            {Array.from(game.name)[0]?.toLocaleUpperCase() ?? "?"}
          </div>
        ) : (
          <img className="guest-dialogue-photo" src={game.thumbnail} alt="" />
        )}
        <div className="dialogue-text guest-dialogue-text">
          <b>{game.name}</b>
          <span className="guest-dialogue-greeting" id="minigame-confirm-description">
            {game.description}
          </span>
          {gone ? (
            <span className="hint" role="alert">
              {t("game.minigame.confirm.gone")}
            </span>
          ) : (
            <span className="hint">{t("game.minigame.confirm.hint")}</span>
          )}
          <div className="minigame-confirm-actions">
            <button type="button" className="btn soft sm" onClick={onCancel}>
              {t("game.minigame.confirm.cancel")}
            </button>
            <button
              ref={play}
              type="button"
              className="btn sm"
              aria-disabled={gone}
              onClick={start}
            >
              {t("game.minigame.confirm.play")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
