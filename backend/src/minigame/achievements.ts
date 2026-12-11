// The achievements a minigame unlocks (sw-architecture.md 3.9 "Minigames", ACH-07; story 7.1c): a variant completed,
// any variant or all variants of the game's current version. An unlock is stored with the time of the first
// completion that fulfilled the target. Used by the result of an attempt (in its transaction) and by the guest's list
// of achievements, which unlocks what completions stored earlier fulfil.
import { and, eq } from "drizzle-orm";
import { parseMinigameTarget, variantIds } from "@zappaloo/shared";
import type {
  AchievementMinigame,
  MinigameGoal,
  MinigameManifest,
  UnlockedAchievement,
} from "@zappaloo/shared";
import type { Database } from "../database/database.ts";
import { achievementUnlocks, achievements, minigameAttempts } from "../database/schema.ts";

type Tx = Parameters<Parameters<Database["db"]["transaction"]>[0]>[0];
type Reader = Pick<Database["db"], "select">;

/** Where the unlocking reads the imported games: the service of the imported games. */
export interface MinigameManifests {
  get(id: string): { manifest: MinigameManifest } | undefined;
}

/**
 * Whether a minigame target points to something (ACH-06, ACH-07): the game is imported (switched on or off) and, for a
 * variant, the game's current version has it.
 */
export function minigameGoalExists(
  goal: MinigameGoal | undefined,
  games: MinigameManifests,
): boolean {
  if (goal === undefined) return false;
  const game = games.get(goal.game);
  if (game === undefined) return false;
  // "any" and "all" mean something only for a game with variants; without them "completed" is the one target.
  if (goal.goal !== "variant") return game.manifest.variants !== undefined;
  return variantIds(game.manifest).includes(goal.variant);
}

/**
 * When a target was fulfilled, by the first completion of each variant: the variant's own, the earliest of the
 * current variants ("any"), the latest of them once every one is completed ("all"); undefined while it is not.
 */
export function fulfilledAt(
  goal: MinigameGoal,
  manifest: Pick<MinigameManifest, "variants">,
  firstCompletion: ReadonlyMap<string, Date>,
): Date | undefined {
  if (goal.goal === "variant") return firstCompletion.get(goal.variant);
  const times = variantIds(manifest).map((variant) => firstCompletion.get(variant));
  const done = times.filter((time) => time !== undefined);
  if (done.length === 0) return undefined;
  const millis = done.map((time) => time.getTime());
  if (goal.goal === "any") return new Date(Math.min(...millis));
  return done.length === times.length ? new Date(Math.max(...millis)) : undefined;
}

/** The address of an achievement's picture, as the profile and the card use it (story 6.4d.1). */
const pictureOf = (row: { id: string; hasIcon: boolean; updatedAt: Date }): string | null =>
  row.hasIcon
    ? `/api/achievements/${encodeURIComponent(row.id)}/icon?v=${String(row.updatedAt.getTime())}`
    : null;

/**
 * Stores the unlocks of the minigame achievements a user's completions fulfil and that are not stored yet, and
 * answers them. `only` limits it to one game (the result of an attempt); without it every game counts (the list).
 */
export function unlockMinigameAchievements(
  tx: Tx,
  options: { eventId: string; userId: number; games: MinigameManifests; only?: string },
): UnlockedAchievement[] {
  const { eventId, userId, games, only } = options;
  const linked = (tx as Reader)
    .select({
      id: achievements.id,
      title: achievements.title,
      target: achievements.triggerTarget,
      icon: achievements.iconMime,
      updatedAt: achievements.updatedAt,
    })
    .from(achievements)
    .where(and(eq(achievements.eventId, eventId), eq(achievements.triggerKind, "minigame")))
    .all()
    .flatMap((row) => {
      const goal = row.target === null ? undefined : parseMinigameTarget(row.target);
      if (goal === undefined || (only !== undefined && goal.game !== only)) return [];
      return [{ ...row, goal }];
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
  // The first completion of each variant of each game the open achievements name.
  const first = new Map<string, Map<string, Date>>();
  const completions = tx
    .select({
      game: minigameAttempts.minigameId,
      variant: minigameAttempts.variant,
      at: minigameAttempts.finishedAt,
    })
    .from(minigameAttempts)
    .where(
      and(
        eq(minigameAttempts.eventId, eventId),
        eq(minigameAttempts.userId, userId),
        eq(minigameAttempts.state, "finished"),
        eq(minigameAttempts.completed, true),
      ),
    )
    .all();
  for (const { game, variant, at } of completions) {
    if (at === null) continue;
    const variants = first.get(game) ?? new Map<string, Date>();
    const before = variants.get(variant);
    if (before === undefined || at < before) variants.set(variant, at);
    first.set(game, variants);
  }
  const unlocked: UnlockedAchievement[] = [];
  for (const row of open) {
    // A removed game or a dropped variant points to nothing and unlocks nothing (ACH-07).
    if (!minigameGoalExists(row.goal, games)) continue;
    const game = games.get(row.goal.game);
    if (game === undefined) continue;
    const at = fulfilledAt(row.goal, game.manifest, first.get(row.goal.game) ?? new Map());
    if (at === undefined) continue;
    tx.insert(achievementUnlocks)
      .values({ eventId, userId, achievementId: row.id, unlockedAt: at })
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

/** The imported games as the achievements editor lists them (switched on or off, ACH-07). */
export interface MinigameCatalog extends MinigameManifests {
  all(): { id: string; manifest: MinigameManifest }[];
}

/** A minigame target in the editor's words (ACH-07); undefined when it points to nothing. */
export function describeMinigameGoal(
  goal: MinigameGoal | undefined,
  games: MinigameManifests,
): AchievementMinigame | undefined {
  if (goal === undefined || !minigameGoalExists(goal, games)) return undefined;
  const manifest = games.get(goal.game)?.manifest;
  if (manifest === undefined) return undefined;
  const variantLabel = manifest.variantLabel ?? null;
  if (goal.goal !== "variant") {
    return { game: manifest.name, goal: goal.goal, variant: null, variantLabel };
  }
  if (manifest.variants === undefined) {
    return { game: manifest.name, goal: "completed", variant: null, variantLabel: null };
  }
  const variant = manifest.variants.find((entry) => entry.id === goal.variant);
  return {
    game: manifest.name,
    goal: "variant",
    variant: variant?.name ?? goal.variant,
    variantLabel,
  };
}

/**
 * The minigame targets the editor offers (ACH-07, decided 2026-12-11): per imported game each variant, then any and
 * all; a game without variants only "completed".
 */
export function minigameGoals(games: MinigameCatalog): MinigameGoal[] {
  return games.all().flatMap(({ id, manifest }) =>
    manifest.variants === undefined
      ? [{ game: id, goal: "variant" as const, variant: "" }]
      : [
          ...manifest.variants.map((variant) => ({
            game: id,
            goal: "variant" as const,
            variant: variant.id,
          })),
          { game: id, goal: "any" as const },
          { game: id, goal: "all" as const },
        ],
  );
}
