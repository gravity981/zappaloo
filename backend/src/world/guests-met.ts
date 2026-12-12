// The guests a player has met (sw-architecture.md 3.9, ACH-08, ACH-09; story 7.2h): a guest counts when the player
// opens their guest dialogue, once per guest; the server takes only a guest who is a figure for this player at that
// moment, and not the player's own accompanying person. An achievement "Gäste kennengelernt" unlocks when the count
// reaches its number, with the time the guest of that number was met; guests met before the achievement was made count
// (the guest's list of achievements unlocks them, as for minigames, ACH-07). The admin resets one person's guests.
import { and, asc, count, eq, inArray } from "drizzle-orm";
import { parseGuestsTarget } from "@zappaloo/shared";
import type { GuestMetResponse, GuestsMetPerson, UnlockedAchievement } from "@zappaloo/shared";
import type { Database } from "../database/database.ts";
import {
  achievementUnlocks,
  achievements,
  companions,
  memberships,
  users,
  worldGuestsMet,
} from "../database/schema.ts";
import type { Actor, EventService } from "../event/service.ts";
import { AchievementError } from "./achievement-service.ts";
import type { AvatarService, AvatarUser } from "./avatar.ts";

type Tx = Parameters<Parameters<Database["db"]["transaction"]>[0]>[0];
type Reader = Pick<Database["db"], "select">;

/** A guest the server does not count: no figure for this player now, or the player's own accompanying person. */
export class GuestNotMet extends Error {
  readonly code = "guest_not_found";
}

/** The address of an achievement's picture, as the profile and the card use it (story 6.4d.1). */
const pictureOf = (row: { id: string; hasIcon: boolean; updatedAt: Date }): string | null =>
  row.hasIcon
    ? `/api/achievements/${encodeURIComponent(row.id)}/icon?v=${String(row.updatedAt.getTime())}`
    : null;

/**
 * Stores the unlocks of the achievements "Gäste kennengelernt" that the user's guests met fulfil and that are not
 * stored yet, and answers them. The time of an unlock is the time the guest of its number was met.
 */
export function unlockGuestAchievements(
  tx: Tx,
  options: { eventId: string; userId: number },
): UnlockedAchievement[] {
  const { eventId, userId } = options;
  const linked = (tx as Reader)
    .select({
      id: achievements.id,
      title: achievements.title,
      target: achievements.triggerTarget,
      icon: achievements.iconMime,
      updatedAt: achievements.updatedAt,
    })
    .from(achievements)
    .where(and(eq(achievements.eventId, eventId), eq(achievements.triggerKind, "guests")))
    .all()
    .flatMap((row) => {
      const number = row.target === null ? undefined : parseGuestsTarget(row.target);
      return number === undefined ? [] : [{ ...row, number }];
    });
  if (linked.length === 0) return [];
  const stored = new Set(
    tx
      .select({ id: achievementUnlocks.achievementId })
      .from(achievementUnlocks)
      .where(and(eq(achievementUnlocks.eventId, eventId), eq(achievementUnlocks.userId, userId)))
      .all()
      .map((row) => row.id),
  );
  const open = linked.filter((row) => !stored.has(row.id));
  if (open.length === 0) return [];
  const met = tx
    .select({ at: worldGuestsMet.metAt })
    .from(worldGuestsMet)
    .where(and(eq(worldGuestsMet.eventId, eventId), eq(worldGuestsMet.userId, userId)))
    .orderBy(asc(worldGuestsMet.metAt))
    .all();
  const unlocked: UnlockedAchievement[] = [];
  for (const row of open) {
    const reached = met[row.number - 1];
    if (reached === undefined) continue;
    tx.insert(achievementUnlocks)
      .values({ eventId, userId, achievementId: row.id, unlockedAt: reached.at })
      .onConflictDoNothing()
      .run();
    unlocked.push({
      id: row.id,
      title: row.title,
      picture: pictureOf({ id: row.id, hasIcon: row.icon !== null, updatedAt: row.updatedAt }),
    });
  }
  return unlocked;
}

