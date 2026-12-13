// The guest's discovery log in the game (GAME-59): read when the game opens and again after each find and each talk
// answer, so it follows the game without a reload. The latest answer stays in the page's state, so that the button
// of story 7.3d can compare the `changedAt` of its entries with the time the log was last opened.
import { useCallback, useEffect, useRef, useState } from "react";
import { discoveriesSchema } from "@zappaloo/shared";
import type { Discoveries } from "@zappaloo/shared";
import { apiRequest } from "../app/api.ts";

export interface DiscoveryLogState {
  /** The latest answer; undefined until the first one arrived. */
  log: Discoveries | undefined;
  /** The last request failed (the previous answer, if any, stays). */
  failed: boolean;
  /** Reads the log again. Answers come back in the order they were asked. */
  refresh: () => void;
}

export function useDiscoveries(): DiscoveryLogState {
  const [log, setLog] = useState<Discoveries>();
  const [failed, setFailed] = useState(false);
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
    refresh();
  }, [refresh]);
  return { log, failed, refresh };
}
