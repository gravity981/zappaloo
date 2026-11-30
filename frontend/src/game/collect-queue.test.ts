import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CollectQueue, RETRY_MS } from "./collect-queue.ts";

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
});