export class GuestsMetService {
  readonly #database: Database;
  readonly #event: EventService;
  readonly #avatar: AvatarService;
  readonly #now: () => Date;

  constructor(
    database: Database,
    event: EventService,
    avatar: AvatarService,
    now: () => Date = () => new Date(),
  ) {
    this.#database = database;
    this.#event = event;
    this.#avatar = avatar;
    this.#now = now;
  }

  /**
   * The player opened the guest dialogue of `key` (ACH-08). A guest met before keeps the first time; the answer names
   * what the meeting unlocked. Throws `GuestNotMet` for a guest the server does not count.
   */
  meet(user: AvatarUser, key: string): GuestMetResponse {
    const eventId = this.#event.eventId;
    if (!this.#avatar.guests(user).some((figure) => figure.id === key)) {
      throw new GuestNotMet(`${key} is no guest figure for this player`);
    }
    const { db } = this.#database;
    // The player's own accompanying persons are figures for them, but meeting them does not count.
    const companion = /^c([0-9]+)$/.exec(key);
    if (companion?.[1] !== undefined) {
      const row = db
        .select({ host: companions.hostUserId })
        .from(companions)
        .where(and(eq(companions.eventId, eventId), eq(companions.id, Number(companion[1]))))
        .get();
      if (row?.host === user.id) throw new GuestNotMet(`${key} belongs to the player`);
    }
    return db.transaction((tx) => {
      tx.insert(worldGuestsMet)
        .values({ eventId, userId: user.id, guestKey: key, metAt: this.#now() })
        .onConflictDoNothing()
        .run();
      return { unlocked: unlockGuestAchievements(tx, { eventId, userId: user.id }) };
    });
  }

  /** The people who have met guests, by name, with how many (ACH-09): whom the admin can reset. */
  people(): GuestsMetPerson[] {
    const eventId = this.#event.eventId;
    return this.#database.db
      .select({
        id: users.id,
        name: users.displayName,
        username: users.username,
        count: count(),
      })
      .from(worldGuestsMet)
      .innerJoin(users, eq(users.id, worldGuestsMet.userId))
      .where(eq(worldGuestsMet.eventId, eventId))
      .groupBy(users.id)
      .all()
      .map((row) => ({ ...row, username: row.username === "" ? null : row.username }))
      .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
  }

  /**
   * The admin resets the guests one person has met (ACH-09): they are deleted and the achievements "Gäste
   * kennengelernt" are locked again for the person; other achievements stay. Audited with the account id only.
   * An account that is not a member of the event is refused (`user_not_found`), as the quest reset does (QST-07).
   */
  reset(userId: number, actor: Actor): void {
    const eventId = this.#event.eventId;
    this.#database.db.transaction((tx) => {
      const member = tx
        .select({ id: memberships.userId })
        .from(memberships)
        .where(and(eq(memberships.eventId, eventId), eq(memberships.userId, userId)))
        .get();
      if (member === undefined)
        throw new AchievementError("user_not_found", "there is no such person");
      tx.delete(worldGuestsMet)
        .where(and(eq(worldGuestsMet.eventId, eventId), eq(worldGuestsMet.userId, userId)))
        .run();
      const linked = tx
        .select({ id: achievements.id })
        .from(achievements)
        .where(and(eq(achievements.eventId, eventId), eq(achievements.triggerKind, "guests")))
        .all()
        .map((row) => row.id);
      if (linked.length > 0) {
        tx.delete(achievementUnlocks)
          .where(
            and(
              eq(achievementUnlocks.eventId, eventId),
              eq(achievementUnlocks.userId, userId),
              inArray(achievementUnlocks.achievementId, linked),
            ),
          )
          .run();
      }
      this.#event.audit(actor, "achievement.guests_reset", { userId }, tx);
    });
  }
}
