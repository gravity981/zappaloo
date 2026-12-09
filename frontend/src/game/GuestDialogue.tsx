// The guest dialogue of the game (PRES-10, story 6.4h; UX mock `game`, state "Gäste-Dialog"): a tap on a guest's speech
// bubble opens it in the box and place of an NPC dialogue (DialogueBox), but taller: the profile photo large (the
// initials without one), the name, the "How I know the couple" badge, the greeting and the line. It has no pages and no
// cross: a tap anywhere, Enter, Space or Escape closes it. The game goes on behind it; the player's figure waits (the
// page holds it, `setGamePlayerHeld`) and the guest's speech bubble is gone while it is open.
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GuestFigure } from "@zappaloo/shared";
import { guestPhotoUrl } from "./guest-photo.ts";

/** As in the dialogue box: a tap or key this soon after the box opened still belongs to what opened it. */
const SETTLE_MS = 300;

/** The first letters of a name, for the picture without a photo. */
function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter((part) => part !== "")
      .slice(0, 2)
      .map((part) => Array.from(part)[0] ?? "")
      .join("")
      .toLocaleUpperCase() || "?"
  );
}

export default function GuestDialogue({
  guest,
  onClose,
}: {
  guest: GuestFigure;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  const settled = useRef(false);
  const [ready, setReady] = useState(false);
  const photo = guestPhotoUrl(guest);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      settled.current = true;
      setReady(true);
    }, SETTLE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  // The box takes the focus and gives it back.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    box.current?.focus();
    return () => {
      previous?.focus();
    };
  }, []);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      const closes = event.key === "Escape" || event.key === "Enter" || event.key === " ";
      if (!closes || event.repeat || !settled.current) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("keydown", keys);
    };
  });

  return (
    <div
      className="dialogue-layer game-tap-layer"
      data-testid="guest-dialogue-layer"
      data-settled={ready}
      onClick={() => {
        if (settled.current) onClose();
      }}
    >
      <div
        className="dialogue-box guest-dialogue"
        role="dialog"
        aria-label={guest.name}
        ref={box}
        tabIndex={-1}
        data-testid="guest-dialogue"
        data-settled={ready}
      >
        {photo === undefined ? (
          <div className="guest-dialogue-photo" aria-hidden="true">
            {initials(guest.name)}
          </div>
        ) : (
          <img className="guest-dialogue-photo" src={photo} alt="" />
        )}
        <div className="dialogue-text guest-dialogue-text">
          <b>{guest.name}</b>
          {guest.badge !== null && <span className="guest-dialogue-badge">{guest.badge}</span>}
          <span className="guest-dialogue-greeting">
            {guest.greeting ?? t("game.defaultGreeting")}
          </span>
          {guest.line !== null && <span className="guest-dialogue-line">{guest.line}</span>}
          <span className="hint">{t("game.dialogue.tapClose")}</span>
        </div>
      </div>
    </div>
  );
}
