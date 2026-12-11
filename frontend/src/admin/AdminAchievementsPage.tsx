// The admin page "Erfolge" (sw-architecture.md 3.9, ACH-06; UX mock `admin-achievements`): the achievements in the
// admin's order, and an editor with the icon (a required PNG up to 128 × 128 pixels), title, text, hint and at most one
// trigger (a complete collectible set, a completed quest, a minigame completed (ACH-07) or a number of guests met
// (ACH-08); none is allowed, the achievement is then marked and hidden from guests). A trigger that already unlocks
// another achievement is not offered; an achievement whose trigger points to nothing is marked. Deleting needs the
// hold-button; the guests' unlocks go with it. Below the list, the reset of the guests one person has met (ACH-09).
import { useState } from "react";
import type { SubmitEvent } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import {
  ACHIEVEMENT_ICON,
  ACHIEVEMENT_LIMITS,
  ACHIEVEMENT_MAX,
  achievementCreatedSchema,
  achievementsAdminSchema,
  achievementTriggerSchema,
  GUESTS_MET,
  guestsMetPeopleSchema,
  guestsTarget,
  parseGuestsTarget,
} from "@zappaloo/shared";
import type {
  AchievementAdmin,
  AchievementMinigame,
  AchievementsAdmin,
  AchievementTrigger,
  GuestsMetPerson,
} from "@zappaloo/shared";
import { useAdminCall, useAdminData, useErrorText } from "./data.ts";
import { HoldButton } from "./ui.tsx";

const PATH = "/api/admin/achievements";

/** The select's value of the trigger "Gäste kennengelernt" (ACH-08): its number is a field of its own. */
const GUESTS = "guests";

/** The select's value for a trigger: `<kind>:<target>`; a set id may contain colons, so only the first one splits. */
function choiceOf(kind: string, target: string): string {
  return `${kind}:${target}`;
}

function triggerOf(choice: string, guests: string): AchievementTrigger | undefined {
  if (choice === GUESTS) {
    // The number field may hold leading zeros ("025"), which the browser takes as valid: read it as the number it is.
    const typed = guests.trim();
    const count = /^[0-9]+$/.test(typed) ? parseGuestsTarget(String(Number(typed))) : undefined;
    return count === undefined ? undefined : { kind: "guests", target: guestsTarget(count) };
  }
  const parsed = achievementTriggerSchema.safeParse({
    kind: choice.slice(0, Math.max(choice.indexOf(":"), 0)),
    target: choice.slice(choice.indexOf(":") + 1),
  });
  return parsed.success ? parsed.data : undefined;
}

/**
 * A trigger in words: «Sammelobjekte vollständig: Ringe», «Quest abgeschlossen: …» or «Minispiel geschafft:
 * Hochzeitspuzzle (Schwierigkeit: Leicht)» (ACH-07; «beliebig», «alle», or the game alone without variants).
 */
function triggerText(
  t: TFunction,
  kind: AchievementTrigger["kind"],
  name: string,
  minigame: AchievementMinigame | null,
): string {
  if (kind === "quest") return t("admin.achievements.triggerQuest", { name });
  if (kind === "guests") return t("admin.achievements.triggerGuests", { number: name });
  if (kind === "collectibles") return t("admin.achievements.triggerSet", { name });
  if (minigame === null || minigame.goal === "completed" || minigame.variantLabel === null) {
    return t("admin.achievements.triggerMinigame", { name });
  }
  const variant =
    minigame.goal === "any"
      ? t("admin.achievements.minigameAny")
      : minigame.goal === "all"
        ? t("admin.achievements.minigameAll")
        : (minigame.variant ?? "");
  return t("admin.achievements.triggerMinigameVariant", {
    name,
    label: minigame.variantLabel,
    variant,
  });
}

/** The text keys of a trigger that points to nothing: in the select and in the editor's notice. */
const GONE = {
  collectibles: {
    option: "admin.achievements.triggerGone",
    notice: "admin.achievements.missingText",
  },
  quest: {
    option: "admin.achievements.triggerGoneQuest",
    notice: "admin.achievements.missingQuest",
  },
  minigame: {
    option: "admin.achievements.triggerGoneMinigame",
    notice: "admin.achievements.missingMinigame",
  },
  // A number of guests met never points to nothing (ACH-08); the keys only complete the table.
  guests: {
    option: "admin.achievements.triggerGone",
    notice: "admin.achievements.missingText",
  },
} as const;

