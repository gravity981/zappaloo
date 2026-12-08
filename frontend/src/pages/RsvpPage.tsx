// The guest's RSVP (RSVP-01, RSVP-03, RSVP-04, RSVP-06; sw-architecture.md 7.4). Only guests
// (`vip`) answer, and only while the feature is on. A guest who has answered is led to the section
// "Deine Anmeldung" of the profile (RSVP-26); "Ändern" there opens the wizard again with
// `state.change`, and its "Fertig" leads back.
import { useTranslation } from "react-i18next";
import { Navigate, useLocation, useNavigate } from "react-router";
import { apiRequest } from "../app/api.ts";
import { FeatureGate } from "../app/FeatureGate.tsx";
import { useSession } from "../app/session.ts";
import { RSVP_PROFILE } from "../rsvp/landing.ts";
import RsvpWizard from "../rsvp/RsvpWizard.tsx";

const FEATURE = "rsvp";
const GUEST = { kind: "guest" } as const;
/** "Später" is stored per account (RSVP-27). */
const LATER_PATH = "/api/rsvp/later";

/** `overlay`: the page runs in the game's overlay, which shows the short help text (Q88). */
export default function RsvpPage({ overlay = false }: { overlay?: boolean }) {
  const { t } = useTranslation();
  const session = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  if (!session.ready) return null;
  if (!session.user?.roles.includes("vip")) return <Navigate to="/" replace />;
  const change = (location.state as { change?: boolean } | null)?.change === true;
  /** Where "Fertig" leads: back to the profile after "Ändern" there, else to the start (RSVP-24). */
  const done = change ? RSVP_PROFILE : "/";
  return (
    <FeatureGate feature={FEATURE} fallback={<p>{t("errors.feature_disabled")}</p>}>
      <RsvpWizard
        mode={GUEST}
        change={change}
        whenAnswered={RSVP_PROFILE}
        {...(overlay ? { short: true } : {})}
        onLater={() => {
          // Stored per account (RSVP-27); the guest leaves whether or not it worked: the RSVP stays open.
          void apiRequest("PUT", LATER_PATH, { csrfToken: session.csrfToken }).finally(() => {
            void navigate("/");
          });
        }}
        onFinish={() => {
          void navigate(done);
        }}
      />
    </FeatureGate>
  );
}
