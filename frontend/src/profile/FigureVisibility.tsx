// The switch "Meine Figur in der Welt zeigen" in the profile card "Figur" (PRES-16; UX mock `profile`, state "Konto mit
// admin oder staff"): an account with `admin` or `staff`, with or without `vip`, has it, on by default; it is saved
// when it is switched.
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { canHideFigure, figureVisibilitySchema } from "@zappaloo/shared";
import { apiRequest } from "../app/api.ts";
import { useSession } from "../app/session.ts";

export default function FigureVisibility() {
  const { t } = useTranslation();
  const session = useSession();
  const allowed = session.user !== null && canHideFigure(session.user.roles);
  const [visible, setVisible] = useState<boolean>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!allowed) return undefined;
    let cancelled = false;
    void apiRequest("GET", "/api/profile/figure-visibility").then((result) => {
      const parsed = figureVisibilitySchema.safeParse(result.body);
      if (!cancelled && result.ok && parsed.success) setVisible(parsed.data.visible);
    });
    return () => {
      cancelled = true;
    };
  }, [allowed]);
  if (!allowed || visible === undefined) return null;

  async function change(next: boolean): Promise<void> {
    setFailed(false);
    const result = await apiRequest("PUT", "/api/profile/figure-visibility", {
      csrfToken: session.csrfToken,
      body: { visible: next },
    });
    const parsed = figureVisibilitySchema.safeParse(result.body);
    if (result.ok && parsed.success) setVisible(parsed.data.visible);
    else setFailed(true);
  }

  return (
    <div className="setrow">
      <div className="grow">
        <b className="sm">{t("avatar.showFigure")}</b>
        <span className="hint">{t("avatar.showFigureHint")}</span>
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
        onClick={() => {
          void change(!visible);
        }}
      />
    </div>
  );
}
