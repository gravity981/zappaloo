// Stores the collectibles a guest picks up (GAME-47). The item is gone in the game at once; the find goes to the
// server in the background. A find the server did not take (offline, a slow connection) stays in the queue, is sent
// again with the next find and every RETRY_MS, and never shows an error: the guest has nothing to do about it.

/** How long a find waits before it is sent again. */
export const RETRY_MS = 30_000;

export interface Find {
  mapId: string;
  object: string;
}

export type SendFind = (
  find: Find,
) => Promise<{ ok: boolean; status: number; errorCode?: string | undefined }>;

/** A rejection that sending again cannot change: the object is not in the world (any more). */
function final(result: { ok: boolean; status: number }): boolean {
  return result.ok || result.status === 404;
}

export class CollectQueue {
  readonly #send: SendFind;
  readonly #pending = new Map<string, Find>();
  #sending = false;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #stopped = false;

  constructor(send: SendFind) {
    this.#send = send;
  }

  /** Queues a find and sends everything that waits. */
  add(find: Find): void {
    this.#pending.set(`${find.mapId}/${find.object}`, find);
    void this.flush();
  }

  /** Sends the waiting finds one after the other; the first failure stops the run and schedules the next one. */
  async flush(): Promise<void> {
    if (this.#sending) return;
    this.#sending = true;
    try {
      for (const [key, find] of [...this.#pending]) {
        const result = await this.#send(find);
        if (!final(result)) {
          this.#schedule();
          return;
        }
        this.#pending.delete(key);
      }
    } finally {
      this.#sending = false;
    }
  }

  /** The number of finds that are not stored yet. */
  get waiting(): number {
    return this.#pending.size;
  }

  /** Ends the retries (the game closed); finds that are still waiting are sent when the game opens again. */
  stop(): void {
    this.#stopped = true;
    if (this.#timer !== undefined) clearTimeout(this.#timer);
    this.#timer = undefined;
  }

  #schedule(): void {
    if (this.#stopped || this.#timer !== undefined) return;
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      void this.flush();
    }, RETRY_MS);
  }
}
