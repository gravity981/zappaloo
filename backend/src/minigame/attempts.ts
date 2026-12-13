// The attempts at the minigames and their results (sw-architecture.md 4.4, MG-03, MG-05 – MG-08): the server issues
// the attempt, measures its duration and accepts one result for an open attempt, after the checks of
// `shared/src/minigame-sdk/rules.ts`, which the game preview's mock host applies too. A guest has at most one open
// attempt per game and variant. Saved progress (4.5, MG-23) is one value per guest and game. The leaderboards (4.6,
// MG-09, MG-10) are computed from the attempts when they are read; the admin can reset one person's results (MG-26).
import { randomUUID } from "node:crypto";
import { and, eq, isNotNull } from "drizzle-orm";
import {
  MINIGAME_LIMITS,
  checkResult,
  checkVariant,
  jsonBytes,
  variantIds,
} from "@zappaloo/shared";
import type {
  MinigameLeaderboard,
  MinigameManifest,
  MinigameRankingGame,
  MinigameStats,
  UnlockedAchievement,
  User,
  ZappalooAttempt,
  ZappalooFinishResult,
  ZappalooResult,
  ZappalooSession,
  ZappalooVariantStats,
} from "@zappaloo/shared";
import type { Database } from "../database/database.ts";
import { minigameAttempts, minigameProgress, users } from "../database/schema.ts";
import type { Actor, EventService } from "../event/service.ts";
import { unlockMinigameAchievements } from "./achievements.ts";
import { MinigameNotFound } from "./service.ts";
import type { ImportedMinigame } from "./service.ts";

/** What the server refuses with, by the code the SDK knows (4.3): the platform's frontend hands it on unchanged. */
export class MinigameApiError extends Error {
  readonly code: "invalid" | "implausible" | "locked" | "unavailable" | "not_started";

  constructor(code: MinigameApiError["code"], message: string) {
    super(message);
    this.name = "MinigameApiError";
    this.code = code;
  }
}

type AttemptRow = typeof minigameAttempts.$inferSelect;

/** Where the attempts get the games they belong to; the service of the imported games. */
export interface MinigameGames {
  get(id: string): ImportedMinigame | undefined;
}

/** The best score of finished attempts by the game's ranking (a lower one is better for `ascending`). */
function bestOf(rows: readonly AttemptRow[], manifest: MinigameManifest): number | null {
  const scores = rows.flatMap((row) =>
    row.state === "finished" && row.score !== null ? [row.score] : [],
  );
  if (scores.length === 0) return null;
  return manifest.scoring.ranking === "ascending" ? Math.min(...scores) : Math.max(...scores);
}

/** The SDK's default number of entries of a leaderboard, and the page's (4.6). */
export const LEADERBOARD_DEFAULT = 10;

/** A member's best result in a variant: the score and when it was reached. */
export interface RankedEntry {
  userId: number;
  name: string;
  score: number;
  /** The time of the result that reached the best (the earlier of equal ones), for the tie (MG-09). */
  at: number;
}

/**
 * The ranking of a variant (4.6, MG-09): each member's best score by the game's ranking, of equal scores the earlier
 * result; then the members by their best, of equal bests the earlier result.
 */
export function rankingOf(
  results: readonly { userId: number; name: string; score: number; at: number }[],
  ascending: boolean,
): RankedEntry[] {
  const better = (a: number, b: number) => (ascending ? a < b : a > b);
  const best = new Map<number, RankedEntry>();
  for (const result of results) {
    const current = best.get(result.userId);
    if (
      current === undefined ||
      better(result.score, current.score) ||
      (result.score === current.score && result.at < current.at)
    ) {
      best.set(result.userId, { ...result });
    }
  }
  return [...best.values()].sort(
    (a, b) =>
      (ascending ? a.score - b.score : b.score - a.score) || a.at - b.at || a.userId - b.userId,
  );
}

/** The top entries of a ranking and the player's own rank and best; `userId` null marks nobody (the test play). */
export function leaderboardOf(
  ranking: readonly RankedEntry[],
  userId: number | null,
  limit: number,
): MinigameLeaderboard {
  const own = userId === null ? -1 : ranking.findIndex((entry) => entry.userId === userId);
  const mine = ranking[own];
  return {
    entries: ranking.slice(0, limit).map((entry, index) => ({
      rank: index + 1,
      name: entry.name,
      score: entry.score,
      me: entry.userId === userId,
    })),
    me: mine === undefined ? null : { rank: own + 1, score: mine.score },
  };
}

