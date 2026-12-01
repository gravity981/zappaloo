// The profile's section "Erfolge" (ACH-01; UX mock `profile`): the achievements of the event for the signed-in guest,
// the unlocked ones first with picture, title, text and date, then the locked ones greyed out with their hint (only
// if the admin wrote one). Only the guest sees their own. The section is missing while there is no achievement or
// the guest cannot enter the game world (the server answers 403 then). The card in the game opens the profile here.
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { achievementsResponseSchema } from "@zappaloo/shared";
import type { Achievement } from "@zappaloo/shared";
import { apiRequest } from "../app/api.ts";
import { useEventFormat } from "../rsvp/format.ts";

/** The id of the section, for the address `/profile#erfolge` (ACH-04). */
export const ACHIEVEMENTS_SECTION = "erfolge";

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export default function Achievements() {
  const { t } = useTranslation();
  const format = useEventFormat();
  const location = useLocation();
  const section = useRef<HTMLElement>(null);
  const [achievements, setAchievements] = useState<Achievement[]>();

  useEffect(() => {
    let active = true;
    void apiRequest("GET", "/api/achievements").then((result) => {
      const parsed = achievementsResponseSchema.safeParse(result.body);
      if (active) setAchievements(result.ok && parsed.success ? parsed.data.achievements : []);
    });
    return () => {
      active = false;
    };
  }, []);

  // Opened at "#erfolge" (the card in the game), the section comes into view once it is there.
  const loaded = achievements !== undefined && achievements.length > 0;
  useEffect(() => {
    if (loaded && location.hash === `#${ACHIEVEMENTS_SECTION}`) {
      section.current?.scrollIntoView({ block: "start" });
    }
  }, [loaded, location.hash]);

  if (!loaded) return null;
  const unlocked = achievements.filter((item) => item.unlockedAt !== null).length;
  return (
    <section
      className="card"
      id={ACHIEVEMENTS_SECTION}
      ref={section}
      aria-labelledby="achievements-card"
    >
      <div className="row">
        <b id="achievements-card" className="grow">
          {t("achievements.title")}
        </b>
        <span className="hint">
          {t("achievements.count", { unlocked, total: achievements.length })}
        </span>
      </div>
      <ul className="list">
        {achievements.map((item) => {
          const locked = item.unlockedAt === null;
          return (
            <li
              key={item.id}
              className={locked ? "li achievement locked" : "li achievement"}
              data-testid="achievement"
              data-locked={locked}
            >
              <div className="achievement-picture">
                {item.picture !== null && <img src={item.picture} alt="" />}
              </div>
              <div className="grow">
                <b>{item.title}</b>
                {!locked && item.text !== null && <span className="sm">{item.text}</span>}
                {locked ? (
                  item.hint !== null && <span className="hint">{item.hint}</span>
                ) : (
                  <span className="hint">
                    {t("achievements.unlockedOn", { date: format.date(item.unlockedAt ?? "") })}
                  </span>
                )}
              </div>
              {locked && (
                <span className="tag line">
                  <LockIcon />
                  {t("achievements.locked")}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
