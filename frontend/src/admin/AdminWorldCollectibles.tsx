// Game world › Sammelobjekte (MAP-26; UX mock `admin-world`, variant "collectibles"): the guests with at least one
// find, with the items found of each set of the active world, and per guest and set a hold-button that resets the
// guest's finds of that set (audited). The achievements of the sets are edited on the page "Erfolge" (ACH-06).
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SET_LIMITS, worldCollectiblesAdminSchema } from "@zappaloo/shared";
import type { WorldCollectiblesAdmin } from "@zappaloo/shared";
import { useAdminCall, useAdminData, useErrorText } from "./data.ts";
import DiscoveryIconField from "./DiscoveryIconField.tsx";
import { HoldButton, Switch } from "./ui.tsx";

const COLLECTIBLES_PATH = "/api/admin/world/collectibles";

type CollectibleSet = WorldCollectiblesAdmin["sets"][number];

/**
 * The card of one set (MAP-39 – MAP-42, decision 11 of epic 7.4): the icon (saved at once), and title, hint and the
 * switch «In den Entdeckungen zeigen», saved together with the button «Speichern».
 */
function SetCard({
  set,
  onChanged,
}: {
  set: CollectibleSet;
  onChanged: (list: WorldCollectiblesAdmin) => void;
}) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const call = useAdminCall();
  const [title, setTitle] = useState(set.title ?? "");
  const [hint, setHint] = useState(set.hint ?? "");
  const [shown, setShown] = useState(set.shown);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const changed = title !== (set.title ?? "") || hint !== (set.hint ?? "") || shown !== set.shown;

  async function save() {
    setError(undefined);
    setSaved(false);
    setBusy(true);
    try {
      const path = `/api/admin/world/collectible-sets/${encodeURIComponent(set.id)}`;
      const result = await call("PUT", path, { title, hint, shown });
      const parsed = worldCollectiblesAdminSchema.safeParse(result.body);
      if (result.ok && parsed.success) {
        const own = parsed.data.sets.find((entry) => entry.id === set.id);
        setTitle(own?.title ?? "");
        setHint(own?.hint ?? "");
        setShown(own?.shown ?? shown);
        setSaved(true);
        onChanged(parsed.data);
      } else {
        setError(errorText(result.errorCode));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" aria-label={set.label}>
      <DiscoveryIconField
        icon={set.logIcon}
        path={`/api/admin/world/collectible-sets/${encodeURIComponent(set.id)}/icon`}
        parser={worldCollectiblesAdminSchema}
        onChanged={onChanged}
        inputLabel={t("admin.world.collectibles.iconInput", { set: set.label })}
      >
        <b>{set.label}</b>
        <span className="hint">
          {t("admin.world.collectibles.packageLabel", { label: set.packageLabel })}
        </span>
      </DiscoveryIconField>
      <label className="field">
        <span>{t("admin.world.collectibles.setTitle")}</span>
        <input
          className="input"
          value={title}
          aria-label={t("admin.world.collectibles.setTitle")}
          maxLength={SET_LIMITS.title}
          placeholder={set.packageLabel}
          onChange={(event) => {
            setTitle(event.target.value);
            setSaved(false);
          }}
        />
        <small className="hint">
          {t("admin.world.collectibles.setTitleHelp", {
            label: set.packageLabel,
            max: SET_LIMITS.title,
          })}
        </small>
      </label>
      <label className="field">
        <span>{t("admin.world.collectibles.setHint")}</span>
        <textarea
          className="input"
          rows={2}
          value={hint}
          aria-label={t("admin.world.collectibles.setHint")}
          maxLength={SET_LIMITS.hint}
          placeholder={t("admin.world.collectibles.setHintPlaceholder")}
          onChange={(event) => {
            setHint(event.target.value);
            setSaved(false);
          }}
        />
        <small className="hint">
          {t("admin.world.collectibles.setHintHelp", { max: SET_LIMITS.hint })}
        </small>
      </label>
      <div className="setrow">
        <div className="grow">
          <b className="sm">{t("admin.world.collectibles.shown")}</b>
          <span className="hint">
            {t(shown ? "admin.world.collectibles.shownOn" : "admin.world.collectibles.shownOff")}
          </span>
        </div>
        <Switch
          checked={shown}
          label={t("admin.world.collectibles.shownLabel", { set: set.label })}
          disabled={busy}
          onChange={(value) => {
            setShown(value);
            setSaved(false);
          }}
        />
      </div>
      <div className="row">
        <button
          type="button"
          className="btn"
          disabled={!changed || busy}
          onClick={() => void save()}
        >
          {t("admin.world.collectibles.save")}
        </button>
        {saved && (
          <span role="status" className="hint">
            {t("admin.world.collectibles.setSaved")}
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}

export default function AdminWorldCollectibles() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const call = useAdminCall();
  const { data, failed, replace } = useAdminData(COLLECTIBLES_PATH, worldCollectiblesAdminSchema);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);

  if (failed) {
    return (
      <p role="alert" className="error">
        {errorText(failed)}
      </p>
    );
  }
  if (!data) return null;
  if (data.sets.length === 0) {
    return (
      <section className="card">
        <p className="hint">{t("admin.world.collectibles.noSets")}</p>
      </section>
    );
  }

  async function reset(userId: number, setId: string) {
    setError(undefined);
    setSaved(false);
    setBusy(true);
    try {
      const path = `${COLLECTIBLES_PATH}/${String(userId)}/${encodeURIComponent(setId)}`;
      const result = await call("DELETE", path);
      const parsed = worldCollectiblesAdminSchema.safeParse(result.body);
      if (result.ok && parsed.success) {
        setSaved(true);
        replace(parsed.data);
      } else {
        setError(errorText(result.errorCode));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="stack">
        <span className="hint">{t("admin.world.collectibles.iconsHint")}</span>
        {data.sets.map((set) => (
          <SetCard key={set.id} set={set} onChanged={replace} />
        ))}
      </div>
      <section className="card tight" aria-labelledby="collectibles-title">
        <div className="row tight-head">
          <b id="collectibles-title" className="grow">
            {t("admin.world.collectibles.title", { count: data.guests.length })}
          </b>
          <span className="hint">{t("admin.world.collectibles.info")}</span>
        </div>
        {data.guests.length === 0 ? (
          <p className="hint tight-foot">{t("admin.world.collectibles.none")}</p>
        ) : (
          <div className="scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>{t("admin.world.collectibles.guest")}</th>
                  {data.sets.map((set) => (
                    <th key={set.id}>{set.label}</th>
                  ))}
                  <th>
                    <span className="visually-hidden">{t("admin.world.collectibles.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.guests.map((guest) => (
                  <tr key={guest.userId}>
                    <td>
                      <b>{guest.displayName}</b>
                    </td>
                    {data.sets.map((set) => {
                      const found = guest.found[set.id] ?? 0;
                      return (
                        <td key={set.id}>
                          {t("admin.world.collectibles.progress", { found, total: set.total })}
                          {found === set.total && (
                            <>
                              {" "}
                              <span className="tag ok">
                                {t("admin.world.collectibles.complete")}
                              </span>
                            </>
                          )}
                        </td>
                      );
                    })}
                    <td>
                      <div className="row">
                        {data.sets
                          .filter((set) => (guest.found[set.id] ?? 0) > 0)
                          .map((set) => (
                            <HoldButton
                              key={set.id}
                              className="btn ghost sm"
                              disabled={busy}
                              onConfirm={() => void reset(guest.userId, set.id)}
                            >
                              {t("admin.world.collectibles.reset", { set: set.label })}
                            </HoldButton>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint tight-foot">{t("admin.world.collectibles.hint")}</p>
        {error && (
          <p role="alert" className="error tight-foot">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="hint tight-foot">
            {t("admin.world.collectibles.saved")}
          </p>
        )}
      </section>
    </>
  );
}