/** The progress a game sends, checked as the host checks it: JSON of at most 64 KB (4.5, MG-23). */
function progressJson(data: unknown): string {
  const bytes = jsonBytes(data);
  if (bytes === null || bytes > MINIGAME_LIMITS.progressBytes) {
    throw new MinigameApiError(
      "invalid",
      `the progress is not JSON or is larger than ${String(MINIGAME_LIMITS.progressBytes)} bytes`,
    );
  }
  // `undefined` has no JSON form: it is saved as null.
  return JSON.stringify(data ?? null);
}

const isBetter = (manifest: MinigameManifest, score: number, best: number | null): boolean =>
  best === null || (manifest.scoring.ranking === "ascending" ? score < best : score > best);

export class MinigameAttempts {
  readonly #database: Database;
  readonly #event: EventService;
  readonly #games: MinigameGames;
  readonly #now: () => Date;
  /** The admin's test attempts (MG-22): kept in memory for the checks, never in the database, and few. */
  readonly #testAttempts = new Map<
    string,
    {
      userId: number;
      gameId: string;
      variant: string;
      startedAt: number;
      /** The result and its answer once finished: a repeat is answered again. */
      finished?: { result: ZappalooResult; answer: ZappalooFinishResult };
    }
  >();

  constructor(
    database: Database,
    event: EventService,
    games: MinigameGames,
    now: () => Date = () => new Date(),
  ) {
    this.#database = database;
    this.#event = event;
    this.#games = games;
    this.#now = now;
  }