/** A person in the reset list, with the login name when another has the same name (as on «Minispiele»). */
function personLabel(
  t: TFunction,
  person: GuestsMetPerson,
  all: readonly GuestsMetPerson[],
): string {
  const name =
    all.filter((other) => other.name === person.name).length < 2
      ? person.name
      : `${person.name} (${person.username ?? `#${String(person.id)}`})`;
  return t("admin.achievements.guestsResetPerson", { name, count: person.count });
}

/**
 * The reset of the guests one person has met (ACH-09; UX mock `admin-achievements`): shown while an achievement uses
 * the trigger "Gäste kennengelernt" and someone has met guests; a person is picked and the button held.
 */
function GuestsReset() {
  const { t } = useTranslation();
  const call = useAdminCall();
  const errorText = useErrorText();
  const loaded = useAdminData(`${PATH}/guests-met`, guestsMetPeopleSchema);
  const people = loaded.data?.people;
  const [person, setPerson] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "done" | "error"; text: string }>();
  if (people === undefined || people.length === 0) {
    return message === undefined ? null : (
      <p role={message.kind === "error" ? "alert" : "status"} className="hint">
        {message.text}
      </p>
    );
  }
  const chosen = people.find((entry) => String(entry.id) === person);
  async function reset(target: GuestsMetPerson) {
    setBusy(true);
    setMessage(undefined);
    const result = await call("DELETE", `${PATH}/guests-met/${String(target.id)}`);
    setBusy(false);
    const parsed = guestsMetPeopleSchema.safeParse(result.body);
    if (result.ok && parsed.success) {
      loaded.replace(parsed.data);
      setMessage({
        kind: "done",
        text: t("admin.achievements.guestsResetDone", { name: target.name }),
      });
    } else {
      setMessage({ kind: "error", text: errorText(result.errorCode) });
    }
  }
  return (
    <section className="card" aria-labelledby="guests-reset">
      <b id="guests-reset">{t("admin.achievements.guestsResetTitle")}</b>
      <div className="row">
        <select
          className="input auto grow"
          aria-label={t("admin.achievements.guestsResetChoose")}
          value={chosen === undefined ? "" : person}
          disabled={busy}
          onChange={(event) => {
            setPerson(event.target.value);
          }}
        >
          <option value="">{t("admin.achievements.guestsResetChoose")}</option>
          {people.map((entry) => (
            <option key={entry.id} value={String(entry.id)}>
              {personLabel(t, entry, people)}
            </option>
          ))}
        </select>
        <HoldButton
          disabled={busy || chosen === undefined}
          onConfirm={() => {
            if (chosen === undefined) return;
            setPerson("");
            void reset(chosen);
          }}
        >
          {t("admin.achievements.guestsResetButton")}
        </HoldButton>
      </div>
      <span className="hint">{t("admin.achievements.guestsResetHint")}</span>
      {message !== undefined && (
        <p role={message.kind === "error" ? "alert" : "status"} className="hint">
          {message.text}
        </p>
      )}
    </section>
  );
}

function Picture({ src }: { src: string | null }) {
  return <div className="achievement-picture">{src !== null && <img src={src} alt="" />}</div>;
}

/** The Base64 of a file, without the `data:…;base64,` start. */
function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("unreadable"));
        return;
      }
      resolve(result.replace(/^data:[^,]*,/, ""));
    };
    reader.onerror = () => {
      reject(new Error("unreadable"));
    };
    reader.readAsDataURL(file);
  });
}

