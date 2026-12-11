// A minigame over the whole screen (MG-01, MG-12, sw-architecture.md 4.2): the game in a frame without an origin
// (`sandbox="allow-scripts"`), the platform's close button from the first moment, and the hint to turn the phone
// when the game's orientation does not fit. The SDK's host answers the game from `backend`.
import { createMinigameHost } from "@zappaloo/shared";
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
  useEffect(() => {
    closeNow.current = close;
  });

  useEffect(() => {
    const next = createMinigameHost({
      backend,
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
    });
    host.current = next;
    // The app is hidden (another app, the lock screen): the game pauses and resumes (4.2).
    const visibility = () => {
      next.emit(document.hidden ? "pause" : "resume");
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      next.dispose();
      host.current = null;
    };
  }, [backend]);

  return (
    <div className="minigame-overlay" data-testid="minigame-overlay">
      <iframe
        ref={frame}
        className="minigame-frame"
        title={game.name}
        src={game.entrypoint}
        sandbox="allow-scripts"
        allow="autoplay"
      />
      <button type="button" className="minigame-close" onClick={close}>
        {t("game.minigame.close")}
      </button>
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
