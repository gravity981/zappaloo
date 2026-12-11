// The achievements editor (sw-architecture.md 3.9, ACH-06): the admin creates, orders, edits and deletes the
// achievements of the event on the page "Erfolge". Each has an icon (a PNG up to 128 × 128 pixels, kept as uploaded),
// a title, a text, a hint and exactly one trigger: a complete collectible set of the active world or a completed
// quest or a minigame completed (ACH-07). A set, a quest or a minigame target is the trigger of at most one achievement. A trigger that points to nothing (a set the
// active world no longer has, a deleted quest) is marked and stays when the achievement is saved unchanged. Every change and its audit entry (ids only)
// run in one transaction.
import { randomUUID } from "node:crypto";
import { and, count, eq } from "drizzle-orm";
import sharp from "sharp";
import {
  ACHIEVEMENT_ICON,
  ACHIEVEMENT_MAX,
  minigameTarget,
  parseGuestsTarget,
  parseMinigameTarget,
} from "@zappaloo/shared";
import type {
  AchievementTrigger,
  AchievementAdmin,
  AchievementRequest,
  AchievementsAdmin,
  AchievementTriggerChoice,
} from "@zappaloo/shared";
import { detectImage } from "../content/images.ts";
import { achievementUnlocks, achievements, quests } from "../database/schema.ts";
import type { Database } from "../database/database.ts";
import type { Actor, EventService } from "../event/service.ts";
import {
  describeMinigameGoal,
  minigameGoalExists,
  minigameGoals,
  type MinigameCatalog,
} from "../minigame/achievements.ts";
import type { WorldService } from "./service.ts";

export class AchievementError extends Error {
  readonly code:
    | "achievement_not_found"
    | "achievement_limit"
    | "achievement_trigger_not_found"
    | "achievement_trigger_taken"
    | "achievement_icon_required"
    | "icon_too_large"
    | "icon_type"
    | "icon_invalid"
    | "achievement_invalid"
    | "user_not_found";

  constructor(code: AchievementError["code"], message: string) {
    super(message);
    this.name = "AchievementError";
    this.code = code;
  }
}

export class AchievementService {
  readonly #database: Database;
  readonly #event: EventService;
  readonly #world: WorldService;
  readonly #games: MinigameCatalog;
  readonly #now: () => Date;

  constructor(
    database: Database,
    event: EventService,
    world: WorldService,
    games: MinigameCatalog,
    now: () => Date = () => new Date(),
  ) {
    this.#database = database;
    this.#event = event;
    this.#world = world;
    this.#games = games;
    this.#now = now;
  }

  /**
   * The achievements in the admin's order and the triggers the platform offers: the sets of the active world, the
   * quests and the targets of the imported minigames (ACH-07).
   */
  list(): AchievementsAdmin {
    const eventId = this.#event.eventId;
    const rows = this.#database.db
      .select({
        id: achievements.id,
        title: achievements.title,
        text: achievements.text,
        hint: achievements.hint,
        hasIcon: achievements.iconMime,
        updatedAt: achievements.updatedAt,
        kind: achievements.triggerKind,
        target: achievements.triggerTarget,
      })
      .from(achievements)
      .where(eq(achievements.eventId, eventId))
      .orderBy(achievements.position)
      .all();
    const unlocked = new Map(
      this.#database.db
        .select({ id: achievementUnlocks.achievementId, n: count() })
        .from(achievementUnlocks)
        .where(eq(achievementUnlocks.eventId, eventId))
        .groupBy(achievementUnlocks.achievementId)
        .all()
        .map((row) => [row.id, row.n] as const),
    );
    const sets = this.#world.collectibleSets();
    const questRows = this.#database.db
      .select({ id: quests.id, title: quests.title })
      .from(quests)
      .where(eq(quests.eventId, eventId))
      .orderBy(quests.position)
      .all();
    const labels = {
      collectibles: new Map(sets.map((set) => [set.id, set.label])),
      quest: new Map(questRows.map((quest) => [quest.id, quest.title])),
    };
    const minigameOf = (target: string) =>
      describeMinigameGoal(parseMinigameTarget(target), this.#games) ?? null;
    /** The trigger's label (the game's name for a minigame) and whether it points to something. */
    const about = (kind: AchievementTrigger["kind"], target: string) => {
      // A number of guests met always points to something (ACH-08); its label is the number.
      if (kind === "guests") {
        return { label: target, exists: parseGuestsTarget(target) !== undefined, minigame: null };
      }
      if (kind !== "minigame") {
        const label = labels[kind].get(target);
        return { label: label ?? target, exists: label !== undefined, minigame: null };
      }
      const minigame = minigameOf(target);
      return { label: minigame?.game ?? target, exists: minigame !== null, minigame };
    };
    const owner = new Map(
      rows
        .filter((row) => row.kind !== null && row.target !== null)
        .map((row) => [`${row.kind}\n${row.target}`, { id: row.id, title: row.title }]),
    );
    const items: AchievementAdmin[] = rows.map((row) => {
      const trigger = triggerOf(row);
      const info = trigger === null ? null : about(trigger.kind, trigger.target);
      return {
        id: row.id,
        title: row.title,
        text: row.text,
        hint: row.hint,
        picture:
          row.hasIcon === null
            ? null
            : `/api/achievements/${encodeURIComponent(row.id)}/icon?v=${String(row.updatedAt.getTime())}`,
        trigger,
        triggerLabel: info?.label ?? null,
        triggerMinigame: info?.minigame ?? null,
        missing: info !== null && !info.exists,
        unlocked: unlocked.get(row.id) ?? 0,
      };
    });
    const triggers: AchievementTriggerChoice[] = [
      ...sets.map((set) => ({
        kind: "collectibles" as const,
        target: set.id,
        label: set.label,
        takenBy: owner.get(`collectibles\n${set.id}`) ?? null,
        minigame: null,
      })),
      ...questRows.map((quest) => ({
        kind: "quest" as const,
        target: quest.id,
        label: quest.title,
        takenBy: owner.get(`quest\n${quest.id}`) ?? null,
        minigame: null,
      })),
      ...minigameGoals(this.#games).flatMap((goal) => {
        const target = minigameTarget(goal);
        const minigame = minigameOf(target);
        return minigame === null
          ? []
          : [
              {
                kind: "minigame" as const,
                target,
                label: minigame.game,
                takenBy: owner.get(`minigame\n${target}`) ?? null,
                minigame,
              },
            ];
      }),
    ];
    return { achievements: items, triggers };
  }

