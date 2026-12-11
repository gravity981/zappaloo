// Stores the collectibles a guest picks up (GAME-47), and, with another storage key, the NPCs a guest talks to (QST-03). The item is gone in the game at once; the find goes to the
// server in the background. A find the server did not take (offline, a slow connection) stays in the queue, is sent
// again with the next find and every RETRY_MS, and never shows an error: the guest has nothing to do about it.
// The waiting finds are kept in the tab (sessionStorage, per user account), so that a find made just before the game
// closes or the page reloads is sent when the game opens again, and its item stays gone meanwhile (decided
// 2026-12-01, story 6.2n).

/** How long a find waits before it is sent again. */
export const RETRY_MS = 30_000;

export interface Find {
  mapId: string;
  object: string;
}

export type SendFind = (
  find: Find,
) => Promise<{ ok: boolean; status: number; errorCode?: string | undefined }>;

/** Where the waiting finds of one user account are kept in the tab. */
export interface FindStore {
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  userId: number;
  /** The storage key; the finds' own key (`findsKey`) when not given. A queue of talks passes `talksKey`. */
  key?: string;
}

/** The storage key of a user account's waiting finds. */
export function findsKey(userId: number): string {
  return `zappaloo.game.finds.${String(userId)}`;
}

/** The storage key of a user account's waiting talks (QST-03). */
export function talksKey(userId: number): string {
  return `zappaloo.game.talks.${String(userId)}`;
}

/** The storage key of a user account's waiting meetings of guests (ACH-08). */
export function guestsKey(userId: number): string {
  return `zappaloo.game.guests.${String(userId)}`;
}

/** The key of a find: its map and object. */
export function findKey(find: Find): string {
  return `${find.mapId}/${find.object}`;
}

/** A rejection that sending again cannot change: the object is not in the world (any more). */
function final(result: { ok: boolean; status: number }): boolean {
  return result.ok || result.status === 404;
}

function isFind(value: unknown): value is Find {
  if (typeof value !== "object" || value === null) return false;
  const { mapId, object } = value as Record<string, unknown>;
  return typeof mapId === "string" && typeof object === "string";
}

/** The finds kept in the tab; unreadable storage or content counts as none. */
function loadFinds(store: FindStore | undefined): Find[] {
  if (store === undefined) return [];
  try {
    const parsed: unknown = JSON.parse(
      store.storage.getItem(store.key ?? findsKey(store.userId)) ?? "[]",
    );
    return Array.isArray(parsed) ? parsed.filter(isFind) : [];
  } catch {
    return [];
  }
}

export class CollectQueue {
  readonly #send: SendFind;
  readonly #store: FindStore | undefined;
  readonly #pending = new Map<string, Find>();
  #sending = false;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #stopped = false;

  /** Takes over the finds a closed game of the same account left waiting in the tab. */
  constructor(send: SendFind, store?: FindStore) {
    this.#send = send;
    this.#store = store;
    for (const find of loadFinds(store)) this.#pending.set(findKey(find), find);
  }

  /** Queues a find and sends everything that waits. */
  add(find: Find): void {
    this.#pending.set(findKey(find), find);
    this.#save();
    void this.flush();
  }

  /**
   * Sends the waiting finds one after the other, until none waits: a find added while a send is under way is sent in
   * the same run. The first failure stops the run and schedules the next one.
   */
  async flush(): Promise<void> {
    if (this.#sending) return;
    this.#sending = true;
    try {
      for (;;) {
        const next = this.#pending.entries().next();
        if (next.done === true) break;
        const [key, find] = next.value;
        const result = await this.#send(find);
        if (!final(result)) {
          this.#schedule();
          return;
        }
        // Only the entry that was sent goes: an add during the send (a second talk to the same NPC) waits for the next run.
        if (this.#pending.get(key) === find) this.#pending.delete(key);
        this.#save();
      }
    } finally {
      this.#sending = false;
    }
  }

  /** The number of finds that are not stored yet. */
  get waiting(): number {
    return this.#pending.size;
  }

  /** The keys (`map/object`) of the finds that are not stored yet: their items stay gone in the game. */
  get waitingKeys(): string[] {
    return [...this.#pending.keys()];
  }

  /** Ends the retries (the game closed); finds that are still waiting are sent when the game opens again. */
  stop(): void {
    this.#stopped = true;
    if (this.#timer !== undefined) clearTimeout(this.#timer);
    this.#timer = undefined;
  }

  #save(): void {
    if (this.#store === undefined) return;
    const key = this.#store.key ?? findsKey(this.#store.userId);
    try {
      if (this.#pending.size === 0) this.#store.storage.removeItem(key);
      else this.#store.storage.setItem(key, JSON.stringify([...this.#pending.values()]));
    } catch {
      // Without storage the finds wait for this game only.
    }
  }

  #schedule(): void {
    if (this.#stopped || this.#timer !== undefined) return;
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      void this.flush();
    }, RETRY_MS);
  }
}
