import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CollectQueue, findsKey, guestsKey, RETRY_MS, talksKey } from "./collect-queue.ts";

const find = { mapId: "garten", object: "ring-1" };

describe("the queue of finds (GAME-47)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("[GAME-47] a find the server took leaves the queue", async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    const queue = new CollectQueue(send);
    queue.add(find);
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(1);
    expect(queue.waiting).toBe(0);
  });

  it("[GAME-47] a find the server did not take is sent again later, without a message", async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 0 })
      .mockResolvedValue({ ok: true, status: 204 });
    const queue = new CollectQueue(send);
    queue.add(find);
    await vi.advanceTimersByTimeAsync(0);
    expect(queue.waiting).toBe(1);
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    expect(send).toHaveBeenCalledTimes(2);
    expect(queue.waiting).toBe(0);
  });

  it("[GAME-47] a find of an object that is gone (404) is dropped, and stop ends the retries", async () => {
    const send = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    const queue = new CollectQueue(send);
    queue.add(find);
    await vi.advanceTimersByTimeAsync(0);
    expect(queue.waiting).toBe(0);

    const failing = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    const second = new CollectQueue(failing);
    second.add(find);
    await vi.advanceTimersByTimeAsync(0);
    second.stop();
    await vi.advanceTimersByTimeAsync(RETRY_MS * 3);
    expect(failing).toHaveBeenCalledTimes(1);
  });

  it("[GAME-47] a find picked up while another is being sent is sent in the same run", async () => {
    let answer: (value: { ok: boolean; status: number }) => void = () => undefined;
    const send = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            answer = resolve;
          }),
      )
      .mockResolvedValue({ ok: true, status: 204 });
    const queue = new CollectQueue(send);
    queue.add(find);
    queue.add({ mapId: "garten", object: "ring-2" });
    answer({ ok: true, status: 204 });
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenLastCalledWith({ mapId: "garten", object: "ring-2" });
    expect(queue.waiting).toBe(0);
  });

  it("[QST-03] a talk to the same NPC again while the first is being sent is not lost: only the entry that was sent leaves", async () => {
    let answer: (value: { ok: boolean; status: number }) => void = () => undefined;
    const send = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            answer = resolve;
          }),
      )
      .mockResolvedValue({ ok: true, status: 204 });
    const queue = new CollectQueue(send);
    const npc = { mapId: "kirche", object: "kuester" };
    queue.add(npc);
    queue.add({ ...npc });
    answer({ ok: true, status: 204 });
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(2);
    expect(queue.waiting).toBe(0);
  });

  it("[GAME-47] a find not sent when the game closes waits in the tab for the user's next game", async () => {
    const storage = new Map<string, string>();
    const store = {
      userId: 7,
      storage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => void storage.set(key, value),
        removeItem: (key: string) => void storage.delete(key),
      },
    };
    const offline = vi.fn().mockResolvedValue({ ok: false, status: 0 });
    const closed = new CollectQueue(offline, store);
    closed.add(find);
    await vi.advanceTimersByTimeAsync(0);
    closed.stop();
    expect(storage.get(findsKey(7))).toBeDefined();

    // Another account in the same tab does not send it.
    expect(new CollectQueue(offline, { ...store, userId: 8 }).waitingKeys).toEqual([]);

    const send = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    const next = new CollectQueue(send, store);
    expect(next.waitingKeys).toEqual(["garten/ring-1"]);
    await next.flush();
    expect(send).toHaveBeenCalledWith(find);
    expect(storage.has(findsKey(7))).toBe(false);
  });

  it("[GAME-47] unreadable stored finds count as none", () => {
    const storage = {
      getItem: () => "{not json",
      setItem: () => undefined,
      removeItem: () => undefined,
    };
    expect(new CollectQueue(vi.fn(), { storage, userId: 1 }).waiting).toBe(0);
  });
});

describe("the queue of talks (QST-03)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("[QST-03] a talk the server did not take waits in the tab under its own key and is sent in the next game", async () => {
    const storage = new Map<string, string>();
    const store = {
      userId: 7,
      key: talksKey(7),
      storage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => void storage.set(key, value),
        removeItem: (key: string) => void storage.delete(key),
      },
    };
    const talk = { mapId: "kirche", object: "kuester" };
    const closed = new CollectQueue(vi.fn().mockResolvedValue({ ok: false, status: 0 }), store);
    closed.add(talk);
    await vi.advanceTimersByTimeAsync(0);
    closed.stop();
    // The finds' key stays free: a waiting talk is no find.
    expect(storage.has(findsKey(7))).toBe(false);
    expect(storage.has(talksKey(7))).toBe(true);

    const send = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const next = new CollectQueue(send, store);
    await next.flush();
    expect(send).toHaveBeenCalledWith(talk);
    expect(storage.has(talksKey(7))).toBe(false);
  });
});

describe("the queue of guests met (ACH-08)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** A tab storage under the meetings' own key, as the game sets it up. */
  const tab = () => {
    const storage = new Map<string, string>();
    return {
      storage,
      store: {
        userId: 7,
        key: guestsKey(7),
        storage: {
          getItem: (key: string) => storage.get(key) ?? null,
          setItem: (key: string, value: string) => void storage.set(key, value),
          removeItem: (key: string) => void storage.delete(key),
        },
      },
    };
  };
  const meeting = { mapId: "guests", object: "u12" };

  it("[ACH-08] a meeting the server did not take is sent again silently, under its own key in the tab", async () => {
    const { storage, store } = tab();
    const send = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValue({ ok: true, status: 200 });
    const queue = new CollectQueue(send, store);
    queue.add(meeting);
    await vi.advanceTimersByTimeAsync(0);
    expect(queue.waiting).toBe(1);
    expect(storage.has(guestsKey(7))).toBe(true);
    expect(storage.has(findsKey(7)) || storage.has(talksKey(7))).toBe(false);
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    expect(send).toHaveBeenCalledTimes(2);
    expect(queue.waiting).toBe(0);
    expect(storage.has(guestsKey(7))).toBe(false);
    queue.stop();
  });

  it("[ACH-08] a guest the server refuses (404: no figure for the player, or their own companion) is dropped, not sent again", async () => {
    const { storage, store } = tab();
    const send = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    const queue = new CollectQueue(send, store);
    queue.add(meeting);
    await vi.advanceTimersByTimeAsync(RETRY_MS * 2);
    expect(send).toHaveBeenCalledTimes(1);
    expect(queue.waiting).toBe(0);
    expect(storage.has(guestsKey(7))).toBe(false);
    queue.stop();
  });
});
