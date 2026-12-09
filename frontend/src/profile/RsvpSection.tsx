// "Deine Anmeldung" in the profile (RSVP-26, UX mock `profile`): the answer as the summary shows
// it, with the contact information of the hosts (RSVP-25) and "Ändern" while the RSVP is open;
// after the deadline it is read-only. A guest who has not answered sees "Jetzt anmelden".
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { rsvpStateSchema } from "@zappaloo/shared";
import { useFeature } from "../app/event.ts";
import { useApiData } from "../app/useApi.ts";
import { useEventFormat } from "../rsvp/format.ts";
import { AnswerCards, Contact } from "../rsvp/Answer.tsx";

/** The section's id (`RSVP_PROFILE` in `rsvp/landing.ts` leads here). */
const RSVP_SECTION = "anmeldung";

export default function RsvpSection() {
  const { t } = useTranslation();
  const format = useEventFormat();
  const location = useLocation();
  const section = useRef<HTMLElement>(null);
  const on = useFeature("rsvp");
  const state = useApiData(on ? "/api/rsvp" : undefined, rsvpStateSchema);

  // Opened at "#anmeldung", the section comes into view once it is there.
  const loaded = state !== undefined;
  useEffect(() => {
    if (loaded && location.hash === `#${RSVP_SECTION}`) {
      section.current?.scrollIntoView({ block: "start" });
    }
  }, [loaded, location.hash]);

  if (!state) return null;
  const answered = state.answer !== null;
  const hasContact = state.contact.trim() !== "";
  return (
    <section className="card" id={RSVP_SECTION} ref={section} aria-labelledby="rsvp-card">
      <b id="rsvp-card">{t("profile.rsvp.title")}</b>
      {answered ? (
        <AnswerCards state={state} />
      ) : (
        <span className="muted sm">{t("profile.rsvp.notAnswered")}</span>
      )}
      <Contact text={state.contact} />
      {state.closed ? (
        <div className="card flat sm">
          {t(hasContact ? "profile.rsvp.closedContact" : "rsvp.closed")}
        </div>
      ) : (
        <>
          {state.deadline && (
            <span className="hint">
              {t("rsvp.editUntil", { date: format.day(state.deadline) })}
            </span>
          )}
          {state.programItems.length > 0 && (
            <Link
              className={answered ? "btn soft sm" : "btn"}
              to="/rsvp"
              state={{ change: true }}
              style={{ alignSelf: "flex-start" }}
            >
              {t(answered ? "rsvp.change" : "profile.rsvp.apply")}
            </Link>
          )}
        </>
      )}
    </section>
  );
}
