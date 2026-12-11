// What a guest's app needs to start an active minigame (sw-architecture.md 4.2, 4.4; MG-01, MG-24): the name and
// description for the confirmation dialogue, the thumbnail, the address of the game's page for the frame and
// the orientation for the hint to turn the phone. Nothing of the admin's list (import, warnings, statistics).
import { z } from "zod";
import { minigameItemSchema } from "./minigame-admin.ts";

export const minigamePlayItemSchema = minigameItemSchema
  .pick({
    id: true,
    name: true,
    version: true,
    description: true,
    orientation: true,
    thumbnail: true,
  })
  /** The address of the game's page (served without sign-in, MG-18), the frame's `src`. */
  .extend({ entrypoint: z.string() });
export type MinigamePlayItem = z.infer<typeof minigamePlayItemSchema>;

/** `GET /api/minigames`: the active games of the event, for the confirmation dialogue and the labels. */
export const minigamePlayListSchema = z.object({ games: z.array(minigamePlayItemSchema) });
export type MinigamePlayList = z.infer<typeof minigamePlayListSchema>;