  /** The active game, or the refusal: a removed or switched-off game cannot be played (MG-21, ACS-07). */
  #playable(id: string): ImportedMinigame {
    const game = this.#games.get(id);
    if (game?.active !== true) {
      throw new MinigameApiError("unavailable", `the minigame ${id} is not available`);
    }
    return game;
  }

  #rowsOf(userId: number, minigameId: string): AttemptRow[] {
    return this.#database.db
      .select()
      .from(minigameAttempts)
      .where(
        and(
          eq(minigameAttempts.eventId, this.#event.eventId),
          eq(minigameAttempts.minigameId, minigameId),
          eq(minigameAttempts.userId, userId),
        ),
      )
      .all();
  }

  /** Whether the guest has completed a variant: a finished attempt with `completed`. */
  static #completedIn(rows: readonly AttemptRow[], variant: string): boolean {
    return rows.some((row) => row.variant === variant && row.state === "finished" && row.completed);
  }

  /** Whether every variant a variant `requires` is completed (4.1, "Variants"). */
  static #unlocked(
    manifest: MinigameManifest,
    rows: readonly AttemptRow[],
    variant: string,
  ): boolean {
    const requires = manifest.variants?.find((entry) => entry.id === variant)?.requires ?? [];
    return requires.every((id) => MinigameAttempts.#completedIn(rows, id));
  }

  /** What the game gets at `init` (MG-02): the guest's name and statistics, nothing else. */
  session(user: Pick<User, "id" | "displayName">, gameId: string): ZappalooSession {
    const game = this.#playable(gameId);
    const { manifest } = game;
    const rows = this.#rowsOf(user.id, gameId);
    const stats: ZappalooVariantStats[] = variantIds(manifest).map((variant) => {
      const own = rows.filter((row) => row.variant === variant);
      return {
        variant,
        unlocked: MinigameAttempts.#unlocked(manifest, rows, variant),
        openAttempt: own.some((row) => row.state === "open"),
        attempts: own.length,
        best: bestOf(own, manifest),
        completed: MinigameAttempts.#completedIn(rows, variant),
      };
    });
    return {
      sdkVersion: 1,
      mode: "play",
      player: { name: user.displayName },
      game: { id: manifest.id, version: manifest.version },
      stats,
      progress: this.#progressOf(user.id, gameId),
      // A game without a ranking has no leaderboard (4.3).
      capabilities: { progress: true, leaderboard: manifest.scoring.ranking !== "none" },
    };
  }

  /** The guest's saved progress of a game with the version that saved it, or null (4.5). */
  #progressOf(userId: number, minigameId: string): ZappalooSession["progress"] {
    const row = this.#database.db
      .select()
      .from(minigameProgress)
      .where(
        and(
          eq(minigameProgress.eventId, this.#event.eventId),
          eq(minigameProgress.userId, userId),
          eq(minigameProgress.minigameId, minigameId),
        ),
      )
      .get();
    return row === undefined
      ? null
      : { data: JSON.parse(row.data) as unknown, savedByVersion: row.version };
  }

  /**
   * Replaces the guest's progress of an active game (4.5, MG-23), with the version of the game that saves it. A value
   * that is not JSON or is larger than 64 KB is refused as `invalid`.
   */
  saveProgress(user: Pick<User, "id">, gameId: string, data: unknown): { saved: boolean } {
    const { manifest } = this.#playable(gameId);
    const values = { data: progressJson(data), version: manifest.version, savedAt: this.#now() };
    this.#database.db
      .insert(minigameProgress)
      .values({ eventId: this.#event.eventId, userId: user.id, minigameId: gameId, ...values })
      .onConflictDoUpdate({
        target: [minigameProgress.eventId, minigameProgress.userId, minigameProgress.minigameId],
        set: values,
      })
      .run();
    return { saved: true };
  }

  /**
   * Starts an attempt (MG-06): without `resume` an open one of the variant is closed as abandoned, with it the open one
   * is continued. A locked variant is refused.
   */
  start(
    user: Pick<User, "id">,
    gameId: string,
    request: { variant?: string | undefined; resume: boolean },
  ): ZappalooAttempt {
    const game = this.#playable(gameId);
    const { manifest } = game;
    const failure = checkVariant(manifest, request.variant);
    if (failure !== null) throw new MinigameApiError("invalid", failure.message);
    const variant = request.variant ?? "";
    return this.#database.db.transaction((tx) => {
      const rows = tx
        .select()
        .from(minigameAttempts)
        .where(
          and(
            eq(minigameAttempts.eventId, this.#event.eventId),
            eq(minigameAttempts.minigameId, gameId),
            eq(minigameAttempts.userId, user.id),
          ),
        )
        .all();
      if (!MinigameAttempts.#unlocked(manifest, rows, variant)) {
        throw new MinigameApiError("locked", `the variant ${variant} is locked`);
      }
      const open = rows.filter((row) => row.variant === variant && row.state === "open");
      const [first] = open;
      if (request.resume && first !== undefined) return { attemptId: first.id, resumed: true };
      for (const row of open) {
        tx.update(minigameAttempts)
          .set({ state: "abandoned" })
          .where(eq(minigameAttempts.id, row.id))
          .run();
      }
      const id = randomUUID();
      tx.insert(minigameAttempts)
        .values({
          id,
          eventId: this.#event.eventId,
          userId: user.id,
          minigameId: gameId,
          variant,
          version: manifest.version,
          startedAt: this.#now(),
          state: "open",
        })
        .run();
      return { attemptId: id, resumed: false };
    });
  }

  /**
   * Accepts the result of an open attempt, once (MG-07, MG-08), and stores the achievements a completion unlocks in the
   * same transaction (ACH-07); they are answered beside the SDK's answer, for the card when the game closes: the checks of the manifest and the bounds of its
   * variant, the duration from the server's own clock. A result outside the plausible bounds closes the attempt without
   * a result; an invalid one leaves it open. The same result sent again for a finished attempt is answered again.
   */
  finish(
    user: Pick<User, "id">,
    gameId: string,
    attemptId: string,
    result: ZappalooResult,
  ): ZappalooFinishResult & { unlocked: UnlockedAchievement[] } {
    const game = this.#playable(gameId);
    const { manifest } = game;
    const outcome = this.#database.db.transaction(
      (
        tx,
      ):
        | (ZappalooFinishResult & { unlocked: UnlockedAchievement[] })
        | { refused: string; code: "implausible" | "unavailable" } => {
        const attempt = tx
          .select()
          .from(minigameAttempts)
          .where(
            and(
              eq(minigameAttempts.id, attemptId),
              eq(minigameAttempts.eventId, this.#event.eventId),
              eq(minigameAttempts.minigameId, gameId),
              eq(minigameAttempts.userId, user.id),
            ),
          )
          .get();
        if (attempt === undefined || attempt.state === "abandoned") {
          throw new MinigameApiError("not_started", "that attempt is not open");
        }
        const rows = tx
          .select()
          .from(minigameAttempts)
          .where(
            and(
              eq(minigameAttempts.eventId, this.#event.eventId),
              eq(minigameAttempts.minigameId, gameId),
              eq(minigameAttempts.userId, user.id),
              eq(minigameAttempts.variant, attempt.variant),
            ),
          )
          .all();
        if (attempt.state === "finished") {
          // `finish` is idempotent per attempt: the game may send the same result again after a lost answer.
          const same =
            attempt.score === (result.score ?? null) && attempt.completed === result.completed;
          if (!same) throw new MinigameApiError("not_started", "that attempt is already finished");
          return {
            best: bestOf(rows, manifest),
            newBest: attempt.newBest,
            completed: MinigameAttempts.#completedIn(rows, attempt.variant),
            // Its achievements were answered the first time.
            unlocked: [],
          };
        }
        if (!variantIds(manifest).includes(attempt.variant)) {
          // A new version dropped the variant: the attempt can never be finished, so it is closed (4.4).
          tx.update(minigameAttempts)
            .set({ state: "abandoned" })
            .where(eq(minigameAttempts.id, attempt.id))
            .run();
          return {
            refused: `the variant ${attempt.variant} no longer exists`,
            code: "unavailable",
          };
        }
        const now = this.#now();
        const failure = checkResult(
          manifest,
          attempt.variant,
          result,
          now.getTime() - attempt.startedAt.getTime(),
        );
        if (failure?.code === "implausible") {
          tx.update(minigameAttempts)
            .set({ state: "abandoned" })
            .where(eq(minigameAttempts.id, attempt.id))
            .run();
          // Closing the attempt must be committed, so the refusal is thrown after the transaction.
          return { refused: failure.message, code: "implausible" };
        }
        if (failure !== null) throw new MinigameApiError(failure.code, failure.message);
        const before = bestOf(rows, manifest);
        const newBest = result.score !== undefined && isBetter(manifest, result.score, before);
        tx.update(minigameAttempts)
          .set({
            state: "finished",
            score: result.score ?? null,
            durationMs: now.getTime() - attempt.startedAt.getTime(),
            completed: result.completed,
            newBest,
            resultData: result.data === undefined ? null : JSON.stringify(result.data),
            finishedAt: now,
          })
          .where(eq(minigameAttempts.id, attempt.id))
          .run();
        return {
          best: newBest && result.score !== undefined ? result.score : before,
          newBest,
          completed: result.completed || MinigameAttempts.#completedIn(rows, attempt.variant),
          unlocked: result.completed
            ? unlockMinigameAchievements(tx, {
                eventId: this.#event.eventId,
                userId: user.id,
                games: this.#games,
                only: gameId,
              })
            : [],
        };
      },
    );
    if ("refused" in outcome) throw new MinigameApiError(outcome.code, outcome.refused);
    return outcome;
  }

  /** An imported game, active or not: the admin can test any of them (MG-22). */
  #imported(id: string): ImportedMinigame {
    const game = this.#games.get(id);
    if (game === undefined)
      throw new MinigameApiError("unavailable", `the minigame ${id} is not imported`);
    return game;
  }

  /**
   * What the game gets at `init` in the admin's test play (MG-22, mode `test`): no statistics of earlier plays and no
   * saved progress, every variant open, nothing stored. The answers are made up from the calls, with the same checks as in play.
   */
  testSession(user: Pick<User, "displayName">, gameId: string): ZappalooSession {
    const { manifest } = this.#imported(gameId);
    return {
      sdkVersion: 1,
      mode: "test",
      player: { name: user.displayName },
      game: { id: manifest.id, version: manifest.version },
      stats: variantIds(manifest).map((variant) => ({
        variant,
        unlocked: true,
        openAttempt: false,
        attempts: 0,
        best: null,
        completed: false,
      })),
      // The game takes the same path as in play, but a test keeps nothing: there is never progress to resume (MG-22).
      progress: null,
      capabilities: { progress: true, leaderboard: manifest.scoring.ranking !== "none" },
    };
  }

  /** The test play's `saveProgress` (MG-22): checked as in play and answered as saved, but not stored. */
  testSaveProgress(gameId: string, data: unknown): { saved: boolean } {
    this.#imported(gameId);
    progressJson(data);
    return { saved: true };
  }

  testStart(
    user: Pick<User, "id">,
    gameId: string,
    request: { variant?: string | undefined },
  ): ZappalooAttempt {
    const { manifest } = this.#imported(gameId);
    const failure = checkVariant(manifest, request.variant);
    if (failure !== null) throw new MinigameApiError("invalid", failure.message);
    const attemptId = `test-${randomUUID()}`;
    this.#testAttempts.set(attemptId, {
      userId: user.id,
      gameId,
      variant: request.variant ?? "",
      startedAt: this.#now().getTime(),
    });
    // A test never fills the memory: the oldest attempts go.
    for (const key of this.#testAttempts.keys()) {
      if (this.#testAttempts.size <= 100) break;
      this.#testAttempts.delete(key);
    }
    return { attemptId, resumed: false };
  }

  testFinish(
    user: Pick<User, "id">,
    gameId: string,
    attemptId: string,
    result: ZappalooResult,
  ): ZappalooFinishResult & { unlocked: UnlockedAchievement[] } {
    const { manifest } = this.#imported(gameId);
    const attempt = this.#testAttempts.get(attemptId);
    if (attempt?.userId !== user.id || attempt.gameId !== gameId) {
      throw new MinigameApiError("not_started", "that attempt is not open");
    }
    if (attempt.finished !== undefined) {
      // Idempotent as in play: the same result after a lost answer is answered again.
      const { result: before, answer } = attempt.finished;
      if (before.score === result.score && before.completed === result.completed) {
        return { ...answer, unlocked: [] };
      }
      throw new MinigameApiError("not_started", "that attempt is already finished");
    }
    const failure = checkResult(
      manifest,
      attempt.variant,
      result,
      this.#now().getTime() - attempt.startedAt,
    );
    if (failure !== null) {
      // As in play, a result outside the plausible bounds ends the attempt; an invalid one leaves it open.
      if (failure.code === "implausible") this.#testAttempts.delete(attemptId);
      throw new MinigameApiError(failure.code, failure.message);
    }
    const answer = {
      best: result.score ?? null,
      newBest: result.score !== undefined,
      completed: result.completed,
    };
    attempt.finished = { result, answer };
    // A test stores nothing and unlocks nothing (MG-22).
    return { ...answer, unlocked: [] };
  }

  /** The ranking of a variant: the finished attempts with a score, with the names of their members (4.6). */
  #ranking(manifest: MinigameManifest, variant: string): RankedEntry[] {
    const results = this.#database.db
      .select({
        userId: minigameAttempts.userId,
        name: users.displayName,
        score: minigameAttempts.score,
        finishedAt: minigameAttempts.finishedAt,
      })
      .from(minigameAttempts)
      .innerJoin(users, eq(users.id, minigameAttempts.userId))
      .where(
        and(
          eq(minigameAttempts.eventId, this.#event.eventId),
          eq(minigameAttempts.minigameId, manifest.id),
          eq(minigameAttempts.variant, variant),
          eq(minigameAttempts.state, "finished"),
          isNotNull(minigameAttempts.score),
        ),
      )
      .all();
    return rankingOf(
      results.flatMap(({ userId, name, score, finishedAt }) =>
        score === null ? [] : [{ userId, name, score, at: finishedAt?.getTime() ?? 0 }],
      ),
      manifest.scoring.ranking === "ascending",
    );
  }

  /** A leaderboard as the SDK answers it: null without a ranking, `invalid` for a variant the game does not have. */
  #leaderboard(
    manifest: MinigameManifest,
    userId: number | null,
    request: { variant?: string | undefined; limit?: number | undefined },
  ): MinigameLeaderboard | null {
    const failure = checkVariant(manifest, request.variant);
    if (failure !== null) throw new MinigameApiError("invalid", failure.message);
    if (manifest.scoring.ranking === "none") return null;
    return leaderboardOf(
      this.#ranking(manifest, request.variant ?? ""),
      userId,
      request.limit ?? LEADERBOARD_DEFAULT,
    );
  }

  /** `getLeaderboard` of a guest (MG-10): the top entries of a variant and the guest's own rank and best. */
  leaderboard(
    user: Pick<User, "id">,
    gameId: string,
    request: { variant?: string | undefined; limit?: number | undefined },
  ): MinigameLeaderboard | null {
    return this.#leaderboard(this.#playable(gameId).manifest, user.id, request);
  }

  /** `getLeaderboard` in the admin's test play (MG-22): the event's real leaderboard, read only, nobody marked. */
  testLeaderboard(
    gameId: string,
    request: { variant?: string | undefined; limit?: number | undefined },
  ): MinigameLeaderboard | null {
    return this.#leaderboard(this.#imported(gameId).manifest, null, request);
  }

  /**
   * A game on the page "Minispiele" (4.6, MG-09, WEB-05): per variant the guest's own statistics, the
   * unlock, the members who completed it and the top 10 with the guest's own row.
   */
  ranking(
    user: Pick<User, "id">,
    gameId: string,
  ): Pick<MinigameRankingGame, "scoring" | "variantLabel" | "variants"> {
    const { manifest } = this.#playable(gameId);
    const own = this.#rowsOf(user.id, gameId);
    const completed = this.#database.db
      .selectDistinct({ userId: minigameAttempts.userId, variant: minigameAttempts.variant })
      .from(minigameAttempts)
      .where(
        and(
          eq(minigameAttempts.eventId, this.#event.eventId),
          eq(minigameAttempts.minigameId, gameId),
          eq(minigameAttempts.state, "finished"),
          eq(minigameAttempts.completed, true),
        ),
      )
      .all();
    return {
      scoring: manifest.scoring,
      variantLabel: manifest.variantLabel ?? null,
      variants: variantIds(manifest).map((variant) => {
        const declared = manifest.variants?.find((entry) => entry.id === variant);
        const mine = own.filter((row) => row.variant === variant);
        return {
          id: variant,
          name: declared?.name ?? "",
          requires: declared?.requires ?? [],
          unlocked: MinigameAttempts.#unlocked(manifest, own, variant),
          attempts: mine.length,
          best: bestOf(mine, manifest),
          completed: MinigameAttempts.#completedIn(own, variant),
          completions: completed.filter((row) => row.variant === variant).length,
          leaderboard:
            manifest.scoring.ranking === "none"
              ? null
              : leaderboardOf(this.#ranking(manifest, variant), user.id, LEADERBOARD_DEFAULT),
        };
      }),
    };
  }

  /** The people with attempts or saved progress in a game, by name: whom the admin can reset (MG-26). */
  #people(gameId: string): { id: number; name: string; username: string | null }[] {
    const scope = (table: typeof minigameAttempts | typeof minigameProgress) =>
      and(eq(table.eventId, this.#event.eventId), eq(table.minigameId, gameId));
    const played = this.#database.db
      .selectDistinct({ id: users.id, name: users.displayName, username: users.username })
      .from(minigameAttempts)
      .innerJoin(users, eq(users.id, minigameAttempts.userId))
      .where(scope(minigameAttempts))
      .all();
    const saved = this.#database.db
      .selectDistinct({ id: users.id, name: users.displayName, username: users.username })
      .from(minigameProgress)
      .innerJoin(users, eq(users.id, minigameProgress.userId))
      .where(scope(minigameProgress))
      .all();
    const people = new Map([...played, ...saved].map((person) => [person.id, person]));
    return [...people.values()].sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
  }

  /**
   * Resets one person's results in a game (4.7, MG-26): their attempts (results, completions, open attempts) and
   * their saved progress of it are deleted, so they leave its leaderboards. Achievements stay. Audited when anything
   * was deleted. Throws `MinigameNotFound` for a game that is not imported.
   */
  reset(gameId: string, userId: number, actor: Actor): void {
    const game = this.#games.get(gameId);
    if (game === undefined) throw new MinigameNotFound(gameId);
    this.#database.db.transaction((tx) => {
      const attempts = tx
        .delete(minigameAttempts)
        .where(
          and(
            eq(minigameAttempts.eventId, this.#event.eventId),
            eq(minigameAttempts.minigameId, gameId),
            eq(minigameAttempts.userId, userId),
          ),
        )
        .run();
      const progress = tx
        .delete(minigameProgress)
        .where(
          and(
            eq(minigameProgress.eventId, this.#event.eventId),
            eq(minigameProgress.minigameId, gameId),
            eq(minigameProgress.userId, userId),
          ),
        )
        .run();
      if (attempts.changes + progress.changes === 0) return;
      // The name stays in the entry, like the other minigame entries, so "Zuletzt" names a removed game too. The
      // person is `personId`, not `userId`: "Zuletzt" names the game, not the person (sw-architecture.md 4.7).
      this.#event.audit(
        actor,
        "minigame.reset",
        { minigameId: gameId, name: game.manifest.name, personId: userId },
        tx,
      );
    });
  }

  /** The statistics of a game for the admin's list (MG-17): guests who played, attempts, completions per variant. */
  stats(manifest: MinigameManifest): MinigameStats {
    const rows = this.#database.db
      .select()
      .from(minigameAttempts)
      .where(
        and(
          eq(minigameAttempts.eventId, this.#event.eventId),
          eq(minigameAttempts.minigameId, manifest.id),
        ),
      )
      .all();
    return {
      players: new Set(rows.map((row) => row.userId)).size,
      attempts: rows.length,
      completions: variantIds(manifest).map((variant) => ({
        variant,
        guests: new Set(
          rows
            .filter((row) => row.variant === variant && row.state === "finished" && row.completed)
            .map((row) => row.userId),
        ).size,
      })),
      people: this.#people(manifest.id),
    };
  }
}