  /** Makes an achievement, last in the order, and answers its id. */
  async create(input: AchievementRequest, actor: Actor): Promise<string> {
    const eventId = this.#event.eventId;
    const total = this.#database.db
      .select({ n: count() })
      .from(achievements)
      .where(eq(achievements.eventId, eventId))
      .get();
    if ((total?.n ?? 0) >= ACHIEVEMENT_MAX) {
      throw new AchievementError(
        "achievement_limit",
        `at most ${String(ACHIEVEMENT_MAX)} achievements`,
      );
    }
    if (input.icon === undefined) {
      throw new AchievementError("achievement_icon_required", "an achievement needs an icon");
    }
    const icon = await this.#checkIcon(input.icon);
    const id = randomUUID();
    this.#database.db.transaction((tx) => {
      if (input.trigger !== null) this.#checkTrigger(tx, input.trigger, undefined, undefined);
      const last = tx
        .select({ position: achievements.position })
        .from(achievements)
        .where(eq(achievements.eventId, eventId))
        .all()
        .reduce((max, row) => Math.max(max, row.position), -1);
      tx.insert(achievements)
        .values({
          eventId,
          id,
          position: last + 1,
          title: input.title.trim(),
          text: blank(input.text),
          hint: blank(input.hint),
          icon: icon.bytes,
          iconMime: icon.mime,
          triggerKind: input.trigger?.kind ?? null,
          triggerTarget: input.trigger?.target ?? null,
          updatedAt: this.#now(),
        })
        .run();
      this.#event.audit(actor, "achievement.create", { achievement: id }, tx);
    });
    return id;
  }

  /** Changes an achievement; without `icon` the picture stays, unless it has none yet. */
  async update(id: string, input: AchievementRequest, actor: Actor): Promise<void> {
    const eventId = this.#event.eventId;
    const current = this.#database.db
      .select()
      .from(achievements)
      .where(and(eq(achievements.eventId, eventId), eq(achievements.id, id)))
      .get();
    if (current === undefined) {
      throw new AchievementError("achievement_not_found", "no such achievement");
    }
    if (input.icon === undefined && current.icon === null) {
      throw new AchievementError("achievement_icon_required", "an achievement needs an icon");
    }
    const icon = input.icon === undefined ? undefined : await this.#checkIcon(input.icon);
    this.#database.db.transaction((tx) => {
      if (input.trigger !== null) {
        this.#checkTrigger(
          tx,
          input.trigger,
          id,
          triggerOf({ kind: current.triggerKind, target: current.triggerTarget }) ?? undefined,
        );
      }
      tx.update(achievements)
        .set({
          title: input.title.trim(),
          text: blank(input.text),
          hint: blank(input.hint),
          triggerKind: input.trigger?.kind ?? null,
          triggerTarget: input.trigger?.target ?? null,
          ...(icon === undefined ? {} : { icon: icon.bytes, iconMime: icon.mime }),
          updatedAt: this.#now(),
        })
        .where(and(eq(achievements.eventId, eventId), eq(achievements.id, id)))
        .run();
      this.#event.audit(actor, "achievement.update", { achievement: id }, tx);
    });
  }

  /** Deletes an achievement and the unlocks of the guests; the set stays and can be linked again. */
  delete(id: string, actor: Actor): void {
    const eventId = this.#event.eventId;
    this.#database.db.transaction((tx) => {
      const gone = tx
        .delete(achievements)
        .where(and(eq(achievements.eventId, eventId), eq(achievements.id, id)))
        .returning({ id: achievements.id })
        .all();
      if (gone.length === 0) {
        throw new AchievementError("achievement_not_found", "no such achievement");
      }
      tx.delete(achievementUnlocks)
        .where(
          and(eq(achievementUnlocks.eventId, eventId), eq(achievementUnlocks.achievementId, id)),
        )
        .run();
      this.#event.audit(actor, "achievement.delete", { achievement: id }, tx);
    });
  }

  /** Puts the achievements in the given order; the ids must name every achievement once. */
  order(ids: readonly string[], actor: Actor): void {
    const eventId = this.#event.eventId;
    this.#database.db.transaction((tx) => {
      const all = new Set(
        tx
          .select({ id: achievements.id })
          .from(achievements)
          .where(eq(achievements.eventId, eventId))
          .all()
          .map((row) => row.id),
      );
      if (
        ids.length !== all.size ||
        new Set(ids).size !== ids.length ||
        ids.some((id) => !all.has(id))
      ) {
        throw new AchievementError(
          "achievement_invalid",
          "the order must name every achievement once",
        );
      }
      for (const [position, id] of ids.entries()) {
        tx.update(achievements)
          .set({ position })
          .where(and(eq(achievements.eventId, eventId), eq(achievements.id, id)))
          .run();
      }
      this.#event.audit(actor, "achievement.order", { achievements: [...ids] }, tx);
    });
  }

  /**
   * The set must exist in the active world, the quest in the event and the minigame target in an imported game (unless
   * the achievement keeps the trigger it has, ACH-06, ACH-07), and the trigger must not be the one of another
   * achievement.
   */
  #checkTrigger(
    db: Pick<Database["db"], "select">,
    trigger: AchievementTrigger,
    own: string | undefined,
    unchanged: AchievementTrigger | undefined,
  ): void {
    const { kind, target } = trigger;
    const exists =
      kind === "guests"
        ? parseGuestsTarget(target) !== undefined
        : kind === "minigame"
          ? minigameGoalExists(parseMinigameTarget(target), this.#games)
          : kind === "quest"
            ? db
                .select({ id: quests.id })
                .from(quests)
                .where(and(eq(quests.eventId, this.#event.eventId), eq(quests.id, target)))
                .get() !== undefined
            : this.#world.collectibleSets().some((set) => set.id === target);
    const keeps = unchanged?.kind === kind && unchanged.target === target;
    if (!exists && !keeps) {
      throw new AchievementError(
        "achievement_trigger_not_found",
        kind === "quest"
          ? `there is no quest ${target}`
          : kind === "guests"
            ? `${target} is no number of guests from 1 to 100`
            : kind === "minigame"
              ? `no imported minigame has the target ${target}`
              : `the active world has no collectible set ${target}`,
      );
    }
    const taken = db
      .select({ id: achievements.id })
      .from(achievements)
      .where(
        and(
          eq(achievements.eventId, this.#event.eventId),
          eq(achievements.triggerKind, kind),
          eq(achievements.triggerTarget, target),
        ),
      )
      .get();
    if (taken !== undefined && taken.id !== own) {
      throw new AchievementError(
        "achievement_trigger_taken",
        kind === "guests"
          ? `${target} guests met already unlock another achievement`
          : `the ${kind === "collectibles" ? "set" : kind} ${target} already unlocks another achievement`,
      );
    }
  }

  /** A PNG of at most 100 KB and 128 × 128 pixels, as Base64; it is kept as uploaded so that pixel art stays crisp. */
  async #checkIcon(base64: string): Promise<{ bytes: Buffer; mime: "image/png" }> {
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) {
      throw new AchievementError("icon_invalid", "the icon is not Base64");
    }
    const bytes = Buffer.from(base64, "base64");
    if (bytes.byteLength > ACHIEVEMENT_ICON.bytes) {
      throw new AchievementError("icon_too_large", "the icon is larger than 100 KB");
    }
    if (detectImage(bytes)?.mime !== "image/png") {
      throw new AchievementError("icon_type", "the icon is not a PNG image");
    }
    let size: { width: number; height: number };
    try {
      const meta = await sharp(bytes).metadata();
      size = { width: meta.width, height: meta.height };
    } catch {
      throw new AchievementError("icon_invalid", "the icon cannot be read");
    }
    if (size.width > ACHIEVEMENT_ICON.side || size.height > ACHIEVEMENT_ICON.side) {
      throw new AchievementError("icon_too_large", "the icon is larger than 128 pixels");
    }
    return { bytes, mime: "image/png" };
  }
}

/** The trigger a row stores; null when it has none (ACH-06, story 6.5f). */
function triggerOf(row: { kind: string | null; target: string | null }): AchievementTrigger | null {
  return row.kind === null || row.target === null
    ? null
    : { kind: kindOf(row.kind), target: row.target };
}

/** The trigger kind a row stores (the column is free text). */
function kindOf(kind: string): AchievementTrigger["kind"] {
  return kind === "quest" || kind === "minigame" || kind === "guests" ? kind : "collectibles";
}

/** A blank text is no text. */
function blank(value: string | null | undefined): string | null {
  return value === undefined || value === null || value.trim() === "" ? null : value.trim();
}
