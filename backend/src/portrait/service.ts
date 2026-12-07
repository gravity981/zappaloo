// The portrait library of the game world (sw-architecture.md 6.2, 14.4; CNT-08, CNT-11): the admin keeps the portraits of
// the dialogues once in Erlebniswelt › Porträts, a dialogue picks one or none, and a portrait that a dialogue uses cannot
// be deleted (the error names the dialogues, as for places, CNT-07). The picture is JPEG, PNG or WebP by content, at most
// 1 MB and 512 pixels per side, and kept as uploaded so that pixel art stays crisp. Every change and its audit entry
// (ids only, never names) run in one transaction.
import { and, eq } from "drizzle-orm";
import sharp from "sharp";
import { PORTRAIT_LIMITS } from "@zappaloo/shared";
import type { Portrait, PortraitUse } from "@zappaloo/shared";
import { detectImage } from "../content/images.ts";
import { dialogues, portraits } from "../database/schema.ts";
import type { Database } from "../database/database.ts";
import type { Actor, EventService } from "../event/service.ts";

export class PortraitError extends Error {
  readonly code:
    | "portrait_not_found"
    | "portrait_in_use"
    | "portrait_too_large"
    | "portrait_type"
    | "portrait_invalid";
  /** For `portrait_in_use`: the dialogues that show the portrait. */
  readonly used: PortraitUse[];

  constructor(code: PortraitError["code"], message: string, used: PortraitUse[] = []) {
    super(message);
    this.name = "PortraitError";
    this.code = code;
    this.used = used;
  }
}

type Row = typeof portraits.$inferSelect;

/** Checks an upload (CNT-08) and returns it with its detected media type. */
async function checkedPicture(upload: Uint8Array): Promise<{ bytes: Buffer; mime: string }> {
  if (upload.byteLength > PORTRAIT_LIMITS.bytes) {
    throw new PortraitError("portrait_too_large", "the portrait is larger than 1 MB");
  }
  const detected = detectImage(upload);
  if (detected === undefined) {
    throw new PortraitError("portrait_type", "the file is not a JPEG, PNG or WebP image");
  }
  let size: { width: number; height: number };
  try {
    const meta = await sharp(upload).metadata();
    size = { width: meta.width, height: meta.height };
  } catch {
    throw new PortraitError("portrait_invalid", "the portrait cannot be read");
  }
  if (size.width > PORTRAIT_LIMITS.side || size.height > PORTRAIT_LIMITS.side) {
    throw new PortraitError("portrait_too_large", "the portrait is larger than 512 pixels");
  }
  return { bytes: Buffer.from(upload), mime: detected.mime };
}

export class PortraitService {
  readonly #database: Database;
  readonly #event: EventService;

  constructor(database: Database, event: EventService) {
    this.#database = database;
    this.#event = event;
  }

  #row(id: number): Row | undefined {
    return this.#database.db
      .select()
      .from(portraits)
      .where(and(eq(portraits.eventId, this.#event.eventId), eq(portraits.id, id)))
      .get();
  }

  #require(id: number): Row {
    const row = this.#row(id);
    if (row === undefined)
      throw new PortraitError("portrait_not_found", "there is no such portrait");
    return row;
  }

  /** The dialogues that show the portrait, by id. */
  #usedBy(id: number): PortraitUse[] {
    return this.#database.db
      .select({ id: dialogues.id, npcName: dialogues.npcName })
      .from(dialogues)
      .where(and(eq(dialogues.eventId, this.#event.eventId), eq(dialogues.portraitId, id)))
      .all()
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  #portrait(row: Row): Portrait {
    return {
      id: row.id,
      name: row.name,
      version: row.updatedAt.getTime(),
      usedBy: this.#usedBy(row.id),
    };
  }

  /** The portraits by name, with the dialogues that show them. */
  list(): Portrait[] {
    return this.#database.db
      .select()
      .from(portraits)
      .where(eq(portraits.eventId, this.#event.eventId))
      .all()
      .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id)
      .map((row) => this.#portrait(row));
  }

  get(id: number): Portrait {
    return this.#portrait(this.#require(id));
  }

  /** Adds a portrait to the library. */
  async create(name: string, upload: Uint8Array, actor: Actor): Promise<Portrait> {
    const picture = await checkedPicture(upload);
    const eventId = this.#event.eventId;
    const id = this.#database.db.transaction((tx) => {
      const row = tx
        .insert(portraits)
        .values({
          eventId,
          name,
          picture: picture.bytes,
          mime: picture.mime,
          updatedAt: new Date(),
        })
        .returning({ id: portraits.id })
        .get();
      this.#event.audit(actor, "portrait.create", { portrait: row.id }, tx);
      return row.id;
    });
    return this.get(id);
  }

  rename(id: number, name: string, actor: Actor): Portrait {
    this.#require(id);
    this.#database.db.transaction((tx) => {
      tx.update(portraits)
        .set({ name })
        .where(and(eq(portraits.eventId, this.#event.eventId), eq(portraits.id, id)))
        .run();
      this.#event.audit(actor, "portrait.update", { portrait: id }, tx);
    });
    return this.get(id);
  }

  /** Replaces the picture; the version in its address changes, so the game shows it at its next load. */
  async replacePicture(id: number, upload: Uint8Array, actor: Actor): Promise<Portrait> {
    this.#require(id);
    const picture = await checkedPicture(upload);
    this.#database.db.transaction((tx) => {
      tx.update(portraits)
        .set({ picture: picture.bytes, mime: picture.mime, updatedAt: new Date() })
        .where(and(eq(portraits.eventId, this.#event.eventId), eq(portraits.id, id)))
        .run();
      this.#event.audit(actor, "portrait.picture", { portrait: id }, tx);
    });
    return this.get(id);
  }

  /** Deletes a portrait that no dialogue shows; the error names the dialogues that do. */
  delete(id: number, actor: Actor): void {
    this.#require(id);
    const used = this.#usedBy(id);
    if (used.length > 0) {
      throw new PortraitError("portrait_in_use", "a dialogue shows this portrait", used);
    }
    this.#database.db.transaction((tx) => {
      tx.delete(portraits)
        .where(and(eq(portraits.eventId, this.#event.eventId), eq(portraits.id, id)))
        .run();
      this.#event.audit(actor, "portrait.delete", { portrait: id }, tx);
    });
  }

  /** The picture, or undefined for a portrait that does not exist. */
  picture(id: number): { bytes: Buffer; mime: string } | undefined {
    const row = this.#row(id);
    return row === undefined ? undefined : { bytes: row.picture, mime: row.mime };
  }
}
