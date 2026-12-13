// The optional icon of a quest or a collectible set in the discovery log (QST-09, MAP-39; UX mock `admin-world`, cards
// «Icon im Entdeckungen-Log» and «Icons im Entdeckungen-Log»): a preview (or «kein Bild»), «Bild hochladen» or «Bild
// ersetzen», and «Entfernen» while there is one. A PNG up to 128 × 128 pixels, as for an achievement (ACH-06): the
// server checks it, the page only sends it as Base64 and shows the answer.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAdminCall, useErrorText } from "./data.ts";
import { readBase64 } from "./readBase64.ts";

/** What a shared schema offers to check an answer. */
interface Parser<T> {
  safeParse(value: unknown): { success: true; data: T } | { success: false };
}

export default function DiscoveryIconField<T>({
  icon,
  path,
  parser,
  onChanged,
  inputLabel,
  disabled = false,
  children,
}: {
  /** The address of the icon, null without one. */
  icon: string | null;
  /** `PUT` sends the icon, `DELETE` removes it; both answer the list the page shows. */
  path: string;
  parser: Parser<T>;
  onChanged: (list: T) => void;
  inputLabel: string;
  disabled?: boolean;
  /** The text beside the preview: the name of the set, or the help of the quest's card. */
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const call = useAdminCall();
  const errorText = useErrorText({
    icon_too_large: t("admin.world.discoveryIcon.errors.tooLarge"),
    icon_type: t("admin.world.discoveryIcon.errors.type"),
    icon_invalid: t("admin.world.discoveryIcon.errors.invalid"),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function send(method: "PUT" | "DELETE", body?: unknown) {
    setBusy(true);
    setError(undefined);
    try {
      const result = await call(method, path, body);
      const parsed = parser.safeParse(result.body);
      if (result.ok && parsed.success) onChanged(parsed.data);
      else setError(errorText(result.errorCode));
    } finally {
      setBusy(false);
    }
  }

  async function pick(file: File | undefined) {
    if (file === undefined) return;
    let base64: string;
    try {
      base64 = await readBase64(file);
    } catch {
      setError(t("admin.world.discoveryIcon.errors.invalid"));
      return;
    }
    await send("PUT", { icon: base64 });
  }

  return (
    <>
      <div className="row">
        <div className="achievement-picture">
          {icon === null ? (
            <span className="hint">{t("admin.world.discoveryIcon.none")}</span>
          ) : (
            <img src={icon} alt="" />
          )}
        </div>
        <div className="grow">{children}</div>
        <label className="btn soft sm" aria-disabled={disabled || busy}>
          {icon === null
            ? t("admin.world.discoveryIcon.add")
            : t("admin.world.discoveryIcon.change")}
          <input
            type="file"
            accept="image/png"
            className="visually-hidden"
            aria-label={inputLabel}
            disabled={disabled || busy}
            onChange={(event) => {
              void pick(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        {icon !== null && (
          <button
            type="button"
            className="btn ghost sm"
            disabled={disabled || busy}
            onClick={() => void send("DELETE")}
          >
            {t("admin.world.discoveryIcon.remove")}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </>
  );
}
