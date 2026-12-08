// The guest's answer as the summary of the wizard and the profile's "Deine Anmeldung" show it
// (UX mocks rsvp-done and profile, RSVP-26): the program items by name with their answer, the
// persons with their menu and the song wish, and the contact information of the hosts (RSVP-25).
import { useTranslation } from "react-i18next";
import type { RsvpState } from "@zappaloo/shared";
import Markdown from "../app/Markdown.tsx";
import { attendanceOf } from "./person.ts";

/** The cards of the answer; nothing while there is no answer. */
export function AnswerCards({ state }: { state: RsvpState }) {
  const { t } = useTranslation();
  const { answer, programItems, menus } = state;
  if (!answer) return null;
  const attending = programItems.some((item) => answer.attendingItemIds.includes(item.id));
  // With one answer per person a person with a yes anywhere is shown as attending everywhere.
  const attendance = attendanceOf(answer, programItems, state.perItem);
  const menuName = (id: number | null) => menus.find((menu) => menu.id === id)?.name;
  return (
    <>
      <div className="card">
        <ul className="list">
          {programItems.map((programItem) => (
            <li key={programItem.id} className="li">
              <div className="grow">
                <b>{programItem.name}</b>
              </div>
              {attendance[programItem.id] === true ? (
                <span className="tag ok">{t("rsvp.attending")}</span>
              ) : attendance[programItem.id] === false ? (
                <span className="tag">{t("rsvp.notAttending")}</span>
              ) : (
                <span className="tag warn">{t("rsvp.openProgramItem")}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      {(attending || state.companions.length > 0 || (state.songEnabled && answer.songWish)) && (
        <div className="card">
          <ul className="list">
            {attending && (
              <li className="li">
                <div className="grow">
                  <b>{state.name}</b>
                  <span className="muted sm">
                    {[
                      menuName(answer.menuId),
                      answer.allergies ? t("rsvp.allergiesGiven") : undefined,
                      answer.remarks ? t("rsvp.remarksGiven") : undefined,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
              </li>
            )}
            {state.companions.map((companion) => (
              <li key={companion.id} className="li">
                <div className="grow">
                  <b>{companion.name}</b>
                  <span className="muted sm">
                    {[
                      menuName(companion.menuId),
                      companion.allergies ? t("rsvp.allergiesGiven") : undefined,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
                {(state.companionApproval || companion.status !== "approved") && (
                  <span
                    className={
                      companion.status === "approved"
                        ? "tag ok"
                        : companion.status === "pending"
                          ? "tag warn"
                          : "tag bad"
                    }
                  >
                    {t(`rsvp.companions.status.${companion.status}`)}
                  </span>
                )}
              </li>
            ))}
            {state.songEnabled && answer.songWish && (
              <li className="li">
                <div className="grow">
                  <b>{t("rsvp.songWish")}</b>
                  <span className="muted sm">{answer.songWish}</span>
                </div>
              </li>
            )}
          </ul>
        </div>
      )}
    </>
  );
}

/** The contact information the admin entered (Markdown, sanitised); nothing while it is empty (RSVP-25). */
export function Contact({ text }: { text: string }) {
  if (text.trim() === "") return null;
  return (
    <div className="card flat sm" data-testid="rsvp-contact">
      <Markdown text={text} />
    </div>
  );
}
