import type { GuestFigure } from "@zappaloo/shared";

/** The address of a guest's photo; the version lets the browser keep it. Without a photo: undefined. */
export function guestPhotoUrl(guest: GuestFigure): string | undefined {
  return guest.photo === null
    ? undefined
    : `/api/world/guests/${guest.id}/photo?v=${String(guest.photo)}`;
}
