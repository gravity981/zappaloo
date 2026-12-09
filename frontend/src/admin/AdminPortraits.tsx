// Erlebniswelt › Porträts (sw-architecture.md 6.2, 14.4; CNT-08, CNT-11; UX mock `admin-world`, variants "Porträts",
// "Neues Porträt", "Porträt bearbeiten", "Porträt löschen: in Verwendung"): the portraits of the dialogues, kept once with
// a name and a picture. A dialogue picks one in its editor (decided 2026-12-02: it only picks, it does not upload). The
// picture is sent as its own bytes (the name of a new portrait is in the address), deleting needs a long press and is
// refused while a dialogue shows the portrait; the message names the dialogues, as for places (CNT-07).
import { useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { PORTRAIT_LIMITS, portraitSchema, portraitsResponseSchema } from "@zappaloo/shared";
import type { Portrait, PortraitUse } from "@zappaloo/shared";
import { apiRequest } from "../app/api.ts";
import { useSession } from "../app/session.ts";
import { pictureUrl } from "./portrait-url.ts";
import { useAdminCall, useAdminData, useErrorText } from "./data.ts";
import { HoldButton } from "./ui.tsx";

const PATH = "/api/admin/portraits";
const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** «Pfarrer Keller», «Hochzeitspfarrer»: the dialogues as the admin knows them. */
const names = (used: PortraitUse[]) => used.map((use) => `«${use.npcName}»`).join(", ");

export default function AdminPortraits() {
  const { t } = useTranslation();
  const { data, reload } = useAdminData(PATH, portraitsResponseSchema);
  /** The portrait being edited: its id, `new` for a new one, or none for the list. */
  const [editing, setEditing] = useState<number | "new">();
  /** A portrait just made: the editor holds it before the list has been loaded again. */
  const [made, setMade] = useState<Portrait>();
  if (!data) return null;
  if (editing !== undefined) {
    const portrait =
      data.portraits.find((item) => item.id === editing) ??
      (made?.id === editing ? made : undefined);
    return (
      <PortraitEditor
        key={editing}
        portrait={portrait}
        onChanged={(next) => {
          setMade(next);
          reload();
          setEditing(next.id);
        }}
        onBack={() => {
          setMade(undefined);
          setEditing(undefined);
          reload();
        }}
      />
    );
  }
  return (
    <section className="card" aria-labelledby="portraits-title">
      <div className="row">
        <b id="portraits-title" className="grow">
          {t("admin.portraits.title")}
        </b>
        <button
          type="button"
          className="btn soft sm"
          onClick={() => {
            setMade(undefined);
            setEditing("new");
          }}
        >
          {t("admin.portraits.add")}
        </button>
      </div>
      {data.portraits.length === 0 ? (
        <p className="hint">{t("admin.portraits.none")}</p>
      ) : (
        <ul className="list">
          {data.portraits.map((portrait) => (
            <li key={portrait.id} className="li li-row">
              <button
                type="button"
                className="li-main"
                aria-label={t("admin.portraits.edit", { name: portrait.name })}
                onClick={() => {
                  setEditing(portrait.id);
                }}
              >
                <img className="portrait-thumb" src={pictureUrl(portrait)} alt="" />
                <span className="grow">
                  <b>{portrait.name}</b>
                  <span className="hint">
                    {portrait.usedBy.length === 0
                      ? t("admin.portraits.unused")
                      : t("admin.portraits.usedBy", { dialogues: names(portrait.usedBy) })}
                  </span>
                </span>
              </button>
              <span className="chevron">›</span>
            </li>
          ))}
        </ul>
      )}
      <span className="hint">{t("admin.portraits.hint")}</span>
    </section>
  );
}

function PortraitEditor({
  portrait,
  onChanged,
  onBack,
}: {
  /** The portrait, or none for a new one. */
  portrait: Portrait | undefined;
  /** A new portrait was made: it is edited under its id from then on. */
  onChanged: (portrait: Portrait) => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const call = useAdminCall();
  const { csrfToken } = useSession();
  const errorText = useErrorText({
    portrait_too_large: t("admin.portraits.tooLarge"),
    portrait_type: t("admin.portraits.type"),
    portrait_invalid: t("admin.portraits.invalid"),
    portrait_not_found: t("admin.portraits.gone"),
  });
  const [current, setCurrent] = useState(portrait);
  const [name, setName] = useState(portrait?.name ?? "");
  /** The picture chosen for a new portrait, which is sent with the first saving. */
  const [chosen, setChosen] = useState<File>();
  const [error, setError] = useState<string>();
  const [inUse, setInUse] = useState<PortraitUse[]>();
  const [saved, setSaved] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  function take(next: Portrait) {
    setCurrent(next);
    setName(next.name);
  }

  async function save(form: SubmitEvent<HTMLFormElement>) {
    form.preventDefault();
    setSaved(false);
    setInUse(undefined);
    if (current === undefined) {
      if (chosen === undefined) {
        setError(t("admin.portraits.pictureNeeded"));
        return;
      }
      const result = await apiRequest("POST", `${PATH}?name=${encodeURIComponent(name.trim())}`, {
        raw: chosen,
        csrfToken,
      });
      const parsed = portraitSchema.safeParse(result.body);
      if (result.ok && parsed.success) {
        setError(undefined);
        onChanged(parsed.data);
      } else {
        setError(errorText(result.errorCode));
      }
      return;
    }
    const result = await call("PUT", `${PATH}/${String(current.id)}`, { name: name.trim() });
    const parsed = portraitSchema.safeParse(result.body);
    if (result.ok && parsed.success) {
      setError(undefined);
      setSaved(true);
      take(parsed.data);
    } else {
      setError(errorText(result.errorCode));
    }
  }

  async function choose(selected: File | undefined) {
    if (selected === undefined) return;
    if (file.current) file.current.value = "";
    if (!PICTURE_TYPES.includes(selected.type)) {
      setError(t("admin.portraits.type"));
      return;
    }
    setSaved(false);
    setInUse(undefined);
    if (current === undefined) {
      setError(undefined);
      setChosen(selected);
      return;
    }
    const result = await apiRequest("PUT", `${PATH}/${String(current.id)}/picture`, {
      raw: selected,
      csrfToken,
    });
    const parsed = portraitSchema.safeParse(result.body);
    if (result.ok && parsed.success) {
      setError(undefined);
      setCurrent(parsed.data);
    } else {
      setError(errorText(result.errorCode));
    }
  }

  async function remove() {
    if (current === undefined) return;
    const result = await call("DELETE", `${PATH}/${String(current.id)}`);
    if (result.ok) {
      onBack();
      return;
    }
    const used = (result.body as { used?: PortraitUse[] } | undefined)?.used;
    if (result.errorCode === "portrait_in_use" && used !== undefined) {
      setError(undefined);
      setInUse(used);
    } else {
      setError(errorText(result.errorCode));
    }
  }

  return (
    <form className="stack" onSubmit={(form) => void save(form)}>
      <button type="button" className="btn ghost sm" onClick={onBack}>
        {t("admin.portraits.back")}
      </button>
      <h2 className="h2">{current?.name ?? t("admin.portraits.newTitle")}</h2>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="card">
        <label className="field">
          <span>{t("admin.portraits.name")}</span>
          <input
            className="input"
            value={name}
            maxLength={PORTRAIT_LIMITS.name}
            required
            onChange={(event) => {
              setName(event.target.value);
              setSaved(false);
            }}
          />
          <small className="hint">{t("admin.portraits.nameHint")}</small>
        </label>
        <span className="eyebrow">{t("admin.portraits.picture")}</span>
        <div className="row">
          {current !== undefined && (
            <img
              className="dialogue-portrait"
              src={pictureUrl(current)}
              alt={t("admin.portraits.pictureAlt", { name: current.name })}
            />
          )}
          {chosen !== undefined && <span className="hint">{chosen.name}</span>}
          <input
            ref={file}
            type="file"
            hidden
            aria-label={t("admin.portraits.pictureInput")}
            accept={PICTURE_TYPES.join(",")}
            onChange={(event) => {
              void choose(event.currentTarget.files?.[0]);
            }}
          />
          <button
            type="button"
            className="btn soft sm"
            onClick={() => {
              file.current?.click();
            }}
          >
            {current === undefined ? t("admin.portraits.choose") : t("admin.portraits.replace")}
          </button>
        </div>
        <span className="hint">{t("admin.portraits.pictureHint")}</span>
      </div>
      {current !== undefined && (
        <div className="card">
          <span className="eyebrow">{t("admin.portraits.usedByTitle")}</span>
          {current.usedBy.length === 0 ? (
            <span className="hint">{t("admin.portraits.unused")}</span>
          ) : (
            <ul className="list sm">
              {current.usedBy.map((use) => (
                <li key={use.id} className="li">
                  <b className="sm grow">{t("admin.portraits.dialogue", { name: use.npcName })}</b>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="row">
        <button type="submit" className="btn" disabled={name.trim() === ""}>
          {current === undefined ? t("admin.portraits.create") : t("admin.portraits.save")}
        </button>
        {saved && (
          <span role="status" className="hint">
            {t("admin.portraits.saved")}
          </span>
        )}
        <span className="grow" />
        {current !== undefined && (
          <HoldButton className="btn ghost sm" onConfirm={() => void remove()}>
            {t("admin.portraits.delete")}
          </HoldButton>
        )}
      </div>
      {inUse !== undefined && (
        <div className="card flat" role="alert">
          <b className="sm">{t("admin.portraits.inUseTitle")}</b>
          <span className="hint">{t("admin.portraits.inUse", { dialogues: names(inUse) })}</span>
        </div>
      )}
      {current !== undefined && <span className="hint">{t("admin.portraits.deleteHint")}</span>}
    </form>
  );
}
