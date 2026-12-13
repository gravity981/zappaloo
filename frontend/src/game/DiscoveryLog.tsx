// The discovery log "Entdeckungen" of the game (GAME-59; UX mock `game`, states log-empty, log, log-all): a panel in the
// box of the NPC dialogues over the paused game, below the bar, with a close ×. It lists every quest and collectible set
// of the world, also those without progress. It closes with ×, Escape or a tap beside the
// panel, not with Enter or Space: the list scrolls.
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Discoveries, Discovery } from "@zappaloo/shared";
import { isNewEntry } from "./discoveries.ts";

const ICONS = {
  x: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  scrollText: (
    <>
      <path d="M15 12h-5" />
      <path d="M15 8h-5" />
      <path d="M19 17V5a2 2 0 0 0-2-2H4" />
      <path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3" />
    </>
  ),
};

function Icon({ glyph }: { glyph: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {glyph}
    </svg>
  );
}

/**
 * One entry. `isNew` marks what changed since the log was last closed with a golden diamond before the title (GAME-58).
 */
export function DiscoveryRow({ entry, isNew = false }: { entry: Discovery; isNew?: boolean }) {
  const { t } = useTranslation();
  const done = entry.kind === "quest" ? entry.tasksDone : entry.found;
  // A quest with a start that is not started shows no bar (tasks is null).
  const all = entry.kind === "quest" ? entry.tasks : entry.total;
  const caption =
    all === null
      ? null
      : entry.kind === "quest"
        ? t("game.discoveries.tasks", { done, total: all })
        : t("game.discoveries.found", { found: done, total: all });
  // A completed quest says "Abgeschlossen" in place of its hint and of its bar's text; a completed set has no hint (GAME-59).
  const line =
    entry.kind === "quest" && entry.complete
      ? t("game.discoveries.complete")
      : entry.complete
        ? null
        : entry.hint;
  const showCaption = !(entry.kind === "quest" && entry.complete);
  const title = entry.kind === "quest" ? entry.title : entry.label;
  return (
    <li
      className={entry.complete ? "discovery-row done" : "discovery-row"}
      data-testid="discovery-row"
      data-kind={entry.kind}
      data-new={isNew}
    >
      {entry.icon !== null && <img className="discovery-icon" src={entry.icon} alt="" />}
      <div className="discovery-text">
        <b>
          {isNew && (
            <span className="game-diamond" role="img" aria-label={t("game.discoveries.new")} />
          )}
          {title}
        </b>
        {line !== null && line !== "" && <span className="hint">{line}</span>}
        {all !== null && caption !== null && (
          <>
            <div
              className="discovery-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={all}
              aria-valuenow={done}
              aria-label={caption}
            >
              <i style={{ width: `${String(barPercent(done, all, entry.complete))}%` }} />
            </div>
            {showCaption && <span className="discovery-caption">{caption}</span>}
          </>
        )}
      </div>
      {entry.complete && (
        <span className="discovery-ok" role="img" aria-label={t("game.discoveries.complete")}>
          <Icon glyph={ICONS.check} />
        </span>
      )}
    </li>
  );
}

/**
 * The panel. `onClose` is called on every way of closing it, which is where the page stores that the guest has seen the
 * log (GAME-58).
 */
export default function DiscoveryLog({
  discoveries,
  failed = false,
  readAt,
  onClose,
}: {
  /** The latest answer of the server; undefined while it has not arrived. */
  discoveries: Discoveries | undefined;
  failed?: boolean;
  /** The time the log was last closed before this opening; the entries changed after it show a diamond (GAME-58). Null: never closed, every entry is new; left out: no diamonds. */
  readAt?: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const box = useRef<HTMLDivElement>(null);

  // The panel takes the focus and gives it back; Escape closes, Enter and Space do nothing here.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    box.current?.focus();
    return () => {
      previous?.focus();
    };
  }, []);
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("keydown", keys);
    };
  });

  return (
    <div
      className="dialogue-layer discovery-layer game-tap-layer"
      data-testid="discovery-layer"
      onClick={(event) => {
        // A tap beside the panel closes it; a tap on the panel does not.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="dialogue-box discovery-log"
        role="dialog"
        aria-label={t("game.discoveries.title")}
        ref={box}
        tabIndex={-1}
        data-testid="discovery-log"
      >
        <div className="discovery-head">
          <b>{t("game.discoveries.title")}</b>
          <button
            type="button"
            className="discovery-close"
            aria-label={t("game.discoveries.close")}
            onClick={onClose}
          >
            <Icon glyph={ICONS.x} />
          </button>
        </div>
        {discoveries === undefined ? (
          <p className="hint" role={failed ? "alert" : "status"}>
            {failed ? t("game.discoveries.loadFailed") : t("game.discoveries.loading")}
          </p>
        ) : discoveries.entries.length === 0 ? (
          <div className="discovery-empty">
            <Icon glyph={ICONS.scrollText} />
            <span>{t("game.discoveries.empty")}</span>
          </div>
        ) : (
          <ul className="discovery-list">
            {discoveries.entries.map((entry) => (
              <DiscoveryRow
                key={`${entry.kind}:${entry.id}`}
                entry={entry}
                isNew={readAt !== undefined && isNewEntry(entry, readAt)}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** The width of a bar in percent: full for a completed entry, also one whose stages have no task left (GAME-59). */
function barPercent(done: number, all: number, complete: boolean): number {
  if (all === 0) return complete ? 100 : 0;
  return Math.round((done / all) * 100);
}
