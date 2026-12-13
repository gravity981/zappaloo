// The bar over the top of the game (GAME-14, UX mock `game`): the event's name at the left and, at the right, "Webseite",
// which leaves the game, with a row below it (right-aligned): the Info button (GAME-57, only with a welcome dialogue),
// the button "Entdeckungen" (GAME-58) and the speaker button (GAME-48), as translucent rounded boxes. While the RSVP is open and
// unanswered the name carries a red «!» and opens the RSVP (RSVP-27). There are no further buttons on top of the game:
// the programme, the RSVP and the upload are reached through the objects of the world (GAME-16).
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { markWebsiteVisit } from "../app/gameEntry.ts";
import { websiteResponseSchema } from "@zappaloo/shared";
import { useApiData } from "../app/useApi.ts";
import { useSiteName } from "../guest/site.ts";
import { useEventFormat } from "../rsvp/format.ts";
import { SITE_ICON_PATHS } from "../app/siteIconPaths.ts";
import { SiteIcon } from "../app/siteIcons.tsx";

export default function GameBar({
  sound,
  onSound,
  reminder = false,
  onReminder,
  onInfo,
  onDiscoveries,
  discoveriesNew = false,
}: {
  /** Whether the game's sound is on (GAME-48). */
  sound: boolean;
  /** The speaker button was pressed; called inside the click, as browsers start sound only there. */
  onSound: () => void;
  /** The reminder shows on the name: the RSVP is open and unanswered (RSVP-27). */
  reminder?: boolean;
  /** The name was pressed while the reminder shows: the RSVP opens in the overlay. */
  onReminder?: () => void;
  /** The welcome dialogue (GAME-17) is picked: the Info button shows and opens it again (GAME-57). */
  onInfo?: () => void;
  /** The button "Entdeckungen" was pressed: the discovery log opens (GAME-58). */
  onDiscoveries: () => void;
  /** The log has an entry the guest has not read: the golden diamond shows on the button (GAME-58). */
  discoveriesNew?: boolean;
}) {
  const { t } = useTranslation();
  const name = useSiteName();
  const format = useEventFormat();
  const website = useApiData("/api/website", websiteResponseSchema);
  const title = (
    <>
      <b>
        <span>{name ?? t("app.name")}</span>
      </b>
      {website?.eventDate && <small>{format.dayShort(website.eventDate)}</small>}
    </>
  );
  // Translucent pills over the world: the event's name with its date under it at the top left, the speaker button and
  // "Webseite" at the top right.
  return (
    <header className="game-bar">
      {reminder ? (
        <button
          type="button"
          className="game-bar-name rsvp-reminder"
          aria-label={t("rsvp.reminder")}
          title={t("rsvp.reminder")}
          onClick={onReminder}
        >
          {title}
          <span className="rsvp-reminder-dot" aria-hidden>
            !
          </span>
        </button>
      ) : (
        <div className="game-bar-name">{title}</div>
      )}
      <div className="game-bar-end">
        <Link className="game-bar-web" to="/" onClick={markWebsiteVisit}>
          <SiteIcon path={SITE_ICON_PATHS.home} />
          {t("nav.site")}
        </Link>
        <div className="game-bar-row">
          {onInfo && (
            <button
              type="button"
              className="game-bar-info"
              aria-label={t("game.info")}
              title={t("game.info")}
              onClick={onInfo}
            >
              <SiteIcon path={SITE_ICON_PATHS.info} />
            </button>
          )}
          <button
            type="button"
            className="game-bar-log"
            aria-label={t(discoveriesNew ? "game.discoveries.buttonNew" : "game.discoveries.title")}
            title={t("game.discoveries.title")}
            onClick={onDiscoveries}
          >
            <SiteIcon path={SITE_ICON_PATHS.scrollText} />
            {discoveriesNew && <span className="game-diamond" aria-hidden />}
          </button>
          <button
            type="button"
            className="game-bar-sound"
            aria-label={t(sound ? "game.soundOff" : "game.soundOn")}
            title={t(sound ? "game.soundOff" : "game.soundOn")}
            onClick={onSound}
          >
            <SiteIcon path={sound ? SITE_ICON_PATHS.soundOn : SITE_ICON_PATHS.soundOff} />
          </button>
        </div>
      </div>
    </header>
  );
}
