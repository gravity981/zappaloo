// The bar over the top of the game (GAME-14, UX mock `game`): the event's name at the left; at the right "Webseite", which leaves the game,
// with the reminder's badge button left of it while it shows (RSVP-27), and the speaker button (GAME-48) below, right-aligned, as
// translucent rounded pills. There are no further buttons on top of the game: the programme, the RSVP and the upload are
// reached through the objects of the world (GAME-16), and the RSVP also through the badge.
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { markWebsiteVisit } from "../app/gameEntry.ts";
import { websiteResponseSchema } from "@zappaloo/shared";
import { useApiData } from "../app/useApi.ts";
import { useSiteName } from "../guest/site.ts";
import { useEventFormat } from "../rsvp/format.ts";
import { SITE_ICON_PATHS } from "../app/siteIconPaths.ts";
import { SiteIcon } from "../app/siteIcons.tsx";
import { RsvpReminder } from "../rsvp/RsvpReminder.tsx";

export default function GameBar({
  sound,
  onSound,
  reminder = false,
  onReminder,
}: {
  /** Whether the game's sound is on (GAME-48). */
  sound: boolean;
  /** The speaker button was pressed; called inside the click, as browsers start sound only there. */
  onSound: () => void;
  /** The reminder's badge shows: the RSVP is open, unanswered and the guest chose "Später" (RSVP-27). */
  reminder?: boolean;
  /** The badge was pressed: the RSVP opens in the overlay. */
  onReminder?: () => void;
}) {
  const { t } = useTranslation();
  const name = useSiteName();
  const format = useEventFormat();
  const website = useApiData("/api/website", websiteResponseSchema);
  // Two translucent pills over the world: the event's name with its date under it at the top left, "Webseite" at the top right.
  return (
    <header className="game-bar">
      <div className="game-bar-name">
        <b>
          <span>{name ?? t("app.name")}</span>
        </b>
        {website?.eventDate && <small>{format.dayShort(website.eventDate)}</small>}
      </div>
      <div className="game-bar-end">
        <div className="game-bar-row">
          {reminder && (
            <RsvpReminder variant="game" {...(onReminder ? { onClick: onReminder } : {})} />
          )}
          <Link className="game-bar-web" to="/" onClick={markWebsiteVisit}>
            <SiteIcon path={SITE_ICON_PATHS.home} />
            {t("nav.site")}
          </Link>
        </div>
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
    </header>
  );
}
