// The guest's discovery log in the game (GAME-59): read when the game is shown (`enabled`: after the guided first
// entry, with a world) and again after each find and each talk
// answer, so it follows the game without a reload. The latest answer stays in the page's state; the button and the
// rows compare the `changedAt` of the entries with the time the log was last closed (GAME-58, story 7.3d).
import { useCallback, useEffect, useRef, useState } from "react";
import { discoveriesSchema } from "@zappaloo/shared";
import type { Discoveries, Discovery } from "@zappaloo/shared";
import { apiRequest } from "../app/api.ts";

/** The later of two ISO times; null counts as never. */
export const latest = (a: string | null, b: string | null): string | null =>
  a === null ? b : b === null ? a : a >= b ? a : b;

/**
 * An entry is new when it changed after the log was last closed, or the log was never closed (GAME-58); an entry
 * without progress has no `changedAt` and is never new.
 */
export const isNewEntry = (entry: Discovery, readAt: string | null): boolean =>
  entry.changedAt !== null && (readAt === null || entry.changedAt > readAt);

export interface DiscoveryLogState {
  /** The latest answer; undefined until the first one arrived. */
  log: Discoveries | undefined;
  /** The last request failed (the previous answer, if any, stays). */
  failed: boolean;
  /** Reads the log again. Answers come back in the order they were asked. */
  refresh: () => void;
  /**
   * The time up to which the log counts as read: the server's `readAt` or the latest change the guest has closed the
   * log over, whichever is later (the second one also holds while the server could not be reached). Null: never.
   */
  readAt: string | null;
  /**
   * The log was closed (GAME-58): everything in it is read, at once here and then on the server. A failed call is not
   * repeated by itself; the next closing sends it again.
   */
  markRead: (csrfToken: string | null) => void;
}

/** `enabled`: the game is shown; until then nothing is read (review of epic 7.3). */
export function useDiscoveries(enabled: boolean): DiscoveryLogState {
  const [log, setLog] = useState<Discoveries>();
  const [failed, setFailed] = useState(false);
  const [closedOver, setClosedOver] = useState<string | null>(null);
  const asked = useRef(0);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const refresh = useCallback(() => {
    asked.current += 1;
    const mine = asked.current;
    void apiRequest("GET", "/api/world/discoveries").then((result) => {
      // An older answer never replaces a newer one.
      if (!alive.current || mine !== asked.current) return;
      const parsed = discoveriesSchema.safeParse(result.body);
      if (result.ok && parsed.success) {
        setLog(parsed.data);
        setFailed(false);
      } else {
        setFailed(true);
      }
    });
  }, []);
  useEffect(() => {
    if (enabled) refresh();
  }, [enabled, refresh]);
  const logRef = useRef(log);
  useEffect(() => {
    logRef.current = log;
  });
  const markRead = useCallback((csrfToken: string | null) => {
    // The newest change seen is the local mark, so that no clock of the device is compared with the server's.
    const newest = (logRef.current?.entries ?? []).reduce<string | null>(
      (at, entry) => latest(at, entry.changedAt),
      null,
    );
    setClosedOver((before) => latest(before, newest));
    // A failed call is ignored: the local mark stays and the next closing sends it again.
    if (newest !== null) {
      void apiRequest("PUT", "/api/world/discoveries/read", { body: { upTo: newest }, csrfToken });
    }
  }, []);
  return { log, failed, refresh, readAt: latest(log?.readAt ?? null, closedOver), markRead };
}
