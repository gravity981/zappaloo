// The platform behind the SDK host (sw-architecture.md 4.3, 4.4): the calls of a game become requests to the minigame
// API, and the server's refusals become the errors the SDK knows (MG-03, MG-19). The same backend plays for a guest
// and, with the admin's test routes, for the admin's test play (MG-22). Saved progress goes to the server
// (MG-23), and the leaderboards come from it (MG-10; the test play's is the event's real one, read only). The
// achievements a result unlocks (ACH-07) go to the app, never to the game (MG-02).
import {
  MINIGAME_ERROR_CODES,
  MinigameError,
  minigameAttemptSchema,
  minigameFinishResponseSchema,
  minigameLeaderboardResponseSchema,
  minigameProgressSavedSchema,
  minigameSessionSchema,
} from "@zappaloo/shared";
import type {
  MinigameBackend,
  ZappalooAttempt,
  ZappalooErrorCode,
  ZappalooFinishResult,
  ZappalooLeaderboard,
  ZappalooResult,
  ZappalooSession,
  UnlockedAchievement,
} from "@zappaloo/shared";
import type { z } from "zod";
import { apiRequest, NETWORK_ERROR } from "../app/api.ts";
import type { ApiResult } from "../app/api.ts";

/** The address of the API for a game's play, or for the admin's test play of it. */
export function minigameApiBase(gameId: string, mode: "play" | "test"): string {
  const id = encodeURIComponent(gameId);
  return mode === "play" ? `/api/minigames/${id}` : `/api/admin/minigames/${id}/test`;
}

function isErrorCode(code: string | undefined): code is ZappalooErrorCode {
  return MINIGAME_ERROR_CODES.some((known) => known === code);
}

const PLATFORM_REFUSALS: ReadonlySet<string> = new Set([
  "feature_disabled",
  "platform_closed",
  "world_access_disabled",
  "setup_incomplete",
  "unauthorized",
  "forbidden",
]);

/** What a call that did not succeed means for the game: the server's own code, or `offline` for a lost connection. */
function failure(result: ApiResult): MinigameError {
  if (result.errorCode === NETWORK_ERROR || [502, 503, 504].includes(result.status)) {
    return new MinigameError("offline");
  }
  // A refusal of the platform (the feature or the guests' world access is off, the platform is closed or not set up,
  // the session ended) is `unavailable` for the game: it cannot be played now (sw-architecture.md 4.3).
  if (result.errorCode !== undefined && PLATFORM_REFUSALS.has(result.errorCode)) {
    return new MinigameError("unavailable");
  }
  if (isErrorCode(result.errorCode)) return new MinigameError(result.errorCode);
  return new MinigameError("internal");
}

/** The answer of a call, read with its schema; anything else is an `internal` error. */
function read<Schema extends z.ZodType>(result: ApiResult, schema: Schema): z.infer<Schema> {
  if (!result.ok) throw failure(result);
  const parsed = schema.safeParse(result.body);
  if (!parsed.success) throw new MinigameError("internal");
  return parsed.data;
}

export function serverMinigameBackend(options: {
  base: string;
  csrfToken: string | null;
  /** Hears the achievements a result unlocked (ACH-07); the card shows when the game is closed. */
  onUnlocked?: (achievements: UnlockedAchievement[]) => void;
}): MinigameBackend {
  const { base, csrfToken, onUnlocked } = options;
  return {
    async init(): Promise<ZappalooSession> {
      return read(await apiRequest("GET", `${base}/session`), minigameSessionSchema);
    },
    async start(request): Promise<ZappalooAttempt> {
      const result = await apiRequest("POST", `${base}/attempts`, {
        body: {
          ...(request.variant === undefined ? {} : { variant: request.variant }),
          resume: request.resume,
        },
        csrfToken,
      });
      return read(result, minigameAttemptSchema);
    },
    async finish(request): Promise<ZappalooFinishResult> {
      const { attemptId, ...answer }: { attemptId: string } & ZappalooResult = request;
      const result = await apiRequest(
        "POST",
        `${base}/attempts/${encodeURIComponent(attemptId)}/result`,
        { body: answer, csrfToken },
      );
      const { unlocked, best, newBest, completed } = read(result, minigameFinishResponseSchema);
      if (unlocked.length > 0) onUnlocked?.(unlocked);
      return { best, newBest, completed };
    },
    async saveProgress(data): Promise<{ saved: boolean }> {
      const result = await apiRequest("PUT", `${base}/progress`, { body: { data }, csrfToken });
      return read(result, minigameProgressSavedSchema);
    },
    async getLeaderboard(request): Promise<ZappalooLeaderboard | null> {
      const query = new URLSearchParams();
      if (request.variant !== undefined) query.set("variant", request.variant);
      if (request.limit !== undefined) query.set("limit", String(request.limit));
      const search = query.toString() === "" ? "" : `?${query.toString()}`;
      const result = await apiRequest("GET", `${base}/leaderboard${search}`);
      return read(result, minigameLeaderboardResponseSchema).leaderboard;
    },
  };
}
