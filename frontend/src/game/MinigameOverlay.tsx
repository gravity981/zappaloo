// A minigame over the whole screen (MG-01, MG-12, sw-architecture.md 4.2): the game in a frame without an origin
// (`sandbox="allow-scripts"`) and the hint to turn the phone when the game's orientation does not fit. The platform
// has no close button: the game offers its own and calls `exit()` (decided 2026-12-11); only a game that has not
// greeted the SDK within 10 s gets "Zurück" (story 7e; story 7.1b: the same from the website). The SDK's host answers the game from `backend`.
import { MINIGAME_HOST_TIMEOUT_MS, createMinigameHost } from "@zappaloo/shared";
import type { HostFrameWindow, MinigameBackend, MinigamePlayItem } from "@zappaloo/shared";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

function useUpright(): boolean {
  const [upright, setUpright] = useState(
    () => window.matchMedia("(orientation: portrait)").matches,
  );
  useEffect(() => {
    const query = window.matchMedia("(orientation: portrait)");
    const change = () => {
      setUpright(query.matches);
    };
    query.addEventListener("change", change);
    return () => {
      query.removeEventListener("change", change);
    };
  }, []);
  return upright;
}

export default function MinigameOverlay({
  game,
  backend,
  onClose,
}: {
  game: MinigamePlayItem;
  backend: MinigameBackend;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const frame = useRef<HTMLIFrameElement>(null);
  const closing = useRef(false);
  const [stuck, setStuck] = useState(false);
  const upright = useUpright();
  const misfit =
    (game.orientation === "landscape" && upright) || (game.orientation === "portrait" && !upright);

  // The host listens before the frame has loaded, so the SDK's greeting is never missed.
  const host = useRef<ReturnType<typeof createMinigameHost>>(null);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    const current = host.current;
    void (current === null ? Promise.resolve() : current.closing()).finally(onClose);
  };
  const closeNow = useRef(close);
  // The host lives as long as the overlay: a new `backend` object (a render of the page) must not close the
  // game's port, so the host reads the current one through a ref.
  const currentBackend = useRef(backend);
  useEffect(() => {
    closeNow.current = close;
    currentBackend.current = backend;
  });

  useEffect(() => {
    // A game that does not load (a stale address, a broken package) never greets: the guest gets a way back.
    const giveUp = window.setTimeout(() => {
      setStuck(true);
    }, MINIGAME_HOST_TIMEOUT_MS);
    const next = createMinigameHost({
      backend: {
        init: () => currentBackend.current.init(),
        start: (request) => currentBackend.current.start(request),
        finish: (request) => currentBackend.current.finish(request),
        saveProgress: (data) => currentBackend.current.saveProgress(data),
        getLeaderboard: (request) => currentBackend.current.getLeaderboard(request),
      },
      frameWindow: () =>
        (frame.current?.contentWindow ?? null) as unknown as HostFrameWindow | null,
      listen: (handler) => {
        const listener = (event: MessageEvent): void => {
          handler({ source: event.source, data: event.data as unknown });
        };
        window.addEventListener("message", listener);
        return () => {
          window.removeEventListener("message", listener);
        };
      },
      onExit: () => {
        closeNow.current();
      },
      onConnect: () => {
        window.clearTimeout(giveUp);
        setStuck(false);
      },
    });
    host.current = next;
    // The app is hidden (another app, the lock screen): the game pauses and resumes (4.2).
    const visibility = () => {
      next.emit(document.hidden ? "pause" : "resume");
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.clearTimeout(giveUp);
      document.removeEventListener("visibilitychange", visibility);
      next.dispose();
      host.current = null;
    };
  }, []);

  return (
    <div className="minigame-overlay" data-testid="minigame-overlay">
      <iframe
        ref={frame}
        className="minigame-frame"
        title={game.name}
        src={game.entrypoint}
        sandbox="allow-scripts"
        allow="autoplay"
        onLoad={(event) => {
          // A keyboard plays at once, without a click into the game first.
          event.currentTarget.focus();
        }}
      />
      {stuck && (
        <div className="minigame-stuck" role="alert">
          <p>{t("game.minigame.stuck")}</p>
          <button type="button" className="btn" onClick={close}>
            {t("game.minigame.back")}
          </button>
        </div>
      )}
      {misfit && (
        <p className="minigame-turn" role="status">
          {t(
            game.orientation === "landscape"
              ? "game.minigame.turnLandscape"
              : "game.minigame.turnUpright",
          )}
        </p>
      )}
    </div>
  );
}
