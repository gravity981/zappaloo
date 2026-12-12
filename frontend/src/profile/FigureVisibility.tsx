// The switch "Meine Figur in der Welt zeigen" in the profile card "Figur" (PRES-16; UX mock `profile`, state "Konto mit
// admin oder staff"): an account with `admin` or `staff`, with or without `vip`, has it, on by default; it is saved
// when it is switched. While a save runs the switch waits, so a second tap does not send the same value again.
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { canHideFigure, figureVisibilitySchema } from "@zappaloo/shared";
import { apiRequest } from "../app/api.ts";
import { useSession } from "../app/session.ts";

export default function FigureVisibility() {
  const { t } = useTranslation();
  const session = useSession();
  const hintId = useId();
  const allowed = session.user !== null && canHideFigure(session.user.roles);
  const [visible, setVisible] = useState<boolean>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!allowed) return undefined;
    let cancelled = false;
    void apiRequest("GET", "/api/profile/figure-visibility").then((result) => {
      if (cancelled) return;
      const parsed = figureVisibilitySchema.safeParse(result.body);
      if (result.ok && parsed.success) setVisible(parsed.data.visible);
      else setLoadFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [allowed]);
  if (!allowed) return null;
  if (visible === undefined) {
    return loadFailed ? (
      <div className="setrow">
        <div className="grow">
          <b className="sm">{t("avatar.showFigure")}</b>
          <span role="alert" className="error">
            {t("avatar.showFigureLoadFailed")}
          </span>
        </div>
      </div>
    ) : null;
  }

  async function change(next: boolean): Promise<void> {
    setFailed(false);
    setSaving(true);
    const result = await apiRequest("PUT", "/api/profile/figure-visibility", {
      csrfToken: session.csrfToken,
      body: { visible: next },
    });
    setSaving(false);
    const parsed = figureVisibilitySchema.safeParse(result.body);
    if (result.ok && parsed.success) setVisible(parsed.data.visible);
    else setFailed(true);
  }

  return (
    <div className="setrow">
      <div className="grow">
        <b className="sm">{t("avatar.showFigure")}</b>
        <span className="hint" id={hintId}>
          {t("avatar.showFigureHint")}
        </span>
        {failed && (
          <span role="alert" className="error">
            {t("avatar.showFigureFailed")}
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        className="switch"
        aria-checked={visible}
        aria-label={t("avatar.showFigure")}
        aria-describedby={hintId}
        aria-busy={saving}
        disabled={saving}
        onClick={() => {
          void change(!visible);
        }}
      />
    </div>
  );
}
