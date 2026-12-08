// The reminder's badge button (RSVP-27): in the website's top bar and in the game's (state and rules: reminder.ts).
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { SITE_ICON_PATHS } from "../app/siteIconPaths.ts";
import { SiteIcon } from "../app/siteIcons.tsx";

/**
 * The round letter button with the red badge «1». In the website's top bar it is a link to `/rsvp`; in the game's top
 * bar (`onClick`) a button that opens the RSVP in the overlay. It wiggles briefly every 30 seconds, not with reduced
 * motion (styles.css, Q81).
 */
export function RsvpReminder({
  variant,
  onClick,
}: {
  variant: "site" | "game";
  onClick?: () => void;
}) {
  const { t } = useTranslation();
  const label = t("rsvp.reminder");
  const content = (
    <>
      <SiteIcon path={SITE_ICON_PATHS.mail} />
      <span className="rsvp-reminder-dot" aria-hidden>
        1
      </span>
    </>
  );
  const className = `rsvp-reminder rsvp-reminder-${variant}`;
  if (variant === "site") {
    return (
      <Link className={className} to="/rsvp" aria-label={label} title={label}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" className={className} aria-label={label} title={label} onClick={onClick}>
      {content}
    </button>
  );
}
