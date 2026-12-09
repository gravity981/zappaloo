// The website frame (sw-architecture.md 5.6, WEB-04; UX mock `site`): the event's name and date in
// the header, and one navigation with Start, Programm and Mehr. On a phone that navigation is the
// bottom tab bar; on a wide screen it sits in the header, with the game world link and the profile at the
// right end. While the platform is closed a guest sees only the waiting page and the way back to it
// (ACS-10).
import "./ui.css";
import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { websiteResponseSchema } from "@zappaloo/shared";
import { markWebsiteVisit, useWorldActive } from "./gameEntry.ts";
import { useSiteName } from "../guest/site.ts";
import { useEventFormat } from "../rsvp/format.ts";
import { reminderShown, useRsvpState } from "../rsvp/reminder.ts";
import { useFeature } from "./event.ts";
import { useApiData } from "./useApi.ts";
import { useRestricted } from "./restricted.ts";
import { useSession } from "./session.ts";
import { SITE_ICON_PATHS } from "./siteIconPaths.ts";
import { SiteIcon } from "./siteIcons.tsx";
import VersionFooter from "./VersionFooter.tsx";

/** The initials of a name, for the avatar in the header ("Erika Huber" → "EH"). */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .filter((letter) => letter !== "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function Layout() {
  const { t } = useTranslation();
  const restricted = useRestricted();
  const session = useSession();
  const rsvp = useFeature("rsvp");
  const format = useEventFormat();
  const { pathname } = useLocation();
  const name = useSiteName();
  const world = useWorldActive(!restricted && session.user !== null) === true;
  const website = useApiData(
    restricted || !session.user ? undefined : "/api/website",
    websiteResponseSchema,
  );
  // The reminder on the title (RSVP-27): read again on every page, so that the answer shows at once.
  const vip = session.user?.roles.includes("vip") ?? false;
  const rsvpState = useRsvpState(rsvp && vip && !restricted, pathname);
  // A website page other than the start page: from here on `/` is the start page, not the game (GAME-12).
  useEffect(() => {
    if (pathname !== "/") markWebsiteVisit();
  }, [pathname]);
  // The waiting page is a full-screen scene of its own.
  if (restricted && pathname === "/") return <Outlet />;
  return (
    <div className="guest guest-site">
      <header className="guest-site-head">
        {reminderShown(rsvpState) ? (
          // Open and unanswered: the title is the way to the RSVP, with a red «!» (RSVP-27, Q78).
          <Link
            className="site-brand rsvp-reminder"
            to="/rsvp"
            aria-label={t("rsvp.reminder")}
            title={t("rsvp.reminder")}
          >
            <b>{name ?? t("app.name")}</b>
            {website?.eventDate && <small>{format.dayShort(website.eventDate)}</small>}
            <span className="rsvp-reminder-dot" aria-hidden>
              !
            </span>
          </Link>
        ) : (
          <div className="site-brand">
            <b>{name ?? t("app.name")}</b>
            {website?.eventDate && <small>{format.dayShort(website.eventDate)}</small>}
          </div>
        )}
        <nav className="site-nav" aria-label={t("nav.site")}>
          {restricted ? (
            <>
              <NavLink to="/" end>
                {t("nav.waiting")}
              </NavLink>
              {rsvp && vip && <NavLink to="/rsvp">{t("nav.rsvp")}</NavLink>}
              {session.user && <NavLink to="/profile">{t("nav.profile")}</NavLink>}
            </>
          ) : (
            <>
              <NavLink to="/" end>
                <SiteIcon path={SITE_ICON_PATHS.home} />
                <span>{t("nav.home")}</span>
              </NavLink>
              <NavLink to="/programme">
                <SiteIcon path={SITE_ICON_PATHS.calendar} />
                <span>{t("nav.programme")}</span>
              </NavLink>
              <NavLink to="/mehr">
                <SiteIcon path={SITE_ICON_PATHS.menu} />
                <span>{t("nav.more")}</span>
              </NavLink>
            </>
          )}
        </nav>
        {!restricted && (
          <div className="site-head-r">
            {world && (
              // A page load, not a client-side step: iOS Safari colours the areas behind its bars from the page it
              // loaded, and after a step inside the page they stayed the website's cream instead of the game's black.
              <NavLink className="btn sm" to="/game" reloadDocument>
                <SiteIcon path={SITE_ICON_PATHS.play} />
                {t("nav.game")}
              </NavLink>
            )}
            {session.user && (
              <NavLink className="site-avatar" to="/profile" aria-label={t("nav.profile")}>
                {initials(session.user.displayName)}
              </NavLink>
            )}
          </div>
        )}
      </header>
      <main className="guest-site-main">
        <Outlet />
        <VersionFooter />
      </main>
    </div>
  );
}
