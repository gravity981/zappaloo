// The portrait library of the game world (sw-architecture.md 6.2, 14.4; CNT-08, CNT-11): the portraits of the dialogues
// are kept once in Erlebniswelt › Porträts, each with a name and a picture, and a dialogue picks one or none.
import { z } from "zod";

export const PORTRAIT_LIMITS = {
  name: 60,
  /** The picture as uploaded: bytes and pixels per side (CNT-08). */
  bytes: 1024 * 1024,
  side: 512,
} as const;

/** A dialogue that shows a portrait: its id and the figure's name. */
export const portraitUseSchema = z.object({ id: z.string(), npcName: z.string() });
export type PortraitUse = z.infer<typeof portraitUseSchema>;

/** One portrait for the admin: the version of its picture is the address of it (`/api/portraits/:id/picture?v=`). */
export const portraitSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  version: z.number().int(),
  /** The dialogues that show it; empty while it is not used. */
  usedBy: z.array(portraitUseSchema),
});
export type Portrait = z.infer<typeof portraitSchema>;

/** `GET /api/admin/portraits`. */
export const portraitsResponseSchema = z.object({ portraits: z.array(portraitSchema) });
export type PortraitsResponse = z.infer<typeof portraitsResponseSchema>;

/** `PUT /api/admin/portraits/:id`: the name of a portrait. */
export const portraitRenameSchema = z.strictObject({
  name: z.string().trim().min(1).max(PORTRAIT_LIMITS.name),
});

/** `POST /api/admin/portraits?name=`: the query that goes with the picture (the picture is the body). */
export const portraitCreateQuerySchema = z.strictObject({
  name: z.string().trim().min(1).max(PORTRAIT_LIMITS.name),
});
