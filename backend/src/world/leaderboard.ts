// The leaderboard of the game world (sw-architecture.md 4.6, GAME-61): a guest's score is the number of quests they
// completed (QST-02, QST-07) and of collectible sets they found completely (MAP-25), one point each; the moment the
// score was reached is the latest of those completions (a quest's completion time, a set's last find). Ranked by score,
// of equal scores the earlier moment. Guests with no point are not listed. The answer names no quest and no set and
// carries no total, so that it reveals nothing that is still to be found (decision 10, epic 7.3).
import { and, eq, isNotNull } from "drizzle-orm";
import type { MinigameLeaderboard, WorldLeaderboard } from "@zappaloo/shared";
import { questProgress, quests, users, worldCollectibleFinds } from "../database/schema.ts";
import type { Database } from "../database/database.ts";
import type { EventService } from "../event/service.ts";
import type { WorldService } from "./service.ts";

/** The entries of the page, as the top of a minigame's leaderboard (4.6). */
const TOP = 10;

interface Scored {
  userId: number;
  name: string;
  score: number;
  /** The moment the score was reached. */
  at: number;
}

export class WorldLeaderboardService {
  readonly #database: Database;
  readonly #event: EventService;
  readonly #world: WorldService;

  constructor(database: Database, event: EventService, world: WorldService) {
    this.#database = database;
    this.#event = event;
    this.#world = world;
  }

  /** The leaderboard and the guest's own place; `available` is false while the world has no quest and no set. */
  leaderboard(userId: number): WorldLeaderboard {
    const { db } = this.#database;
    const eventId = this.#event.eventId;
    const maps = this.#world.activeObjects();
    // The items of each set in the active world; a find of an item that is gone does not count (MAP-26).
    const items = new Map<string, Set<string>>();
    for (const map of maps ?? []) {
      for (const item of map.collectibles) {
        const set = items.get(item.set) ?? new Set<string>();
        set.add(`${map.id}/${item.name}`);
        items.set(item.set, set);
      }
    }
    const setOf = new Map<string, string>();
    for (const [set, keys] of items) for (const key of keys) setOf.set(key, set);

    const questCount =
      maps === undefined
        ? 0
        : db.select().from(quests).where(eq(quests.eventId, eventId)).all().length;
    const available = maps !== undefined && (questCount > 0 || items.size > 0);
    const empty: MinigameLeaderboard = { entries: [], me: null };
    if (!available) return { available, leaderboard: empty };

    const names = new Map<number, string>();
    const score = new Map<number, { points: number; at: number }>();
    const add = (id: number, at: number) => {
      const current = score.get(id) ?? { points: 0, at: 0 };
      score.set(id, { points: current.points + 1, at: Math.max(current.at, at) });
    };

    // Quests that still exist and are completed (the join drops a deleted quest).
    for (const row of db
      .select({
        userId: questProgress.userId,
        completedAt: questProgress.completedAt,
        name: users.displayName,
      })
      .from(questProgress)
      .innerJoin(
        quests,
        and(eq(quests.eventId, questProgress.eventId), eq(quests.id, questProgress.questId)),
      )
      .innerJoin(users, eq(users.id, questProgress.userId))
      .where(and(eq(questProgress.eventId, eventId), isNotNull(questProgress.completedAt)))
      .all()) {
      names.set(row.userId, row.name);
      add(row.userId, row.completedAt?.getTime() ?? 0);
    }

    // Sets found completely: every item of the set in the active world.
    const found = new Map<number, Map<string, Map<string, number>>>();
    for (const row of db
      .select({
        userId: worldCollectibleFinds.userId,
        mapId: worldCollectibleFinds.mapId,
        objectName: worldCollectibleFinds.objectName,
        foundAt: worldCollectibleFinds.foundAt,
        name: users.displayName,
      })
      .from(worldCollectibleFinds)
      .innerJoin(users, eq(users.id, worldCollectibleFinds.userId))
      .where(eq(worldCollectibleFinds.eventId, eventId))
      .all()) {
      const key = `${row.mapId}/${row.objectName}`;
      const set = setOf.get(key);
      if (set === undefined) continue;
      names.set(row.userId, row.name);
      const ofGuest = found.get(row.userId) ?? new Map<string, Map<string, number>>();
      const ofSet = ofGuest.get(set) ?? new Map<string, number>();
      ofSet.set(key, row.foundAt.getTime());
      ofGuest.set(set, ofSet);
      found.set(row.userId, ofGuest);
    }
    for (const [guest, sets] of found) {
      for (const [set, finds] of sets) {
        if (finds.size === (items.get(set)?.size ?? -1)) add(guest, Math.max(...finds.values()));
      }
    }

    const ranking: Scored[] = [...score]
      .map(([id, { points, at }]) => ({ userId: id, name: names.get(id) ?? "", score: points, at }))
      .sort((a, b) => b.score - a.score || a.at - b.at || a.userId - b.userId);
    const own = ranking.findIndex((entry) => entry.userId === userId);
    const mine = ranking[own];
    return {
      available,
      leaderboard: {
        entries: ranking.slice(0, TOP).map((entry, index) => ({
          rank: index + 1,
          name: entry.name,
          score: entry.score,
          me: entry.userId === userId,
        })),
        me: mine === undefined ? null : { rank: own + 1, score: mine.score },
      },
    };
  }
}
