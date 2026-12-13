// The toast of a pickup (GAME-60; UX mock `game`, state "toast"): over the lower part of the game, in the middle, below
// the item that flies to the middle of the screen, in the look of a speech bubble. It does not pause the game and does
// not block walking: only the box itself takes a tap, which closes it at once (the game tells it to the toast with
// `onTap`); a tap beside it goes to the game. The box is a button, so the keyboard reaches it with Tab and closes it
// with Enter or Space, and Escape closes it from anywhere while it shows. In its last second it fades out (`fading`).
// The live region (`role="status"`) is always there and empty without a toast, so a screen reader announces a toast
// that appears in it.
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { PickupToastState } from "./pickup-toast.ts";

export default function PickupToast({
  toast,
  onTap,
}: {
  toast: PickupToastState | null;
  onTap?: () => void;
}) {
  const { t } = useTranslation();
  const open = toast !== null;
  useEffect(() => {
    if (!open || onTap === undefined) return undefined;
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") onTap();
    };
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("keydown", keys);
    };
  }, [open, onTap]);
  if (toast === null) return <div className="pickup-toast-live" role="status" />;
  const { set } = toast;
  // A set left out of the discoveries (MAP-42) shows its quest, when the item belongs to one (QST-06, QST-09).
  const quest = !set.shown ? set.quest : null;
  const icon = quest === null ? set.icon : quest.icon;
  return (
    <div className="pickup-toast-live" role="status">
      <button
        type="button"
        className={toast.fading ? "pickup-toast fading" : "pickup-toast"}
        onPointerDown={(event) => {
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.stopPropagation();
          onTap?.();
        }}
      >
        {icon !== null && (
          <span className="pickup-toast-icon" aria-hidden="true">
            <img src={icon} alt="" />
          </span>
        )}
        <span className="pickup-toast-text">
          <b>{quest === null ? set.label : quest.title}</b>
          {quest === null && <small>{t("game.pickupToast.found")}</small>}
          {quest !== null && (
            <span className="pickup-toast-badge">
              {quest.complete
                ? t("game.pickupToast.questComplete")
                : t("game.pickupToast.questCount", { done: quest.tasksDone, total: quest.tasks })}
            </span>
          )}
          {quest === null && set.shown && (
            <span className="pickup-toast-badge">
              {t("game.pickupToast.count", { found: set.found, total: set.total })}
            </span>
          )}
        </span>
      </button>
    </div>
  );
}
