// The leaderboard of the game world (sw-architecture.md 4.6, GAME-61): a guest's score is the number of quests they
// completed (QST-02, QST-07) and of collectible sets they found completely (MAP-25, not those left out of the discoveries,
// MAP-42), one point each; the moment the
// score was reached is the latest of those completions (a quest's completion time, a set's last find). Ranked by score,
// of equal scores the earlier moment, like a minigame's leaderboard (the same ranking, `rankingOf`). Guests with no
// point are not listed. The answer names no quest and no set and carries no total, so that it reveals nothing that is
// still to be found (decision 10, epic 7.3).
import { and, eq, isNotNull } from "drizzle-orm";
import type { MinigameLeaderboard, WorldLeaderboard } from "@zappaloo/shared";
import {
  questProgress,
  questStages,
  quests,
  users,
  worldCollectibleFinds,
} from "../database/schema.ts";
import type { Database } from "../database/database.ts";
import type { EventService } from "../event/service.ts";
import { LEADERBOARD_DEFAULT, leaderboardOf, rankingOf } from "../minigame/attempts.ts";
import type { WorldService } from "./service.ts";

export class WorldLeaderboardService {
  readonly #database: Database;
  readonly #event: EventService;
  readonly #world: WorldService;

  constructor(database: Database, event: EventService, world: WorldService) {
    this.#database = database;
    this.#event = event;
    this.#world = world;
  }

  /**
   * The leaderboard and the guest's own place; `available` is false while the world has no quest with a stage and no
   * set with an item (a draft quest is nothing to discover).
   */
  leaderboard(userId: number): WorldLeaderboard {
    const { db } = this.#database;
    const eventId = this.#event.eventId;
    const maps = this.#world.activeObjects();
    // The items of each set in the active world; a find of an item that is gone does not count (MAP-26).
    // A set the admin left out of the discoveries does not count (MAP-42, GAME-61).
    const left = new Set(
      this.#world
        .collectibleSets()
        .filter((set) => !set.shown)
        .map((set) => set.id),
    );
    const items = new Map<string, Set<string>>();
    for (const map of maps ?? []) {
      for (const item of map.collectibles) {
        if (left.has(item.set)) continue;
        const set = items.get(item.set) ?? new Set<string>();
        set.add(`${map.id}/${item.name}`);
        items.set(item.set, set);
      }
    }
    const setOf = new Map<string, string>();
    for (const [set, keys] of items) for (const key of keys) setOf.set(key, set);

    // The quests with at least one stage; a draft is not counted and its stored completion does not score.
    const withStages = new Set(
      maps === undefined
        ? []
        : db
            .selectDistinct({ id: questStages.questId })
            .from(questStages)
            .innerJoin(
              quests,
              and(eq(quests.eventId, questStages.eventId), eq(quests.id, questStages.questId)),
            )
            .where(eq(questStages.eventId, eventId))
            .all()
            .map((row) => row.id),
    );
    const available = maps !== undefined && (withStages.size > 0 || items.size > 0);
    const empty: MinigameLeaderboard = { entries: [], me: null };
    if (!available) return { available, leaderboard: empty };

    const names = new Map<number, string>();
    const score = new Map<number, { points: number; at: number }>();
    const add = (id: number, at: number) => {
      const current = score.get(id) ?? { points: 0, at: 0 };
      score.set(id, { points: current.points + 1, at: Math.max(current.at, at) });
    };

    // Quests that still exist, have a stage and are completed (the join drops a deleted quest).
    for (const row of db
      .select({
        userId: questProgress.userId,
        questId: questProgress.questId,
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
      if (!withStages.has(row.questId)) continue;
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

    // One result per guest: higher scores first, of equal scores the earlier moment, then the account id (MG-09).
    const ranking = rankingOf(
      [...score].map(([id, { points, at }]) => ({
        userId: id,
        name: names.get(id) ?? "",
        score: points,
        at,
      })),
      false,
    );
    return { available, leaderboard: leaderboardOf(ranking, userId, LEADERBOARD_DEFAULT) };
  }
}
