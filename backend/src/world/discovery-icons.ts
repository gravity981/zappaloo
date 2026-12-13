// The optional icons of the discovery log (QST-09, MAP-39, story 7.3g): one per quest and one per collectible set, a PNG
// up to 128 × 128 pixels kept as uploaded, like an achievement's icon (ACH-06) but a row of its own. A set's icon is
// kept by the set's id, so it survives a new world package while the id stays. The audit entries name ids only.
import { and, eq } from "drizzle-orm";
import sharp from "sharp";
import { ACHIEVEMENT_ICON } from "@zappaloo/shared";
import { detectImage } from "../content/images.ts";
import { discoveryIcons, quests } from "../database/schema.ts";
import type { Database } from "../database/database.ts";
import type { Actor, EventService } from "../event/service.ts";

export type DiscoveryIconKind = "quest" | "set";

export class DiscoveryIconError extends Error {
  readonly code:
    | "quest_not_found"
    | "set_not_found"
    | "icon_not_found"
    | "icon_too_large"
    | "icon_type"
    | "icon_invalid";

  constructor(code: DiscoveryIconError["code"], message: string) {
    super(message);
    this.name = "DiscoveryIconError";
    this.code = code;
  }
}

type Reader = Pick<Database["db"], "select">;

/** The address of an icon; the version lets the browser keep it, and a new icon is a new address. */
const addressOf = (kind: DiscoveryIconKind, id: string, updatedAt: Date): string =>
  `/api/world/discovery-icons/${kind}/${encodeURIComponent(id)}?v=${String(updatedAt.getTime())}`;

/** The addresses of the icons of all quests or all sets, by id; an id without an icon is missing. */
export function discoveryIconAddresses(
  db: Reader,
  eventId: string,
  kind: DiscoveryIconKind,
): Map<string, string> {
  return new Map(
    db
      .select({ id: discoveryIcons.targetId, at: discoveryIcons.updatedAt })
      .from(discoveryIcons)
      .where(and(eq(discoveryIcons.eventId, eventId), eq(discoveryIcons.kind, kind)))
      .all()
      .map((row) => [row.id, addressOf(kind, row.id, row.at)]),
  );
}

/** The icon of a quest or a set, or undefined without one. */
export function discoveryIcon(
  db: Reader,
  eventId: string,
  kind: DiscoveryIconKind,
  id: string,
): { bytes: Buffer; mime: string } | undefined {
  const row = db
    .select({ icon: discoveryIcons.icon, mime: discoveryIcons.iconMime })
    .from(discoveryIcons)
    .where(
      and(
        eq(discoveryIcons.eventId, eventId),
        eq(discoveryIcons.kind, kind),
        eq(discoveryIcons.targetId, id),
      ),
    )
    .get();
  return row === undefined ? undefined : { bytes: row.icon, mime: row.mime };
}

/** A PNG of at most 100 KB and 128 × 128 pixels, as Base64; it is kept as uploaded so that pixel art stays crisp. */
async function checkIcon(base64: string): Promise<Buffer> {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) {
    throw new DiscoveryIconError("icon_invalid", "the icon is not Base64");
  }
  const bytes = Buffer.from(base64, "base64");
  if (bytes.byteLength > ACHIEVEMENT_ICON.bytes) {
    throw new DiscoveryIconError("icon_too_large", "the icon is larger than 100 KB");
  }
  if (detectImage(bytes)?.mime !== "image/png") {
    throw new DiscoveryIconError("icon_type", "the icon is not a PNG image");
  }
  let size: { width: number; height: number };
  try {
    const meta = await sharp(bytes).metadata();
    size = { width: meta.width, height: meta.height };
  } catch {
    throw new DiscoveryIconError("icon_invalid", "the icon cannot be read");
  }
  if (size.width > ACHIEVEMENT_ICON.side || size.height > ACHIEVEMENT_ICON.side) {
    throw new DiscoveryIconError("icon_too_large", "the icon is larger than 128 pixels");
  }
  return bytes;
}

export class DiscoveryIconService {
  readonly #database: Database;
  readonly #event: EventService;
  readonly #setIds: () => string[];
  readonly #now: () => Date;

  /** `setIds` names the collectible sets of the active world, the sets an icon can be uploaded for. */
  constructor(
    database: Database,
    event: EventService,
    setIds: () => string[],
    now: () => Date = () => new Date(),
  ) {
    this.#database = database;
    this.#event = event;
    this.#setIds = setIds;
    this.#now = now;
  }

  /** Stores the icon of a quest or a set, replacing the one it had; audited with the id only. */
  async set(kind: DiscoveryIconKind, id: string, base64: string, actor: Actor): Promise<void> {
    this.#require(kind, id);
    const bytes = await checkIcon(base64);
    const eventId = this.#event.eventId;
    const values = { icon: bytes, iconMime: "image/png", updatedAt: this.#now() };
    this.#database.db.transaction((tx) => {
      tx.insert(discoveryIcons)
        .values({ eventId, kind, targetId: id, ...values })
        .onConflictDoUpdate({
          target: [discoveryIcons.eventId, discoveryIcons.kind, discoveryIcons.targetId],
          set: values,
        })
        .run();
      this.#event.audit(actor, this.#action(kind), { [kind]: id }, tx);
    });
  }

  /** Removes the icon of a quest or a set; audited with the id only. */
  remove(kind: DiscoveryIconKind, id: string, actor: Actor): void {
    const eventId = this.#event.eventId;
    this.#database.db.transaction((tx) => {
      const removed = tx
        .delete(discoveryIcons)
        .where(
          and(
            eq(discoveryIcons.eventId, eventId),
            eq(discoveryIcons.kind, kind),
            eq(discoveryIcons.targetId, id),
          ),
        )
        .returning({ id: discoveryIcons.targetId })
        .all();
      if (removed.length === 0) {
        throw new DiscoveryIconError("icon_not_found", "there is no such icon");
      }
      this.#event.audit(actor, this.#action(kind), { [kind]: id, removed: true }, tx);
    });
  }

  #action(kind: DiscoveryIconKind): string {
    return kind === "quest" ? "quest.icon" : "collectible-set.icon";
  }

  /** The quest or the set must exist (a set: in the active world). */
  #require(kind: DiscoveryIconKind, id: string): void {
    if (kind === "set") {
      if (!this.#setIds().includes(id)) {
        throw new DiscoveryIconError("set_not_found", "the world has no such collectible set");
      }
      return;
    }
    const found = this.#database.db
      .select({ id: quests.id })
      .from(quests)
      .where(and(eq(quests.eventId, this.#event.eventId), eq(quests.id, id)))
      .get();
    if (found === undefined)
      throw new DiscoveryIconError("quest_not_found", "there is no such quest");
  }
}
