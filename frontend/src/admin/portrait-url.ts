import type { Portrait } from "@zappaloo/shared";

/** The address of a portrait's picture, with its version so that a new picture is a new address (CNT-11). */
export const pictureUrl = (portrait: Pick<Portrait, "id" | "version">) =>
  `/api/portraits/${String(portrait.id)}/picture?v=${String(portrait.version)}`;
