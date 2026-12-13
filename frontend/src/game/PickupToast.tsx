// The toast of a pickup (GAME-60; UX mock `game`, state "toast"): over the lower part of the game, in the middle, below
// the item that flies to the middle of the screen. It takes no taps and does not pause the game. The live region
// (`role="status"`) is always there and empty without a toast, so a screen reader announces a toast that appears in it.
import { useTranslation } from "react-i18next";
import type { PickupToastState } from "./pickup-toast.ts";

export default function PickupToast({ toast }: { toast: PickupToastState | null }) {
  const { t } = useTranslation();
  return (
    <div className="pickup-toast-live" role="status">
      {toast !== null && (
        <div className={`pickup-toast${toast.fading ? " fading" : ""}`}>
          <b>{toast.set.label}</b>
          <small>{t("game.pickupToast.found")}</small>
          <span className="pickup-toast-badge">
            {t("game.pickupToast.count", { found: toast.set.found, total: toast.set.total })}
          </span>
        </div>
      )}
    </div>
  );
}
