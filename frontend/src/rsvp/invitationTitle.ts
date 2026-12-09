// The invitation's title of the global yes or no mode (RSVP-28): what the admin entered, else the
// site's name (the event's name the header shows). Resolved here, in the frontend, because the
// name is already loaded there; the API carries the entered text only.
import { useSiteName } from "../guest/site.ts";

/** The title to show with the yes or no; empty while neither a title nor the name is known. */
export function useInvitationTitle(entered: string): string {
  const siteName = useSiteName();
  const title = entered.trim();
  return title !== "" ? title : (siteName ?? "");
}
