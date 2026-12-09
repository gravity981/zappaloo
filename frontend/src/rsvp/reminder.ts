// The quiet reminder for an unanswered RSVP (RSVP-27, sw-architecture.md 7.4, UX decisions Q76 – Q85 of epic 6.5, changed
// in story 6.5l): the red «!» on the site's title in the website's header and in the game's bar, and the state it and the
// start page's card read. Both show for every unanswered guest while the RSVP is open; whether the guest chose "Später"
// does not matter (it is stored for the redeem flow only).
import { useEffect, useState } from "react";
import { rsvpStateSchema } from "@zappaloo/shared";
import type { RsvpState } from "@zappaloo/shared";
import { apiRequest } from "../app/api.ts";
import { rsvpUnanswered } from "./landing.ts";

/** The RSVP is open (the deadline has not passed) and the guest has not answered: the reminder and the start page's card (RSVP-27). */
export function rsvpOpenAndUnanswered(state: RsvpState): boolean {
  return !state.closed && rsvpUnanswered(state);
}

/** The reminder on the title shows: the RSVP is open and unanswered (RSVP-27); unknown while the state loads. */
export function reminderShown(state: RsvpState | undefined): boolean {
  return state !== undefined && rsvpOpenAndUnanswered(state);
}

/**
 * The guest's RSVP state, loaded again whenever `reload` changes (the page the guest is on, or the game's overlay
 * closing): undefined while it loads, when the guest does not answer (`enabled` is false) or when it fails; a failed
 * request shows no reminder.
 */
export function useRsvpState(enabled: boolean, reload: unknown): RsvpState | undefined {
  const [state, setState] = useState<RsvpState>();
  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    void apiRequest("GET", "/api/rsvp").then((result) => {
      if (cancelled) return;
      const parsed = rsvpStateSchema.safeParse(result.body);
      setState(result.ok && parsed.success ? parsed.data : undefined);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, reload]);
  return enabled ? state : undefined;
}
