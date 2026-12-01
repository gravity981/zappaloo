// The admin's texts of one set's achievement (ACH-05; UX mock `admin-world`, variant "collectibles", card "Erfolge der
// Sätze"): title (empty shows the set's label), text and hint (both empty by default, there is no standard hint).
// Saved per set and audited; they survive a new package while the set's id stays.
import { useState } from "react";
import type { SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { ACHIEVEMENT_LIMITS, worldCollectiblesAdminSchema } from "@zappaloo/shared";
import type { WorldCollectiblesAdmin } from "@zappaloo/shared";
import { useAdminCall, useErrorText } from "./data.ts";

type CollectibleSet = WorldCollectiblesAdmin["sets"][number];

export default function AchievementTextsForm({
  set,
  path,
  onSaved,
}: {
  set: CollectibleSet;
  /** The address of the collectibles of the world; the set's texts are below it. */
  path: string;
  onSaved: (data: WorldCollectiblesAdmin) => void;
}) {
  const { t } = useTranslation();
  const call = useAdminCall();
  const errorText = useErrorText();
  const [title, setTitle] = useState(set.achievement.title ?? "");
  const [text, setText] = useState(set.achievement.text ?? "");
  const [hint, setHint] = useState(set.achievement.hint ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const id = `achievement-${set.id}`;

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await call("PUT", `${path}/${encodeURIComponent(set.id)}/achievement`, {
        title: title.trim() === "" ? null : title,
        text: text.trim() === "" ? null : text,
        hint: hint.trim() === "" ? null : hint,
      });
      const parsed = worldCollectiblesAdminSchema.safeParse(result.body);
      if (result.ok && parsed.success) {
        setMessage({ ok: true, text: t("admin.world.collectibles.achievements.saved") });
        onSaved(parsed.data);
      } else {
        setMessage({ ok: false, text: errorText(result.errorCode) });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="card flat"
      aria-labelledby={`${id}-label`}
      data-testid="achievement-texts"
      onSubmit={(event) => void save(event)}
    >
      <div className="row">
        <div className="achievement-picture">
          {set.icon !== null && <img src={set.icon} alt="" />}
        </div>
        <div className="grow">
          <b id={`${id}-label`}>{set.label}</b>
          <span className="hint" style={{ display: "block" }}>
            {t("admin.world.collectibles.achievements.meta", { id: set.id, count: set.unlocked })}
          </span>
        </div>
      </div>
      <label className="field">
        <span>{t("admin.world.collectibles.achievements.titleLabel")}</span>
        <input
          id={`${id}-title`}
          className="input"
          value={title}
          maxLength={ACHIEVEMENT_LIMITS.title}
          placeholder={set.label}
          onChange={(event) => {
            setTitle(event.target.value);
          }}
        />
        <small className="hint">{t("admin.world.collectibles.achievements.titleHint")}</small>
      </label>
      <label className="field">
        <span>{t("admin.world.collectibles.achievements.textLabel")}</span>
        <textarea
          id={`${id}-text`}
          className="input"
          rows={2}
          value={text}
          maxLength={ACHIEVEMENT_LIMITS.text}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
        <small className="hint">{t("admin.world.collectibles.achievements.textHint")}</small>
      </label>
      <label className="field">
        <span>{t("admin.world.collectibles.achievements.hintLabel")}</span>
        <input
          id={`${id}-hint`}
          className="input"
          value={hint}
          maxLength={ACHIEVEMENT_LIMITS.hint}
          onChange={(event) => {
            setHint(event.target.value);
          }}
        />
        <small className="hint">{t("admin.world.collectibles.achievements.hintHint")}</small>
      </label>
      <div className="row">
        {message && (
          <span
            role={message.ok ? "status" : "alert"}
            className={message.ok ? "hint grow" : "error grow"}
          >
            {message.text}
          </span>
        )}
        <button type="submit" className="btn sm" disabled={busy}>
          {t("admin.world.collectibles.achievements.save")}
        </button>
      </div>
    </form>
  );
}
