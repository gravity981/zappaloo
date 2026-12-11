// The card "Erfolg freigeschaltet" (ACH-04; UX mock `game`, state "Erfolg freigeschaltet"): after the pickup
// animation of the find that unlocked an achievement, in the middle of a dimmed game that goes on (no pause, the sound
// plays on; only the player's figure waits). It shows the achievement's picture and title, not its text. A tap
// anywhere, Escape, Enter or Space closes it; its link opens the profile at "Erfolge" over the game. A minigame
// started on "Spiele & Ranglisten" shows the same card over that page when it closes (`onPage`, ACH-07).
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { UnlockedAchievement } from "@zappaloo/shared";

/** A tap or key this soon after the card appeared was meant for the game, not for the card. */
const SETTLE_MS = 300;

export default function AchievementCard({
  achievement,
  onClose,
  onOpenAchievements,
  onPage = false,
}: {
  achievement: UnlockedAchievement;
  /** Over a page of the website, not over the game: it stays in view while the page scrolls. */
  onPage?: boolean;
  onClose: () => void;
  /** Opens the profile's section "Erfolge"; the card closes with it. */
  onOpenAchievements: () => void;
}) {
  const { t } = useTranslation();
  const card = useRef<HTMLDivElement>(null);
  const settled = useRef(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      settled.current = true;
      setReady(true);
    }, SETTLE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  // The card takes the focus and gives it back when it closes.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    card.current?.focus();
    return () => {
      previous?.focus();
    };
  }, []);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLAnchorElement || event.target instanceof HTMLButtonElement)
        return;
      if (
        event.key === "Escape" ||
        ((event.key === "Enter" || event.key === " ") && !event.repeat)
      ) {
        event.preventDefault();
        if (settled.current) onClose();
      }
    };
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("keydown", keys);
    };
  }, [onClose]);

  return (
    <div
      className={onPage ? "achievement-layer on-page" : "achievement-layer game-tap-layer"}
      data-testid="achievement-layer"
      data-settled={ready}
      onClick={() => {
        if (settled.current) onClose();
      }}
    >
      <div
        className="achievement-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="achievement-card-title"
        ref={card}
        tabIndex={-1}
      >
        <span className="eyebrow">{t("achievements.card.title")}</span>
        <div className="achievement-picture large">
          {achievement.picture !== null && <img src={achievement.picture} alt="" />}
        </div>
        <b id="achievement-card-title" className="achievement-card-title">
          {achievement.title}
        </b>
        <button
          type="button"
          className="achievement-link"
          onClick={(event) => {
            event.stopPropagation();
            onOpenAchievements();
          }}
        >
          {t("achievements.card.link")}
        </button>
        <span className="hint">{t("achievements.card.close")}</span>
      </div>
    </div>
  );
}
