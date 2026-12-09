// The guest's answer as the summary of the wizard and the profile's "Deine Anmeldung" show it
// (UX mocks rsvp-done and profile, RSVP-26): the program items by name with their answer, the
// persons with their menu and the song wish, and the contact information of the hosts (RSVP-25).
import { useTranslation } from "react-i18next";
import type { RsvpState } from "@zappaloo/shared";
import Markdown from "../app/Markdown.tsx";
import { useInvitationTitle } from "./invitationTitle.ts";
import { attendanceOf } from "./person.ts";

/** The cards of the answer; nothing while there is no answer. */
export function AnswerCards({ state }: { state: RsvpState }) {
  const { t } = useTranslation();
  const { answer, programItems, menus } = state;
  const title = useInvitationTitle(state.invitationTitle);
  if (!answer) return null;
  const attending = programItems.some((item) => answer.attendingItemIds.includes(item.id));
  // With one answer per person a person with a yes anywhere is shown as attending everywhere.
  const attendance = attendanceOf(answer, programItems, state.perItem);
  const menuName = (id: number | null) => menus.find((menu) => menu.id === id)?.name;
  /** One person's attendance as the tag the summary shows. */
  const tagOf = (yes: boolean | undefined) =>
    yes === true ? (
      <span className="tag ok">{t("rsvp.attending")}</span>
    ) : yes === false ? (
      <span className="tag">{t("rsvp.notAttending")}</span>
    ) : (
      <span className="tag warn">{t("rsvp.openProgramItem")}</span>
    );
  const itemNames = programItems.map((programItem) => programItem.name).join(" · ");
  // With one answer for all program items (RSVP-28) a person is one row: the title in bold, the
  // program items muted below it, and "Dabei" or "Nicht dabei".
  const approved = state.companions.filter((companion) => companion.status === "approved");
  const people = [
    { key: "self", name: state.name, attendance: attendance[programItems[0]?.id ?? 0] },
    ...approved.map((companion) => ({
      key: `c${String(companion.id)}`,
      name: companion.name,
      attendance: attendanceOf(companion, programItems, false)[programItems[0]?.id ?? 0],
    })),
  ];
  return (
    <>
      <div className="card">
        {!state.perItem ? (
          <ul className="list" data-testid="answer-title-list">
            {people.map((person) => (
              <li key={person.key} className="li">
                <div className="grow">
                  {people.length > 1 && <span className="muted sm">{person.name}</span>}
                  <b>{title}</b>
                  <span className="muted sm">{itemNames}</span>
                </div>
                {tagOf(person.attendance)}
              </li>
            ))}
          </ul>
        ) : (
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
        )}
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