export default function AdminAchievementsPage() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const call = useAdminCall();
  const { data, failed, replace } = useAdminData(PATH, achievementsAdminSchema);
  /** The achievement being edited: its id, `new` for a new one, or none for the list. */
  const [editing, setEditing] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (failed) {
    return (
      <p role="alert" className="error">
        {errorText(failed)}
      </p>
    );
  }
  if (!data) return null;

  const current = data.achievements.find((item) => item.id === editing);
  // An achievement that is gone (deleted elsewhere) shows the list again.
  if (editing === "new" || current !== undefined) {
    return (
      <Editor
        key={editing}
        item={current}
        data={data}
        onSaved={(list, id) => {
          replace(list);
          if (id !== editing) setEditing(id);
        }}
        onDeleted={(list) => {
          replace(list);
          setEditing(undefined);
        }}
        onBack={() => {
          setEditing(undefined);
        }}
      />
    );
  }

  async function move(index: number, by: -1 | 1) {
    if (!data) return;
    const ids = data.achievements.map((item) => item.id);
    const [id] = ids.splice(index, 1);
    if (id === undefined) return;
    ids.splice(index + by, 0, id);
    setBusy(true);
    setError(undefined);
    const result = await call("PUT", `${PATH}/order`, { ids });
    setBusy(false);
    const parsed = achievementsAdminSchema.safeParse(result.body);
    if (result.ok && parsed.success) replace(parsed.data);
    else setError(errorText(result.errorCode));
  }

  return (
    <>
      <div className="row">
        <h1 className="h1 grow">{t("admin.achievements.title")}</h1>
      </div>
      <section className="card" aria-labelledby="achievements-list">
        <div className="row">
          <b id="achievements-list" className="eyebrow grow">
            {t("admin.achievements.list", { count: data.achievements.length })}
          </b>
          <button
            type="button"
            className="btn soft sm"
            disabled={data.achievements.length >= ACHIEVEMENT_MAX}
            onClick={() => {
              setEditing("new");
            }}
          >
            {t("admin.achievements.add")}
          </button>
        </div>
        {data.achievements.length === 0 ? (
          <p className="hint">{t("admin.achievements.none")}</p>
        ) : (
          <ul className="list">
            {data.achievements.map((item, index) => (
              <li key={item.id} className="li li-row">
                <Picture src={item.picture} />
                <button
                  type="button"
                  className="li-main"
                  aria-label={t("admin.achievements.edit", { title: item.title })}
                  onClick={() => {
                    setEditing(item.id);
                  }}
                >
                  <span className="grow">
                    <b>{item.title}</b>
                    {item.missing && (
                      <>
                        {" "}
                        <span className="tag warn">{t("admin.achievements.triggerMissing")}</span>
                      </>
                    )}
                    {item.trigger === null && (
                      <>
                        {" "}
                        <span className="tag warn">{t("admin.achievements.noTrigger")}</span>
                      </>
                    )}
                    <span className="hint">
                      {item.trigger === null
                        ? t("admin.achievements.noTriggerList")
                        : triggerText(
                            t,
                            item.trigger.kind,
                            item.triggerLabel ?? item.trigger.target,
                            item.triggerMinigame,
                          )}{" "}
                      · {t("admin.achievements.unlocked", { count: item.unlocked })}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className="btn ghost sm"
                  aria-label={t("admin.achievements.up", { title: item.title })}
                  disabled={busy || index === 0}
                  onClick={() => void move(index, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn ghost sm"
                  aria-label={t("admin.achievements.down", { title: item.title })}
                  disabled={busy || index === data.achievements.length - 1}
                  onClick={() => void move(index, 1)}
                >
                  ↓
                </button>
                <span className="chevron">›</span>
              </li>
            ))}
          </ul>
        )}
        <span className="hint">{t("admin.achievements.listHint")}</span>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </section>
      {data.achievements.some((item) => item.trigger?.kind === "guests") && <GuestsReset />}
    </>
  );
}

function Editor({
  item,
  data,
  onSaved,
  onDeleted,
  onBack,
}: {
  item: AchievementAdmin | undefined;
  data: AchievementsAdmin;
  onSaved: (list: AchievementsAdmin, id: string) => void;
  onDeleted: (list: AchievementsAdmin) => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const call = useAdminCall();
  const errorText = useErrorText({
    validation_failed: t("admin.achievements.errors.validation"),
    achievement_limit: t("admin.achievements.errors.limit"),
    achievement_trigger_not_found: t("admin.achievements.errors.triggerNotFound"),
    achievement_trigger_taken: t("admin.achievements.errors.triggerTaken"),
    achievement_icon_required: t("admin.achievements.errors.iconRequired"),
    icon_too_large: t("admin.achievements.errors.iconTooLarge"),
    icon_type: t("admin.achievements.errors.iconType"),
    icon_invalid: t("admin.achievements.errors.iconInvalid"),
  });
  const [title, setTitle] = useState(item?.title ?? "");
  const [text, setText] = useState(item?.text ?? "");
  const [hint, setHint] = useState(item?.hint ?? "");
  /** The trigger that unlocks it as `<kind>:<target>`, or "" for none. */
  const [choice, setChoice] = useState(
    item?.trigger == null
      ? ""
      : item.trigger.kind === "guests"
        ? GUESTS
        : choiceOf(item.trigger.kind, item.trigger.target),
  );
  /** The number of guests of the trigger "Gäste kennengelernt" as typed (ACH-08). */
  const [guests, setGuests] = useState(
    item?.trigger?.kind === "guests" ? item.trigger.target : String(GUESTS_MET.default),
  );
  /** The picture just picked: the Base64 to send and a preview address. */
  const [picked, setPicked] = useState<{ base64: string; preview: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);

  const picture = picked?.preview ?? item?.picture ?? null;
  // A trigger the achievement has stays on offer even when the active world lacks it (it is marked, not lost).
  const missingOwn = item?.missing === true ? (item.trigger ?? undefined) : undefined;

  async function pick(file: File | undefined) {
    if (file === undefined) return;
    setError(undefined);
    setSaved(false);
    try {
      const base64 = await readBase64(file);
      setPicked({ base64, preview: `data:${file.type};base64,${base64}` });
    } catch {
      setError(t("admin.achievements.errors.iconInvalid"));
    }
  }

  async function save(form: SubmitEvent<HTMLFormElement>) {
    form.preventDefault();
    setError(undefined);
    setSaved(false);
    // "" is no trigger: the achievement is saved, marked and hidden from guests (ACH-06).
    const trigger = triggerOf(choice, guests) ?? null;
    if (choice === GUESTS && trigger === null) {
      setError(t("admin.achievements.errors.guestsCount"));
      return;
    }
    if (picture === null) {
      setError(t("admin.achievements.errors.iconRequired"));
      return;
    }
    setBusy(true);
    try {
      const body = {
        title,
        text: text === "" ? null : text,
        hint: hint === "" ? null : hint,
        trigger,
        ...(picked === undefined ? {} : { icon: picked.base64 }),
      };
      const result =
        item === undefined
          ? await call("POST", PATH, body)
          : await call("PUT", `${PATH}/${encodeURIComponent(item.id)}`, body);
      if (item === undefined) {
        const parsed = achievementCreatedSchema.safeParse(result.body);
        if (result.ok && parsed.success) onSaved(parsed.data, parsed.data.id);
        else setError(errorText(result.errorCode));
      } else {
        const parsed = achievementsAdminSchema.safeParse(result.body);
        if (result.ok && parsed.success) {
          setSaved(true);
          setPicked(undefined);
          onSaved(parsed.data, item.id);
        } else {
          setError(errorText(result.errorCode));
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (item === undefined) return;
    setBusy(true);
    setError(undefined);
    const result = await call("DELETE", `${PATH}/${encodeURIComponent(item.id)}`);
    setBusy(false);
    const parsed = achievementsAdminSchema.safeParse(result.body);
    if (result.ok && parsed.success) onDeleted(parsed.data);
    else setError(errorText(result.errorCode));
  }

  return (
    <form className="stack" onSubmit={(form) => void save(form)}>
      <button type="button" className="btn ghost sm" onClick={onBack}>
        {t("admin.achievements.back")}
      </button>
      <div className="row">
        <h2 className="h2 grow">
          {item === undefined ? t("admin.achievements.newTitle") : item.title}
        </h2>
        {item !== undefined && (
          <span className="hint">
            {t("admin.achievements.unlockedBy", { count: item.unlocked })}
          </span>
        )}
      </div>
      {item?.missing === true && item.trigger !== null && (
        <div className="card flat" role="status">
          <b className="sm">{t("admin.achievements.missingTitle")}</b>
          <span className="hint">
            {t(GONE[item.trigger.kind].notice, { set: item.trigger.target })}
          </span>
        </div>
      )}
      <div className="card">
        <div className="row">
          <Picture src={picture} />
          <div className="grow">
            <b className="sm">{t("admin.achievements.iconLabel")}</b>
            <span className="hint">
              {t("admin.achievements.iconHint", { side: ACHIEVEMENT_ICON.side })}
            </span>
          </div>
          <label className="btn soft sm">
            {picture === null
              ? t("admin.achievements.iconAdd")
              : t("admin.achievements.iconChange")}
            <input
              type="file"
              accept="image/png"
              className="visually-hidden"
              aria-label={t("admin.achievements.iconInput")}
              onChange={(event) => {
                void pick(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
        </div>
        <label className="field">
          <span>{t("admin.achievements.titleLabel")}</span>
          <input
            className="input"
            value={title}
            maxLength={ACHIEVEMENT_LIMITS.title}
            required
            placeholder={t("admin.achievements.titlePlaceholder")}
            onChange={(event) => {
              setTitle(event.target.value);
            }}
          />
          <small className="hint">{t("admin.achievements.titleHint")}</small>
        </label>
        <label className="field">
          <span>{t("admin.achievements.textLabel")}</span>
          <textarea
            className="input"
            rows={2}
            value={text}
            maxLength={ACHIEVEMENT_LIMITS.text}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
          <small className="hint">{t("admin.achievements.textHint")}</small>
        </label>
        <label className="field">
          <span>{t("admin.achievements.hintLabel")}</span>
          <input
            className="input"
            value={hint}
            maxLength={ACHIEVEMENT_LIMITS.hint}
            onChange={(event) => {
              setHint(event.target.value);
            }}
          />
          <small className="hint">{t("admin.achievements.hintHint")}</small>
        </label>
        <label className="field">
          <span>{t("admin.achievements.triggerLabel")}</span>
          <select
            className="input"
            value={choice}
            onChange={(event) => {
              setChoice(event.target.value);
            }}
          >
            <option value="">{t("admin.achievements.triggerNone")}</option>
            {missingOwn !== undefined && (
              <option value={choiceOf(missingOwn.kind, missingOwn.target)}>
                {t(GONE[missingOwn.kind].option, { set: missingOwn.target })}
              </option>
            )}
            {data.triggers.map((trigger) => {
              const taken = trigger.takenBy !== null && trigger.takenBy.id !== item?.id;
              return (
                <option
                  key={choiceOf(trigger.kind, trigger.target)}
                  value={choiceOf(trigger.kind, trigger.target)}
                  disabled={taken}
                >
                  {triggerText(t, trigger.kind, trigger.label, trigger.minigame)}
                  {taken && trigger.takenBy !== null
                    ? ` ${t("admin.achievements.triggerTakenBy", { title: trigger.takenBy.title })}`
                    : ""}
                </option>
              );
            })}
            <option value={GUESTS}>{t("admin.achievements.triggerGuestsOption")}</option>
          </select>
          {choice === "" && (
            <span className="row">
              <span className="tag warn">{t("admin.achievements.noTrigger")}</span>
              <span className="hint">{t("admin.achievements.noTriggerHint")}</span>
            </span>
          )}
          <small className="hint">{t("admin.achievements.triggerHint")}</small>
        </label>
        {choice === GUESTS && (
          <label className="field">
            <span>{t("admin.achievements.guestsLabel")}</span>
            <input
              className="input"
              type="number"
              inputMode="numeric"
              min={GUESTS_MET.min}
              max={GUESTS_MET.max}
              step={1}
              value={guests}
              onChange={(event) => {
                setGuests(event.target.value);
              }}
            />
            <small className="hint">
              {t("admin.achievements.guestsHint", {
                min: GUESTS_MET.min,
                max: GUESTS_MET.max,
                default: GUESTS_MET.default,
              })}
            </small>
          </label>
        )}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="hint">
          {t("admin.achievements.saved")}
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn" disabled={busy}>
          {item === undefined ? t("admin.achievements.create") : t("admin.achievements.save")}
        </button>
        <span className="grow" />
        {item !== undefined && (
          <HoldButton className="btn ghost sm" disabled={busy} onConfirm={() => void remove()}>
            {t("admin.achievements.delete")}
          </HoldButton>
        )}
      </div>
      <span className="hint">
        {item === undefined ? t("admin.achievements.newHint") : t("admin.achievements.editHint")}
      </span>
    </form>
  );
}
