// The world of the event (sw-architecture.md 14.4, MAP-04, MAP-05, MAP-08, MAP-09, MAP-10): importing a
// world package as a whole, rolling back to the previous one, and serving the active world. A package
// is validated before anything is written; it is staged in a folder and moved into place, and the rows
// and the audit entry change in one transaction. A failure leaves the active world as it was.
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { and, asc, eq, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import {
  achievementTexts,
  achievementUnlocks,
  collectibleSetSettings,
  achievements as achievementRows,
  dataSteps,
  contentPages,
  dialogues,
  portraits,
  eventSettings,
  questProgress,
  questStageDialogues,
  questStages,
  questTasks,
  quests,
  users,
  memberships,
  minigames,
  worldCollectibleFinds,
  worldNpcTalks,
  worldHiddenIndicators,
  worldObjectActions,
  worldPackages,
} from "../database/schema.ts";
import type { Database } from "../database/database.ts";
import type { Actor, EventService } from "../event/service.ts";
import {
  WORLD_COLLECTIBLES_FILE,
  WORLD_LOADING_ANIMATION,
  loadingSummary,
  WORLD_LOADING_SOUND,
  WORLD_LOADING_STILL,
  WORLD_BUILTIN_PAGES,
  WORLD_FILE_SEGMENT,
  WORLD_ATLAS_INDEX,
  worldActionSchema,
  worldCollectiblesSchema,
  setAchievementId,
  parseMinigameTarget,
} from "@zappaloo/shared";
import type {
  MinigameUsage,
  PublicNpc,
  PublicWorld,
  WorldObjectAction,
  WorldActionOverride,
  WorldActive,
  CollectSet,
  CollectQuest,
  CollectibleSetSettingsRequest,
  WorldCollectiblesAdmin,
  Achievement,
  Discoveries,
  UnlockedAchievement,
  NpcDialogueChange,
  QuestChanges,
  TalkResponse,
  WorldObjects,
  WorldStatus,
} from "@zappaloo/shared";
import type { WorldFigure, WorldMapSummary } from "@zappaloo/shared";
import { checkWorldPackage } from "./validate.ts";
import type { WorldPackage } from "./validate.ts";
import type { WorldFinding } from "./findings.ts";
import { packageObjects, type MapObjects } from "./objects.ts";
import { presetWarnings } from "./presets.ts";
import { mapSummaries } from "./summary.ts";
import type { InstallationNames } from "./presets.ts";
import { warningFinding } from "./findings.ts";
import { isSafePath } from "../packages/archive.ts";
import {
  minigameGoalExists,
  unlockMinigameAchievements,
  type MinigameManifests,
} from "../minigame/achievements.ts";
import { unlockGuestAchievements } from "./guests-met.ts";
import { discoveries, questTasks as questTasksOf } from "./discoveries.ts";
import { collectibleSetSettingsOf, DEFAULT_SET_SETTINGS } from "./collectible-set-settings.ts";
import { discoveryIcon, discoveryIconAddresses } from "./discovery-icons.ts";
import type { DiscoveryIconKind } from "./discovery-icons.ts";
import {
  listAchievements,
  unlockedByFinds,
  unlockedByQuests,
  type AchievementInfo,
  type CollectibleSetInfo,
} from "./achievements.ts";
import { AtlasPictureError, buildAtlases, ensureAtlases, flyerNamesIn } from "./atlas.ts";
import { flyerFolders } from "./flyers.ts";
import {
  hiddenCollectibles,
  npcDialogues,
  questStates,
  type NpcDialogues,
  type QuestDefinition,
  type QuestFacts,
  type QuestRecord,
  type QuestState,
  type TalkTimes,
} from "./quests.ts";

/** A set of the active world with the admin's settings (MAP-40 – MAP-42); `label` is the resolved title. */
export interface SetInfo extends CollectibleSetInfo {
  /** The label of the world package, the placeholder of the title field. */
  packageLabel: string;
  /** The admin's title, null for the package's label. */
  title: string | null;
  hint: string | null;
  shown: boolean;
}

type Tx = Parameters<Parameters<Database["db"]["transaction"]>[0]>[0];
/** The database or a transaction of it, for reads. */
type Reader = Pick<Database["db"], "select">;
/** What the quests make of a user: the hidden collectibles, the NPCs' dialogues and the state of each quest. */
interface QuestView {
  hidden: string[];
  dialogues: NpcDialogues;
  states: QuestState[];
}
/** A row of `quest_progress` that `#storeProgress` writes: a completion or a stage reached (QST-02). */
type ProgressWrite =
  | { kind: "completed"; questId: string; completedAt: Date }
  | { kind: "stage"; questId: string; stage: number; stageAt: Date };

/** The admin's texts of a set's achievement as ACH-05 kept them, read once by `migrateSetAchievements`. */
interface LegacyTexts {
  title: string | null;
  text: string | null;
  hint: string | null;
}

/** The name of the guest-access switch among the event's settings (MAP-19). */
const GUEST_ACCESS_SETTING = "worldGuestAccess";

/** `<map>/<object>` as the pair the API serves. Map ids and object names have no slash in their first part. */
function keyToObject(key: string): { map: string; object: string } {
  const slash = key.indexOf("/");
  return { map: key.slice(0, slash), object: key.slice(slash + 1) };
}

interface DialogueRow {
  id: string;
  name: string;
  greeting: string | null;
  /** The id and the version of the dialogue's portrait (CNT-11), or null without one. */
  portrait: { id: number; version: Date } | null;
}

/**
 * What the game knows of an NPC whose effective action is a dialogue (GAME-37, CNT-09): the figure name, the greeting
 * for its speech bubble (none when it is empty) and the portrait (CNT-08). None for any other action.
 */
function publicNpcOf(
  rows: ReadonlyMap<string, DialogueRow>,
  map: string,
  name: string,
  action: WorldObjectAction | undefined,
): PublicNpc | undefined {
  const row = action?.kind === "dialog" ? rows.get(action.dialogId) : undefined;
  if (row === undefined) return undefined;
  return {
    map,
    name,
    title: row.name,
    ...(row.greeting === null || row.greeting === "" ? {} : { dialog: row.greeting }),
    ...(row.portrait === null
      ? {}
      : {
          portrait: `/api/portraits/${String(row.portrait.id)}/picture?v=${String(row.portrait.version.getTime())}`,
        }),
  };
}

/** A refused package: nothing was imported, and these are its findings (MAP-06). */
export class WorldRefused extends Error {
  readonly findings: WorldFinding[];

  constructor(findings: WorldFinding[]) {
    super("the world package was refused");
    this.name = "WorldRefused";
    this.findings = findings;
  }
}
/** Why an action could not be assigned (MAP-15). */
export class WorldObjectError extends Error {
  readonly code: "no_world" | "object_not_found" | "target_not_found" | "user_not_found";

  constructor(code: WorldObjectError["code"], message: string) {
    super(message);
    this.name = "WorldObjectError";
    this.code = code;
  }
}

/** A rollback without a previous world. */
export class NoPreviousWorld extends Error {
  constructor() {
    super("there is no previous world to roll back to");
    this.name = "NoPreviousWorld";
  }
}

/** The active or the previous world, as the database keeps it. */
export interface StoredWorld {
  importId: string;
  name: string;
  formatVersion: number;
  startMap: string;
  tileWidth: number;
  tileHeight: number;
  importedAt: Date;
  maps: WorldMapSummary[];
  /** The figures a guest can choose (`avatar/figures.json`). */
  figures: WorldFigure[];
  hasDoor: boolean;
  warnings: WorldFinding[];
}

/**
 * The files a player's browser may load from a world: maps, tileset images, the metadata and frames of the figures
 * (in their folders under avatar/), of the flyers (under ambient/flyers/, with their sound.mp3), the loading animation (under loading/) and the
 * atlases the platform built at import (under atlas/v<n>/, MAP-30). The manifest and the door scene are not served.
 */
const SEGMENT = WORLD_FILE_SEGMENT.source.slice(1, -1);
const SERVED_FILE = new RegExp(
  `^(?:atlas\\/v[0-9]{1,3}\\/(?:index\\.json|${SEGMENT}\\.png)|maps\\/[a-z0-9-]{1,40}\\.json|tilesets\\/${SEGMENT}\\.png|avatar\\/figures\\.json|avatar\\/(?:${SEGMENT}\\/)+${SEGMENT}\\.(?:png|json)|ambient\\/flyers\\/(?:${SEGMENT}\\/)*${SEGMENT}\\.(?:png|json|mp3)|loading\\/(?:animation\\.json|still\\.png|sound\\.mp3|frames\\/${SEGMENT}\\.png)|audio\\/${SEGMENT}\\.mp3|collectibles\\/(?:${SEGMENT}\\/)*${SEGMENT}\\.png)$`,
);

type Row = typeof worldPackages.$inferSelect;

function toStored(row: Row): StoredWorld {
  return {
    importId: row.importId,
    name: row.name,
    formatVersion: row.formatVersion,
    startMap: row.startMap,
    tileWidth: row.tileWidth,
    tileHeight: row.tileHeight,
    importedAt: row.importedAt,
    maps: JSON.parse(row.maps) as WorldMapSummary[],
    figures: JSON.parse(row.avatar) as WorldFigure[],
    hasDoor: row.hasDoor,
    warnings: JSON.parse(row.warnings) as WorldFinding[],
  };
}

/** How long a request waits after a failed build of an import's atlases before it tries again. */
export const ATLAS_RETRY_MS = 60_000;

export class WorldService {
  readonly #database: Database;
  readonly #event: EventService;
  readonly #eventsDir: string;
  readonly #now: () => Date;
  /** The imported minigames, for the achievements they unlock (ACH-07); none until `useMinigames`. */
  #games: MinigameManifests = { get: () => undefined };
  /** The end of the imports and rollbacks so far: each one waits for the one before it (see #exclusive). */
  #queue: Promise<unknown> = Promise.resolve();
  /** The objects of each imported world, read once: the files of an import never change. */
  readonly #objectCache = new Map<string, MapObjects[]>();
  /** The sets declared in `collectibles.json` of each imported world, read once like the objects. */
  readonly #declaredSetsCache = new Map<string, { id: string; label: string; icon: string }[]>();
  /** When the last build of an import's atlases failed, by import id: a request tries again a minute later at most. */
  readonly #atlasFailedAt = new Map<string, number>();

  constructor(
    database: Database,
    event: EventService,
    eventsDir: string,
    now: () => Date = () => new Date(),
  ) {
    this.#database = database;
    this.#event = event;
    this.#eventsDir = eventsDir;
    this.#now = now;
  }

  /** The folder that holds the world packages of the event. */
  get directory(): string {
    return join(this.#eventsDir, this.#event.eventId, "world");
  }

  /** The stored world with the given role, or undefined. */
  #role(role: "active" | "previous"): StoredWorld | undefined {
    const row = this.#database.db
      .select()
      .from(worldPackages)
      .where(and(eq(worldPackages.eventId, this.#event.eventId), eq(worldPackages.role, role)))
      .get();
    return row === undefined ? undefined : toStored(row);
  }

  /** The active world, or undefined when none is imported. */
  active(): StoredWorld | undefined {
    return this.#role("active");
  }

  /**
   * Whether guests may enter the world (MAP-19). It is kept in the event's settings under its own name and is switched
   * on by the first successful import; without that setting, an installation that has a world from before the switch
   * counts as enabled.
   */
  guestAccess(): boolean {
    const row = this.#database.db
      .select()
      .from(eventSettings)
      .where(
        and(
          eq(eventSettings.eventId, this.#event.eventId),
          eq(eventSettings.name, GUEST_ACCESS_SETTING),
        ),
      )
      .get();
    return row === undefined ? this.active() !== undefined : row.value;
  }

  /** Switches guest access; returns false when it already had that value. Audited. */
  setGuestAccess(enabled: boolean, actor: Actor): boolean {
    return this.#database.db.transaction((tx) => {
      if (this.guestAccess() === enabled) return false;
      tx.insert(eventSettings)
        .values({ eventId: this.#event.eventId, name: GUEST_ACCESS_SETTING, value: enabled })
        .onConflictDoUpdate({
          target: [eventSettings.eventId, eventSettings.name],
          set: { value: enabled },
        })
        .run();
      this.#event.audit(actor, "world.guest_access", { enabled }, tx);
      return true;
    });
  }

  /** The id of the welcome dialogue (GAME-17), or null when the admin picked none. */
  welcomeDialogue(): string | null {
    const row = this.#database.db
      .select({ id: dialogues.id })
      .from(dialogues)
      .where(and(eq(dialogues.eventId, this.#event.eventId), eq(dialogues.welcome, true)))
      .get();
    return row?.id ?? null;
  }

  /**
   * Picks the welcome dialogue, or none with null (GAME-17). The flag lives on the dialogue, so deleting it ends the
   * welcome by itself. Returns false when nothing changed; an unknown id is refused. Audited.
   */
  setWelcomeDialogue(id: string | null, actor: Actor): boolean {
    const eventId = this.#event.eventId;
    return this.#database.db.transaction((tx) => {
      if (id !== null) {
        const exists = tx
          .select({ id: dialogues.id })
          .from(dialogues)
          .where(and(eq(dialogues.eventId, eventId), eq(dialogues.id, id)))
          .get();
        if (exists === undefined)
          throw new WorldObjectError("target_not_found", "no such dialogue");
      }
      if (this.welcomeDialogue() === id) return false;
      tx.update(dialogues).set({ welcome: false }).where(eq(dialogues.eventId, eventId)).run();
      if (id !== null) {
        tx.update(dialogues)
          .set({ welcome: true })
          .where(and(eq(dialogues.eventId, eventId), eq(dialogues.id, id)))
          .run();
      }
      this.#event.audit(actor, "world.welcome_dialogue", { dialogue: id }, tx);
      return true;
    });
  }

  /** The admin's view of the worlds (MAP-05, MAP-09). */
  status(): WorldStatus {
    const active = this.active();
    const previous = this.#role("previous");
    return {
      guestAccess: this.guestAccess(),
      welcomeDialogue: this.welcomeDialogue(),
      active:
        active === undefined
          ? null
          : ({
              importId: active.importId,
              name: active.name,
              formatVersion: active.formatVersion,
              importedAt: active.importedAt.toISOString(),
              startMap: active.startMap,
              tileWidth: active.tileWidth,
              tileHeight: active.tileHeight,
              maps: active.maps,
              figures: active.figures.length,
              hasDoor: active.hasDoor,
              // Without its atlases the game and the figure picker cannot load (MAP-30): the admin sees why.
              warnings: this.#hasAtlases(active.importId)
                ? active.warnings
                : [
                    ...active.warnings,
                    warningFinding(
                      WORLD_ATLAS_INDEX,
                      "atlas_missing",
                      "the atlases of this world could not be built, so the game and the figure picker cannot load; they are built again on the next visit to the game or at the next start of the server (see the server log)",
                    ),
                  ],
            } satisfies WorldActive),
      previous:
        previous === undefined
          ? null
          : { name: previous.name, importedAt: previous.importedAt.toISOString() },
    };
  }

  /** What a player's browser loads (`GET /api/world`), or null while no world is active. */
  publicWorld(userId?: number): PublicWorld | null {
    const active = this.active();
    if (active === undefined) return null;
    // What the quests make the NPCs show this guest (QST-04) and which items stay hidden; none without a guest. Computed
    // once for both. What the guest has reached is stored on the way, as a find or a talk stores it (QST-02), so that a
    // quest completed by finds made before it existed counts on the leaderboard too (GAME-61).
    const quests = userId === undefined ? undefined : this.#readProgress(active, userId);
    const questNpcs = quests?.dialogues ?? new Map<string, string>();
    return {
      version: active.importId,
      name: active.name,
      startMap: active.startMap,
      tileWidth: active.tileWidth,
      tileHeight: active.tileHeight,
      maps: active.maps.map((map) => map.id),
      figures: active.figures,
      actions: this.#overridesOf(active, questNpcs),
      npcs: this.#publicNpcs(active, questNpcs),
      dialogues: this.#dialogueNames(),
      greetings: this.#publicGreetings(active),
      welcomeDialogue: this.welcomeDialogue(),
      indicators: this.#hiddenIndicators(active).map((item) => ({ ...item, showIndicator: false })),
      formatVersion: active.formatVersion,
      collected: userId === undefined ? [] : this.#collectedBy(active, userId),
      hiddenCollectibles: quests?.hidden.map(keyToObject) ?? [],
      // Format version 4: whether the world has any flyer, so the game knows whether anything crosses the view (GAME-32).
      flyers: flyerNamesIn(join(this.directory, active.importId)).length > 0,
      // Format version 3: the loading animation and its still image, when the package has them (MAP-29).
      loading: this.#loadingOf(active),
    };
  }

  /** The loading animation of a world and its still image, when the package has them (MAP-29). */
  #loadingOf(world: StoredWorld): ReturnType<typeof loadingSummary> {
    const folder = join(this.directory, world.importId);
    const file = join(folder, WORLD_LOADING_ANIMATION);
    return loadingSummary(
      existsSync(file) ? readFileSync(file, "utf8") : undefined,
      existsSync(join(folder, WORLD_LOADING_STILL)),
      existsSync(join(folder, WORLD_LOADING_SOUND)),
    );
  }

  /** The collectibles of the active world the user has picked up; finds of objects that are gone are not served. */
  #collectedBy(world: StoredWorld, userId: number): { map: string; object: string }[] {
    const existing = new Set(
      this.#objectsOf(world).flatMap((map) =>
        map.collectibles.map((item) => `${map.id}/${item.name}`),
      ),
    );
    return this.#database.db
      .select()
      .from(worldCollectibleFinds)
      .where(
        and(
          eq(worldCollectibleFinds.eventId, this.#event.eventId),
          eq(worldCollectibleFinds.userId, userId),
        ),
      )
      .all()
      .filter((row) => existing.has(`${row.mapId}/${row.objectName}`))
      .map((row) => ({ map: row.mapId, object: row.objectName }));
  }

  /** The quests of the event with their stages and tasks, in the admin's order (QST-01). */
  #questDefinitions(db: Reader): QuestDefinition[] {
    const eventId = this.#event.eventId;
    const stages = db
      .select()
      .from(questStages)
      .where(eq(questStages.eventId, eventId))
      .orderBy(questStages.position)
      .all();
    const tasks = db
      .select()
      .from(questTasks)
      .where(eq(questTasks.eventId, eventId))
      .orderBy(questTasks.position)
      .all();
    const entries = db
      .select()
      .from(questStageDialogues)
      .where(eq(questStageDialogues.eventId, eventId))
      .all();
    return db
      .select()
      .from(quests)
      .where(eq(quests.eventId, eventId))
      .orderBy(quests.position)
      .all()
      .map((quest) => ({
        id: quest.id,
        dialogues: entries
          .filter((entry) => entry.questId === quest.id)
          .map((entry) => ({
            stage: entry.stage,
            map: entry.mapId,
            object: entry.npcName,
            dialogue: entry.dialogueId,
          })),
        start:
          quest.startMapId !== null && quest.startNpcName !== null
            ? { map: quest.startMapId, object: quest.startNpcName }
            : null,
        stages: stages
          .filter((stage) => stage.questId === quest.id)
          .map((stage) => ({
            hint: stage.hint,
            tasks: tasks
              .filter((task) => task.questId === quest.id && task.stage === stage.position)
              .map((task) => ({ kind: task.kind, map: task.mapId, object: task.objectName })),
          })),
      }));
  }

  /** What the quest rules need: the objects of the active world and the guest's finds and talks (QST-02). */
  #questFacts(world: StoredWorld, userId: number, db: Reader): QuestFacts {
    const objects = this.#objectsOf(world);
    const keys = {
      collect: new Set(
        objects.flatMap((map) => map.collectibles.map((i) => `${map.id}/${i.name}`)),
      ),
      talk: new Set(objects.flatMap((map) => map.npcs.map((npc) => `${map.id}/${npc.name}`))),
    };
    const own = (
      table: typeof worldCollectibleFinds | typeof worldNpcTalks | typeof questProgress,
    ) => and(eq(table.eventId, this.#event.eventId), eq(table.userId, userId));
    const finds = new Map(
      db
        .select()
        .from(worldCollectibleFinds)
        .where(own(worldCollectibleFinds))
        .all()
        .map((row): [string, Date] => [`${row.mapId}/${row.objectName}`, row.foundAt]),
    );
    const talks = new Map(
      db
        .select()
        .from(worldNpcTalks)
        .where(own(worldNpcTalks))
        .all()
        .map((row): [string, TalkTimes] => [
          `${row.mapId}/${row.npcName}`,
          { first: row.firstTalkAt, last: row.lastTalkAt },
        ]),
    );
    const records = new Map(
      db
        .select()
        .from(questProgress)
        .where(own(questProgress))
        .all()
        .map((row): [string, QuestRecord] => [
          row.questId,
          {
            completedAt: row.completedAt,
            resetAt: row.resetAt,
            stage: row.stage,
            stageAt: row.stageAt,
          },
        ]),
    );
    return { exists: (kind, key) => keys[kind].has(key), finds, talks, records };
  }

  /** The state of each quest of the event for the user, in the admin's order (QST-02). */
  #questStatesOf(world: StoredWorld, userId: number, db: Reader): QuestState[] {
    const definitions = this.#questDefinitions(db);
    if (definitions.length === 0) return [];
    return questStates(definitions, this.#questFacts(world, userId, db));
  }

  /**
   * What the quests make of the world for the user: the collectibles they hide (QST-06) and the dialogue each NPC
   * shows (QST-04), both computed from the same states.
   */
  #questView(world: StoredWorld, userId: number, db: Reader): QuestView {
    const definitions = this.#questDefinitions(db);
    if (definitions.length === 0) return { hidden: [], dialogues: new Map(), states: [] };
    const states = questStates(definitions, this.#questFacts(world, userId, db));
    return {
      hidden: hiddenCollectibles(states),
      dialogues: npcDialogues(definitions, states),
      states,
    };
  }

  /**
   * The state of each quest for the user in the active world (QST-02), for the quest editor's list of guests (QST-07);
   * empty without a world.
   */
  questStatesOf(userId: number): QuestState[] {
    const active = this.active();
    return active === undefined ? [] : this.#questStatesOf(active, userId, this.#database.db);
  }

  /**
   * The discovery log of the user in the active world (GAME-59): every quest that can be done and every set that is
   * shown, with and without progress. Empty without a world.
   */
  discoveries(userId: number): Discoveries {
    const active = this.active();
    const db = this.#database.db;
    const readAt = db
      .select({ at: memberships.discoveriesReadAt })
      .from(memberships)
      .where(and(eq(memberships.eventId, this.#event.eventId), eq(memberships.userId, userId)))
      .get()?.at;
    if (active === undefined) return { entries: [], readAt: readAt?.toISOString() ?? null };
    const sets = this.#setsOf(active);
    // What the guest has reached is stored first, as a find or a talk stores it (QST-02): a quest completed by finds
    // made before it existed is completed for the leaderboard too (GAME-61). The log is read after it.
    this.#readProgress(active, userId);
    const definitions = this.#questDefinitions(db);
    const facts = this.#questFacts(active, userId, db);
    const titles = new Map(
      db
        .select({ id: quests.id, title: quests.title, startHint: quests.startHint })
        .from(quests)
        .where(eq(quests.eventId, this.#event.eventId))
        .all()
        .map((row) => [row.id, row]),
    );
    const questIcons = discoveryIconAddresses(db, this.#event.eventId, "quest");
    const setIcons = discoveryIconAddresses(db, this.#event.eventId, "set");
    const log = discoveries(
      definitions.map((definition) => ({
        definition,
        title: titles.get(definition.id)?.title ?? definition.id,
        startHint: titles.get(definition.id)?.startHint ?? null,
        icon: questIcons.get(definition.id) ?? null,
      })),
      questStates(definitions, facts),
      sets.map((set) => ({ ...set, icon: setIcons.get(set.id) ?? null })),
      facts,
    );
    return { ...log, readAt: readAt?.toISOString() ?? null };
  }

  /**
   * Stores that the guest has closed the discovery log (GAME-58): what changed until `upTo`, the newest change the guest
   * has seen, is read. A time later than the server's clock is taken as now, and the stored time never goes back (an
   * older log closed on another device marks nothing unread again).
   */
  markDiscoveriesRead(userId: number, upTo: Date): void {
    const now = this.#now();
    const at = upTo.getTime() > now.getTime() ? now : upTo;
    const where = and(eq(memberships.eventId, this.#event.eventId), eq(memberships.userId, userId));
    this.#database.db
      .update(memberships)
      .set({ discoveriesReadAt: at })
      .where(
        and(
          where,
          or(isNull(memberships.discoveriesReadAt), lt(memberships.discoveriesReadAt, at)),
        ),
      )
      .run();
  }

  /** The maps of the active world with their NPCs and collectibles (for the quest editor, QST-01); undefined without one. */
  activeObjects(): MapObjects[] | undefined {
    const active = this.active();
    return active === undefined ? undefined : this.#objectsOf(active);
  }

  /**
   * Stores what a find or a talk moved on (QST-02, decision 16): the completion of every quest the user has completed
   * and that is not stored yet, with the moment its last task was done, so that it stays completed; and the stage of
   * every quest that reached a stage it has not stored, with the moment it became current, so that progress never goes
   * back. Answers the view of the quests after it.
   */
  #storeProgress(world: StoredWorld, userId: number, tx: Tx) {
    const { view, writes } = this.#unstoredProgress(world, userId, tx);
    const target = [questProgress.eventId, questProgress.userId, questProgress.questId];
    const key = { eventId: this.#event.eventId, userId };
    for (const write of writes) {
      if (write.kind === "completed") {
        const { completedAt } = write;
        tx.insert(questProgress)
          .values({ ...key, questId: write.questId, completedAt })
          .onConflictDoUpdate({ target, set: { completedAt } })
          .run();
      } else {
        const values = { stage: write.stage, stageAt: write.stageAt };
        tx.insert(questProgress)
          .values({ ...key, questId: write.questId, ...values })
          .onConflictDoUpdate({ target, set: values })
          .run();
      }
    }
    return view;
  }

  /**
   * The view of the quests for a read (`GET /api/world`, `GET /api/world/discoveries`), storing what the guest has
   * reached as `#storeProgress` does. It computes first without a transaction and opens the write transaction only when
   * there is something to store (a transaction takes the write lock when it begins, so a read would otherwise wait for
   * every writer and make them wait). Inside it everything is computed again, so a find stored meanwhile is taken into
   * account and nothing is stored twice.
   */
  #readProgress(world: StoredWorld, userId: number) {
    const db = this.#database.db;
    const { view, writes } = this.#unstoredProgress(world, userId, db);
    if (writes.length === 0) return view;
    return db.transaction((tx) => this.#storeProgress(world, userId, tx));
  }

  /**
   * What `#storeProgress` would store, and the view of the quests it is computed from: the completion of every quest
   * the user has completed that is not stored yet, and the stage of every quest that reached a stage it has not stored.
   */
  #unstoredProgress(
    world: StoredWorld,
    userId: number,
    db: Reader,
  ): { view: QuestView; writes: ProgressWrite[] } {
    const stored = new Map(
      db
        .select()
        .from(questProgress)
        .where(
          and(eq(questProgress.eventId, this.#event.eventId), eq(questProgress.userId, userId)),
        )
        .all()
        .map((row) => [row.questId, row]),
    );
    const view = this.#questView(world, userId, db);
    const writes: ProgressWrite[] = [];
    for (const state of view.states) {
      if (state.complete && !state.stored) {
        writes.push({
          kind: "completed",
          questId: state.id,
          completedAt: state.completedAt ?? this.#now(),
        });
      } else if (
        !state.complete &&
        state.stage >= 1 &&
        state.since !== undefined &&
        (stored.get(state.id)?.stage ?? 0) < state.stage
      ) {
        writes.push({ kind: "stage", questId: state.id, stage: state.stage, stageAt: state.since });
      }
    }
    return { view, writes };
  }

  /**
   * What changed in the quests between two views (QST-04, QST-06): the collectibles that are shown now, and the NPCs
   * whose dialogue is another one, with the texts of the one they show.
   */
  #changes(
    world: StoredWorld,
    before: { hidden: string[]; dialogues: NpcDialogues },
    after: { hidden: string[]; dialogues: NpcDialogues },
  ): QuestChanges {
    const stillHidden = new Set(after.hidden);
    const stored = new Map(
      this.#storedOverrides().map((item) => [`${item.map}/${item.object}`, item.action]),
    );
    const rows = this.#dialogueRows();
    const npcs: NpcDialogueChange[] = [];
    for (const map of this.#objectsOf(world)) {
      for (const npc of map.npcs) {
        const key = `${map.id}/${npc.name}`;
        if (before.dialogues.get(key) === after.dialogues.get(key)) continue;
        const dialogId = after.dialogues.get(key);
        const action =
          dialogId === undefined
            ? (stored.get(key) ?? null)
            : ({ kind: "dialog", dialogId } as const);
        npcs.push({
          map: map.id,
          name: npc.name,
          action,
          npc: publicNpcOf(rows, map.id, npc.name, action ?? npc.preset) ?? null,
        });
      }
    }
    return {
      shown: before.hidden.filter((key) => !stillHidden.has(key)).map(keyToObject),
      npcs,
    };
  }

  /**
   * Stores that the user picked up a collectible (GAME-47). Storing a find again changes nothing, so the game can
   * repeat a request that may not have arrived; the first time of the find stays. Answers the achievements the find
   * unlocked (ACH-03, ACH-04): the set it completed, usually none.
   */
  collect(
    userId: number,
    mapId: string,
    objectName: string,
  ): QuestChanges & { unlocked: UnlockedAchievement[]; set: CollectSet } {
    const active = this.active();
    if (active === undefined) throw new WorldObjectError("no_world", "no world is imported");
    const item = this.#objectsOf(active)
      .find((map) => map.id === mapId)
      ?.collectibles.find((candidate) => candidate.name === objectName);
    if (item === undefined) {
      throw new WorldObjectError(
        "object_not_found",
        `the map ${mapId} has no collectible ${objectName}`,
      );
    }
    const sets = this.#setsOf(active);
    const setInfo = sets.find((candidate) => candidate.id === item.set);
    const { unlocked, changes, rows, questIds, found, quest } = this.#database.db.transaction(
      (tx) => {
        const key = `${mapId}/${objectName}`;
        const before = this.#questView(active, userId, tx);
        // A collectible of a quest that is not started is not there for the guest (QST-06); a find stored before the
        // quest existed is not refused again, so that repeating a request stays harmless.
        if (before.hidden.includes(key) && !this.#hasFound(userId, key, tx)) {
          throw new WorldObjectError(
            "object_not_found",
            `the map ${mapId} has no collectible ${objectName}`,
          );
        }
        tx.insert(worldCollectibleFinds)
          .values({
            eventId: this.#event.eventId,
            userId,
            mapId,
            objectName,
            // Kept with the find, so that a reset of the set also reaches it once a package drops the item (MAP-26).
            setId: item.set,
            foundAt: this.#now(),
          })
          .onConflictDoNothing()
          .run();
        const after = this.#storeProgress(active, userId, tx);
        return {
          unlocked: [
            ...this.#unlockCompleteSets(sets, userId, tx),
            ...this.#unlockCompletedQuests(userId, tx),
          ],
          changes: this.#changes(active, before, after),
          rows: this.#achievementInfos(tx),
          questIds: this.#questIds(tx),
          found: this.#foundIn(setInfo?.items ?? [key], userId, tx),
          // Only the toast of a set left out of the discoveries shows the quest (GAME-60).
          quest: setInfo?.shown === false ? this.#questOfItem(active, userId, key, tx) : null,
        };
      },
    );
    const shown = setInfo?.shown ?? true;
    return {
      set: {
        id: item.set,
        label: setInfo?.label ?? item.set,
        found,
        total: setInfo?.items.length ?? 1,
        icon: this.#setIcons().get(item.set) ?? null,
        shown,
        quest: shown ? null : quest,
      },
      unlocked: listAchievements(
        rows.filter((row) => unlocked.includes(row.id)),
        sets,
        new Map(),
        (row) => this.#iconAddress(row),
        questIds,
      ).map(({ id, title, picture }) => ({ id, title, picture })),
      ...changes,
    };
  }

  /** The addresses of the uploaded icons of the sets (MAP-39), by set id. */
  #setIcons(): Map<string, string> {
    return discoveryIconAddresses(this.#database.db, this.#event.eventId, "set");
  }

  /**
   * The quest the collectible `key` is a task of (QST-06) with the guest's progress in it, for the toast of a set
   * left out of the discoveries (GAME-60); null when no quest names it. The tasks are those of the current stage after
   * the find, and all done for a complete quest.
   */
  #questOfItem(world: StoredWorld, userId: number, key: string, db: Reader): CollectQuest | null {
    const definitions = this.#questDefinitions(db);
    const index = definitions.findIndex((definition) =>
      definition.stages.some((stage) =>
        stage.tasks.some((task) => task.kind === "collect" && `${task.map}/${task.object}` === key),
      ),
    );
    const definition = definitions[index];
    if (definition === undefined) return null;
    const facts = this.#questFacts(world, userId, db);
    const state = questStates(definitions, facts)[index];
    if (state === undefined) return null;
    const row = db
      .select({ title: quests.title })
      .from(quests)
      .where(and(eq(quests.eventId, this.#event.eventId), eq(quests.id, definition.id)))
      .get();
    // The stage the find counted for: the last stage with the item that is not after the guest's stage. A stage the
    // find finished shows all its tasks done, although the guest's stage is the next one now (GAME-60).
    const stage = definition.stages.reduce(
      (found, candidate, at) =>
        at + 1 <= state.stage &&
        candidate.tasks.some(
          (task) => task.kind === "collect" && `${task.map}/${task.object}` === key,
        )
          ? at + 1
          : found,
      0,
    );
    const counted = definition.stages[stage - 1];
    let tasks: { done: number; total: number } | null;
    if (counted !== undefined && stage < state.stage) {
      const total = counted.tasks.filter((task) =>
        facts.exists(task.kind, `${task.map}/${task.object}`),
      ).length;
      tasks = { done: total, total };
    } else {
      tasks = questTasksOf(definition, state, facts);
    }
    return {
      id: definition.id,
      title: row?.title ?? definition.id,
      icon: discoveryIconAddresses(db, this.#event.eventId, "quest").get(definition.id) ?? null,
      tasksDone: tasks?.done ?? 0,
      tasks: tasks?.total ?? 0,
      complete: state.complete,
    };
  }

  /** How many of the items `keys` (`<map>/<object>`) the user has found; the hidden items of a quest are counted. */
  #foundIn(keys: readonly string[], userId: number, db: Reader): number {
    const wanted = new Set(keys);
    return db
      .select({ mapId: worldCollectibleFinds.mapId, objectName: worldCollectibleFinds.objectName })
      .from(worldCollectibleFinds)
      .where(
        and(
          eq(worldCollectibleFinds.eventId, this.#event.eventId),
          eq(worldCollectibleFinds.userId, userId),
        ),
      )
      .all()
      .filter((row) => wanted.has(`${row.mapId}/${row.objectName}`)).length;
  }

  #hasFound(userId: number, key: string, db: Reader): boolean {
    return db
      .select({ mapId: worldCollectibleFinds.mapId, objectName: worldCollectibleFinds.objectName })
      .from(worldCollectibleFinds)
      .where(
        and(
          eq(worldCollectibleFinds.eventId, this.#event.eventId),
          eq(worldCollectibleFinds.userId, userId),
        ),
      )
      .all()
      .some((row) => `${row.mapId}/${row.objectName}` === key);
  }

  /**
   * Stores that the user talked to an NPC, when the game opened its dialogue (QST-03). The first time stays and the
   * last time follows, so the game can repeat a request that may not have arrived. Answers what the talk changed in
   * the guest's quests: the collectibles it made visible (QST-06) and the NPCs whose dialogue changed (QST-04).
   */
  talk(userId: number, mapId: string, npcName: string): TalkResponse {
    const active = this.active();
    if (active === undefined) throw new WorldObjectError("no_world", "no world is imported");
    const exists = this.#objectsOf(active).some(
      (map) => map.id === mapId && map.npcs.some((npc) => npc.name === npcName),
    );
    if (!exists) {
      throw new WorldObjectError("object_not_found", `the map ${mapId} has no NPC ${npcName}`);
    }
    const sets = this.#setsOf(active);
    const { changes, ids, rows, questIds } = this.#database.db.transaction((tx) => {
      const before = this.#questView(active, userId, tx);
      const now = this.#now();
      tx.insert(worldNpcTalks)
        .values({
          eventId: this.#event.eventId,
          userId,
          mapId,
          npcName,
          firstTalkAt: now,
          lastTalkAt: now,
        })
        .onConflictDoUpdate({
          target: [
            worldNpcTalks.eventId,
            worldNpcTalks.userId,
            worldNpcTalks.mapId,
            worldNpcTalks.npcName,
          ],
          set: { lastTalkAt: now },
        })
        .run();
      const after = this.#storeProgress(active, userId, tx);
      return {
        changes: this.#changes(active, before, after),
        ids: this.#unlockCompletedQuests(userId, tx),
        rows: this.#achievementInfos(tx),
        questIds: this.#questIds(tx),
      };
    });
    return {
      ...changes,
      unlocked: listAchievements(
        rows.filter((row) => ids.includes(row.id)),
        sets,
        new Map(),
        (row) => this.#iconAddress(row),
        questIds,
      ).map(({ id, title, picture }) => ({ id, title, picture })),
    };
  }

  /**
   * Stores the achievements linked to the quests the user has completed and that are not stored yet (QST-05, ACH-02),
   * with the time of the completion, and answers their ids. Called after the progress is stored, so that a completion
   * the last find or talk caused is stored already.
   */
  #unlockCompletedQuests(userId: number, tx: Tx): string[] {
    const completed = new Map(
      tx
        .select({ id: questProgress.questId, at: questProgress.completedAt })
        .from(questProgress)
        .where(
          and(
            eq(questProgress.eventId, this.#event.eventId),
            eq(questProgress.userId, userId),
            isNotNull(questProgress.completedAt),
          ),
        )
        .all()
        .map((row) => [row.id, row.at] as const),
    );
    const stored = new Set(
      tx
        .select({ id: achievementUnlocks.achievementId })
        .from(achievementUnlocks)
        .where(
          and(
            eq(achievementUnlocks.eventId, this.#event.eventId),
            eq(achievementUnlocks.userId, userId),
          ),
        )
        .all()
        .map((row) => row.id),
    );
    const fresh = unlockedByQuests(this.#achievementInfos(tx), new Set(completed.keys())).filter(
      (item) => !stored.has(item.id),
    );
    for (const item of fresh) {
      tx.insert(achievementUnlocks)
        .values({
          eventId: this.#event.eventId,
          userId,
          achievementId: item.id,
          unlockedAt: completed.get(item.trigger?.target ?? "") ?? this.#now(),
        })
        .onConflictDoNothing()
        .run();
    }
    return fresh.map((item) => item.id);
  }

  /**
   * Stores the achievements linked to the sets the user has completed and that are not stored yet (ACH-02, ACH-03),
   * with the time of the last find of the set, and answers their ids. A set without a linked achievement unlocks
   * nothing. A set is also completed without a find when a new package drops the only item the guest had not found;
   * and an unlock stays when a package adds items to the set.
   */
  #unlockCompleteSets(sets: readonly CollectibleSetInfo[], userId: number, tx: Tx): string[] {
    const finds = tx
      .select()
      .from(worldCollectibleFinds)
      .where(
        and(
          eq(worldCollectibleFinds.eventId, this.#event.eventId),
          eq(worldCollectibleFinds.userId, userId),
        ),
      )
      .all();
    const foundAt = new Map(finds.map((row) => [`${row.mapId}/${row.objectName}`, row.foundAt]));
    const stored = new Set(
      tx
        .select({ id: achievementUnlocks.achievementId })
        .from(achievementUnlocks)
        .where(
          and(
            eq(achievementUnlocks.eventId, this.#event.eventId),
            eq(achievementUnlocks.userId, userId),
          ),
        )
        .all()
        .map((row) => row.id),
    );
    const fresh = unlockedByFinds(this.#achievementInfos(tx), sets, new Set(foundAt.keys())).filter(
      (item) => !stored.has(item.id),
    );
    for (const item of fresh) {
      const items = sets.find((set) => set.id === item.trigger?.target)?.items ?? [];
      const last = Math.max(...items.map((key) => foundAt.get(key)?.getTime() ?? 0));
      tx.insert(achievementUnlocks)
        .values({
          eventId: this.#event.eventId,
          userId,
          achievementId: item.id,
          unlockedAt: new Date(last),
        })
        .onConflictDoNothing()
        .run();
    }
    return fresh.map((item) => item.id);
  }

  /**
   * Where the achievements read the imported minigames (ACH-07, story 7.1c): the minigame service, which is made after
   * this service (it needs the world for its usage).
   */
  useMinigames(games: MinigameManifests): void {
    this.#games = games;
  }

  /** Whether a minigame target points to an imported game and, for a variant, one of its current version (ACH-07). */
  #minigameExists = (target: string): boolean =>
    minigameGoalExists(parseMinigameTarget(target), this.#games);

  /** The achievements of the event in the admin's order, without their pictures (ACH-06). */
  #achievementInfos(db: Reader): AchievementInfo[] {
    return db
      .select({
        id: achievementRows.id,
        position: achievementRows.position,
        title: achievementRows.title,
        text: achievementRows.text,
        hint: achievementRows.hint,
        hasIcon: sql<number>`${achievementRows.icon} is not null`,
        updatedAt: achievementRows.updatedAt,
        kind: achievementRows.triggerKind,
        target: achievementRows.triggerTarget,
      })
      .from(achievementRows)
      .where(eq(achievementRows.eventId, this.#event.eventId))
      .orderBy(asc(achievementRows.position))
      .all()
      .map((row) => ({
        id: row.id,
        position: row.position,
        title: row.title,
        text: row.text,
        hint: row.hint,
        iconVersion: row.hasIcon ? row.updatedAt.getTime() : null,
        trigger:
          row.kind === null || row.target === null
            ? null
            : {
                kind:
                  row.kind === "quest" || row.kind === "minigame" || row.kind === "guests"
                    ? row.kind
                    : "collectibles",
                target: row.target,
              },
      }));
  }

  /** The ids of the quests of the event: the triggers that exist (ACH-06). */
  #questIds(db: Reader): Set<string> {
    return new Set(
      db
        .select({ id: quests.id })
        .from(quests)
        .where(eq(quests.eventId, this.#event.eventId))
        .all()
        .map((row) => row.id),
    );
  }

  /** The address of an achievement's picture; the version lets the browser keep it (and a new one is a new address). */
  #iconAddress(item: AchievementInfo): string | null {
    return item.iconVersion === null
      ? null
      : `/api/achievements/${encodeURIComponent(item.id)}/icon?v=${String(item.iconVersion)}`;
  }

  /** The icon of a quest or a set in the discovery log (QST-09, MAP-39), or undefined without one. */
  discoveryIcon(kind: DiscoveryIconKind, id: string): { bytes: Buffer; mime: string } | undefined {
    return discoveryIcon(this.#database.db, this.#event.eventId, kind, id);
  }

  /** The ids of the collectible sets of the active world; empty without one. */
  collectibleSetIds(): string[] {
    return this.collectibleSets().map((set) => set.id);
  }

  /** The picture of an achievement, or undefined without one. */
  achievementIcon(id: string): { bytes: Buffer; mime: string } | undefined {
    const row = this.#database.db
      .select({ icon: achievementRows.icon, mime: achievementRows.iconMime })
      .from(achievementRows)
      .where(and(eq(achievementRows.eventId, this.#event.eventId), eq(achievementRows.id, id)))
      .get();
    return row?.icon != null && row.mime !== null ? { bytes: row.icon, mime: row.mime } : undefined;
  }

  /**
   * The achievements of the event for the user (ACH-01): those whose trigger exists in the active world, none without
   * a world. Sets the user has completed without a stored unlock are unlocked first (see `#unlockCompleteSets`).
   */
  achievements(userId: number): Achievement[] {
    const active = this.active();
    if (active === undefined) return [];
    const sets = this.#setsOf(active);
    const { rows, unlocked, questIds } = this.#database.db.transaction((tx) => {
      this.#unlockCompleteSets(sets, userId, tx);
      this.#unlockCompletedQuests(userId, tx);
      // Completions stored before the achievement was linked unlock it now (ACH-07).
      unlockMinigameAchievements(tx, {
        eventId: this.#event.eventId,
        userId,
        games: this.#games,
      });
      // So do guests met before an achievement "Gäste kennengelernt" was made (ACH-08).
      unlockGuestAchievements(tx, { eventId: this.#event.eventId, userId });
      return {
        rows: this.#achievementInfos(tx),
        questIds: this.#questIds(tx),
        unlocked: new Map(
          tx
            .select()
            .from(achievementUnlocks)
            .where(
              and(
                eq(achievementUnlocks.eventId, this.#event.eventId),
                eq(achievementUnlocks.userId, userId),
              ),
            )
            .all()
            .map((row) => [row.achievementId, row.unlockedAt] as const),
        ),
      };
    });
    return listAchievements(
      rows,
      sets,
      unlocked,
      (row) => this.#iconAddress(row),
      questIds,
      this.#minigameExists,
    );
  }

  /** The achievement linked to a set, by the set's id. */
  #linkedTo(setId: string, db: Reader = this.#database.db): string | undefined {
    return db
      .select({ id: achievementRows.id })
      .from(achievementRows)
      .where(
        and(
          eq(achievementRows.eventId, this.#event.eventId),
          eq(achievementRows.triggerKind, "collectibles"),
          eq(achievementRows.triggerTarget, setId),
        ),
      )
      .get()?.id;
  }

  /** The icon file of a set from the package, with its type; undefined when the set or the file is missing. */
  #setIcon(
    world: StoredWorld,
    set: CollectibleSetInfo,
  ): { bytes: Buffer; mime: string } | undefined {
    if (set.icon === null || !isSafePath(set.icon)) return undefined;
    try {
      return {
        bytes: readFileSync(join(this.directory, world.importId, set.icon)),
        mime: "image/png",
      };
    } catch {
      return undefined;
    }
  }

  /** Makes the achievement of a set, last in the order, with the set's icon copied (ACH-06). */
  #createSetAchievement(
    tx: Tx,
    world: StoredWorld,
    set: CollectibleSetInfo,
    texts: LegacyTexts,
    position: number,
  ): void {
    const icon = this.#setIcon(world, set);
    tx.insert(achievementRows)
      .values({
        eventId: this.#event.eventId,
        id: setAchievementId(set.id),
        position,
        title: texts.title ?? set.label,
        text: texts.text,
        hint: texts.hint,
        icon: icon?.bytes ?? null,
        iconMime: icon?.mime ?? null,
        triggerKind: "collectibles",
        triggerTarget: set.id,
        updatedAt: this.#now(),
      })
      .run();
  }

  /**
   * The one-time step of story 6.4d.1 (decision 15), run at start after the migrations: every collectible set of the
   * active world was an achievement, and now becomes an achievement of its own, linked to the set, with the admin's
   * texts (ACH-05) or the set's label, and the set's icon copied. The stored unlocks keep working, because the id is
   * the one they were stored with. Runs once per event; answers whether it ran now. Without a world nothing was an
   * achievement. The old texts stay in their table (`achievement_texts`, no longer written) until a later story drops
   * it, because an instance that skips releases runs this step after the migrations of story 6.4d.2.
   */
  migrateSetAchievements(): boolean {
    const step = "set-achievements";
    return this.#database.db.transaction((tx) => {
      const done = tx
        .select()
        .from(dataSteps)
        .where(and(eq(dataSteps.eventId, this.#event.eventId), eq(dataSteps.name, step)))
        .get();
      if (done !== undefined) return false;
      const active = this.active();
      if (active !== undefined) {
        const texts = this.#achievementTexts(tx);
        this.#setsOf(active).forEach((set, position) => {
          this.#createSetAchievement(
            tx,
            active,
            set,
            texts.get(setAchievementId(set.id)) ?? { title: null, text: null, hint: null },
            position,
          );
        });
      }
      tx.insert(dataSteps)
        .values({ eventId: this.#event.eventId, name: step, doneAt: this.#now() })
        .run();
      return true;
    });
  }

  /** The legacy texts of the sets' achievements by achievement id, for the step above. */
  #achievementTexts(db: Reader): Map<string, LegacyTexts> {
    return new Map(
      db
        .select()
        .from(achievementTexts)
        .where(eq(achievementTexts.eventId, this.#event.eventId))
        .all()
        .map((row) => [row.achievementId, { title: row.title, text: row.text, hint: row.hint }]),
    );
  }

  /** The address the browser loads a file of a world from (MAP-10). */
  #fileAddress(world: StoredWorld, path: string): string {
    return `/api/world/${world.importId}/${path}`;
  }

  /**
   * The collectible sets of a world with their labels and icons from `collectibles.json` and their items: first the
   * sets of the file in its order, then sets that items name but the file does not have (listed by their id). A set
   * without an item is left out.
   */
  /** The collectible sets of the active world; none without a world (the achievements editor's triggers, ACH-06). */
  collectibleSets(): SetInfo[] {
    const active = this.active();
    return active === undefined ? [] : this.#setsOf(active);
  }

  #setsOf(world: StoredWorld): SetInfo[] {
    const items = new Map<string, string[]>();
    for (const map of this.#objectsOf(world)) {
      for (const item of map.collectibles) {
        items.set(item.set, [...(items.get(item.set) ?? []), `${map.id}/${item.name}`]);
      }
    }
    const declared = this.#declaredSetsOf(world);
    const base: { id: string; label: string; icon: string | null; items: string[] }[] = declared
      .filter((set) => items.has(set.id))
      .map((set) => ({
        id: set.id,
        label: set.label,
        icon: set.icon,
        items: items.get(set.id) ?? [],
      }));
    for (const [id, keys] of items) {
      if (!base.some((set) => set.id === id)) base.push({ id, label: id, icon: null, items: keys });
    }
    // The admin's title replaces the package's label everywhere the set is named (MAP-40).
    const settings = collectibleSetSettingsOf(this.#database.db, this.#event.eventId);
    return base.map((set) => {
      const own = settings.get(set.id) ?? DEFAULT_SET_SETTINGS;
      return {
        ...set,
        packageLabel: set.label,
        label: own.title ?? set.label,
        title: own.title,
        hint: own.hint,
        shown: own.shown,
      };
    });
  }

  /**
   * Stores the title, the hint and the switch of a collectible set of the active world (MAP-40 – MAP-42), kept by its
   * id. An empty title is the package's label, an empty hint none. The audit entry names the set id and the switch,
   * not the texts.
   */
  setCollectibleSettings(setId: string, input: CollectibleSetSettingsRequest, actor: Actor): void {
    const active = this.active();
    if (active === undefined) throw new WorldObjectError("no_world", "no world is imported");
    if (!this.#setsOf(active).some((set) => set.id === setId)) {
      throw new WorldObjectError("object_not_found", `the world has no collectible set ${setId}`);
    }
    const values = {
      title: input.title === "" ? null : input.title,
      hint: input.hint === "" ? null : input.hint,
      shown: input.shown,
      updatedAt: this.#now(),
    };
    this.#database.db.transaction((tx) => {
      tx.insert(collectibleSetSettings)
        .values({ eventId: this.#event.eventId, setId, ...values })
        .onConflictDoUpdate({
          target: [collectibleSetSettings.eventId, collectibleSetSettings.setId],
          set: values,
        })
        .run();
      this.#event.audit(actor, "collectible-set.settings", { set: setId, shown: input.shown }, tx);
    });
  }

  /** The sets `collectibles.json` of an import declares, read once per import (its files never change). */
  #declaredSetsOf(world: StoredWorld): { id: string; label: string; icon: string }[] {
    const cached = this.#declaredSetsCache.get(world.importId);
    if (cached !== undefined) return cached;
    let declared: { id: string; label: string; icon: string }[] = [];
    try {
      const raw = JSON.parse(
        readFileSync(join(this.directory, world.importId, WORLD_COLLECTIBLES_FILE), "utf8"),
      ) as unknown;
      const parsed = worldCollectiblesSchema.safeParse(raw);
      if (parsed.success) declared = parsed.data.sets;
    } catch {
      // A package without the file has no sets; an item that names a set is then listed by its id.
    }
    this.#declaredSetsCache.set(world.importId, declared);
    return declared;
  }

  /**
   * The guests with at least one find, and how many items of each set they found (MAP-26), the guest with the most
   * finds first. Finds of items that are no longer in the active world are not counted.
   */
  adminCollectibles(): WorldCollectiblesAdmin {
    const active = this.active();
    if (active === undefined) return { sets: [], guests: [] };
    const sets = this.#setsOf(active);
    const logIcons = discoveryIconAddresses(this.#database.db, this.#event.eventId, "set");
    const setOf = new Map<string, string>();
    for (const map of this.#objectsOf(active)) {
      for (const item of map.collectibles) setOf.set(`${map.id}/${item.name}`, item.set);
    }
    const rows = this.#database.db
      .select({
        userId: worldCollectibleFinds.userId,
        mapId: worldCollectibleFinds.mapId,
        objectName: worldCollectibleFinds.objectName,
        displayName: users.displayName,
      })
      .from(worldCollectibleFinds)
      .innerJoin(users, eq(users.id, worldCollectibleFinds.userId))
      .where(eq(worldCollectibleFinds.eventId, this.#event.eventId))
      .all();
    const guests = new Map<number, WorldCollectiblesAdmin["guests"][number]>();
    for (const row of rows) {
      const set = setOf.get(`${row.mapId}/${row.objectName}`);
      if (set === undefined) continue;
      const guest = guests.get(row.userId) ?? {
        userId: row.userId,
        displayName: row.displayName,
        found: {},
      };
      guest.found[set] = (guest.found[set] ?? 0) + 1;
      guests.set(row.userId, guest);
    }
    const sum = (guest: { found: Record<string, number> }): number =>
      Object.values(guest.found).reduce((a, b) => a + b, 0);
    return {
      sets: sets.map((set) => ({
        id: set.id,
        label: set.label,
        packageLabel: set.packageLabel,
        title: set.title,
        hint: set.hint,
        shown: set.shown,
        total: set.items.length,
        icon: set.icon === null ? null : this.#fileAddress(active, set.icon),
        logIcon: logIcons.get(set.id) ?? null,
      })),
      guests: [...guests.values()].sort(
        (a, b) => sum(b) - sum(a) || a.displayName.localeCompare(b.displayName),
      ),
    };
  }

  /**
   * Resets a guest's finds of one set (MAP-26): the items are in the world again for this guest. Finds of items that
   * are no longer in the world go with it. The audit entry names the guest's account id and the set only.
   */
  resetCollectibles(userId: number, setId: string, actor: Actor): void {
    const active = this.active();
    if (active === undefined) throw new WorldObjectError("no_world", "no world is imported");
    const set = this.#setsOf(active).find((candidate) => candidate.id === setId);
    if (set === undefined) {
      throw new WorldObjectError("object_not_found", `the world has no collectible set ${setId}`);
    }
    const items = new Set(set.items);
    this.#database.db.transaction((tx) => {
      // A reset of a guest that does not exist changes nothing and leaves no audit entry (as QuestService.reset).
      const member = tx
        .select({ userId: memberships.userId })
        .from(memberships)
        .where(and(eq(memberships.eventId, this.#event.eventId), eq(memberships.userId, userId)))
        .get();
      if (member === undefined)
        throw new WorldObjectError("user_not_found", "there is no such guest");
      const rows = tx
        .select()
        .from(worldCollectibleFinds)
        .where(
          and(
            eq(worldCollectibleFinds.eventId, this.#event.eventId),
            eq(worldCollectibleFinds.userId, userId),
          ),
        )
        .all()
        // The finds stored with the set, also of items the world no longer has, and the finds of the set's items now
        // (a find stored before story 6.2j has no set).
        .filter((row) => row.setId === setId || items.has(`${row.mapId}/${row.objectName}`));
      for (const row of rows) {
        tx.delete(worldCollectibleFinds)
          .where(
            and(
              eq(worldCollectibleFinds.eventId, row.eventId),
              eq(worldCollectibleFinds.userId, row.userId),
              eq(worldCollectibleFinds.mapId, row.mapId),
              eq(worldCollectibleFinds.objectName, row.objectName),
            ),
          )
          .run();
      }
      // The achievement linked to the set is locked again (ACH-03); a set without one has nothing to lock.
      const linked = this.#linkedTo(setId, tx);
      if (linked !== undefined) {
        tx.delete(achievementUnlocks)
          .where(
            and(
              eq(achievementUnlocks.eventId, this.#event.eventId),
              eq(achievementUnlocks.userId, userId),
              eq(achievementUnlocks.achievementId, linked),
            ),
          )
          .run();
      }
      this.#event.audit(actor, "world.collectibles_reset", { user: userId, set: setId }, tx);
    });
  }

  /** The objects, NPCs and portals of the world whose indicator and label the admin turned off. */
  #hiddenIndicators(world: StoredWorld): { map: string; object: string }[] {
    const existing = new Set(
      this.#objectsOf(world).flatMap((map) => [
        ...map.clickables.map((item) => `${map.id}/${item.name}`),
        ...map.npcs.map((item) => `${map.id}/${item.name}`),
        ...map.portals.map((item) => `${map.id}/${item.name}`),
      ]),
    );
    const rows = this.#database.db
      .select()
      .from(worldHiddenIndicators)
      .where(eq(worldHiddenIndicators.eventId, this.#event.eventId))
      .all()
      .filter((row) => existing.has(`${row.mapId}/${row.objectName}`));
    return rows.map((row) => ({ map: row.mapId, object: row.objectName }));
  }

  /** The figure names of the dialogues by their ids: they name the objects and NPCs that show one (GAME-40). */
  #dialogueNames(): { id: string; name: string }[] {
    return this.#database.db
      .select({ id: dialogues.id, name: dialogues.npcName })
      .from(dialogues)
      .where(eq(dialogues.eventId, this.#event.eventId))
      .all()
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  /**
   * The greetings of the clickable objects whose effective action (the admin's assignment, else the Tiled preset) is a
   * dialogue with a greeting: the text of the speech bubble over the object (GAME-37, CNT-09). The NPCs have theirs in
   * `npcs`.
   */
  #publicGreetings(world: StoredWorld): { map: string; object: string; greeting: string }[] {
    const actions = new Map(
      this.#storedOverrides().map((item) => [`${item.map}/${item.object}`, item.action]),
    );
    const greetings = new Map(
      this.#database.db
        .select({ id: dialogues.id, greeting: dialogues.greeting })
        .from(dialogues)
        .where(eq(dialogues.eventId, this.#event.eventId))
        .all()
        .flatMap((row) =>
          row.greeting === null || row.greeting === "" ? [] : [[row.id, row.greeting] as const],
        ),
    );
    return this.#objectsOf(world).flatMap((map) =>
      map.clickables.flatMap((clickable) => {
        const action = actions.get(`${map.id}/${clickable.name}`) ?? clickable.preset;
        const greeting = action?.kind === "dialog" ? greetings.get(action.dialogId) : undefined;
        return greeting === undefined ? [] : [{ map: map.id, object: clickable.name, greeting }];
      }),
    );
  }

  /**
   * What the game needs of the NPCs (GAME-37, CNT-09): of every NPC whose effective action (the admin's assignment, else
   * the Tiled preset) is a dialogue, the figure name, the greeting for its speech bubble (none when the greeting is
   * empty) and the portrait (CNT-08). An NPC with another action, or none, is not listed.
   */
  #publicNpcs(world: StoredWorld, quest: NpcDialogues = new Map()): PublicNpc[] {
    const actions = new Map(
      this.#storedOverrides().map((item) => [`${item.map}/${item.object}`, item.action]),
    );
    const rows = this.#dialogueRows();
    return this.#objectsOf(world).flatMap((map) =>
      map.npcs.flatMap((npc) => {
        const key = `${map.id}/${npc.name}`;
        const dialogId = quest.get(key);
        // A dialogue of a quest replaces the NPC's own action for this guest (QST-04).
        const action =
          dialogId === undefined
            ? (actions.get(key) ?? npc.preset)
            : { kind: "dialog" as const, dialogId };
        const texts = publicNpcOf(rows, map.id, npc.name, action);
        return texts === undefined ? [] : [texts];
      }),
    );
  }

  /** The dialogues of the event by id, with what the game needs of an NPC that shows one (CNT-09, CNT-08). */
  #dialogueRows(): Map<string, DialogueRow> {
    return new Map(
      this.#database.db
        .select({
          id: dialogues.id,
          name: dialogues.npcName,
          greeting: dialogues.greeting,
          portraitId: portraits.id,
          portraitVersion: portraits.updatedAt,
        })
        .from(dialogues)
        .leftJoin(portraits, eq(portraits.id, dialogues.portraitId))
        .where(eq(dialogues.eventId, this.#event.eventId))
        .all()
        .map((row) => [
          row.id,
          {
            id: row.id,
            name: row.name,
            greeting: row.greeting,
            portrait:
              row.portraitId === null || row.portraitVersion === null
                ? null
                : { id: row.portraitId, version: row.portraitVersion },
          },
        ]),
    );
  }

  /** The maps of a stored world with their objects, read from its files. */
  #objectsOf(world: StoredWorld): MapObjects[] {
    const cached = this.#objectCache.get(world.importId);
    if (cached !== undefined) return cached;
    const maps = new Map<string, Buffer>();
    for (const map of world.maps) {
      try {
        maps.set(
          map.id,
          readFileSync(join(this.directory, world.importId, "maps", `${map.id}.json`)),
        );
      } catch {
        // A map file that is gone has no objects; the world is not served either.
      }
    }
    const objects = packageObjects(maps);
    this.#objectCache.set(world.importId, objects);
    return objects;
  }

  /** Runs one import or rollback after the ones started before it; a failure does not stop the queue. */
  #exclusive<T>(work: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(work);
    this.#queue = run.catch(() => undefined);
    return run;
  }

  /** The assignments of the admin for objects that exist in the world; the others wait for their object. */
  #overridesOf(world: StoredWorld, quest: NpcDialogues = new Map()): WorldActionOverride[] {
    const existing = new Set(
      this.#objectsOf(world).flatMap((map) => [
        ...map.clickables.map((clickable) => `${map.id}/${clickable.name}`),
        ...map.npcs.map((npc) => `${map.id}/${npc.name}`),
      ]),
    );
    // The dialogue a quest makes an NPC show replaces the NPC's own assignment for this guest (QST-04).
    const fromQuest = this.#objectsOf(world).flatMap((map) =>
      map.npcs.flatMap((npc) => {
        const dialogId = quest.get(`${map.id}/${npc.name}`);
        return dialogId === undefined
          ? []
          : [{ map: map.id, object: npc.name, action: { kind: "dialog", dialogId } as const }];
      }),
    );
    const taken = new Set(fromQuest.map((item) => `${item.map}/${item.object}`));
    return [
      ...this.#storedOverrides().filter(
        (item) =>
          existing.has(`${item.map}/${item.object}`) && !taken.has(`${item.map}/${item.object}`),
      ),
      ...fromQuest,
    ];
  }

  #storedOverrides(): WorldActionOverride[] {
    return this.#database.db
      .select()
      .from(worldObjectActions)
      .where(eq(worldObjectActions.eventId, this.#event.eventId))
      .all()
      .flatMap((row) => {
        const action = worldActionSchema.safeParse(JSON.parse(row.action));
        return action.success
          ? [{ map: row.mapId, object: row.objectName, action: action.data }]
          : [];
      });
  }

  /** The pages, content pages, dialogues and minigames an action can point to. */
  #targets(): {
    pages: string[];
    dialogues: string[];
    minigames: { id: string; name: string }[];
  } {
    const installation = this.#installation();
    const slugs = [...installation.pageSlugs].sort();
    const minigameRows = this.#database.db
      .select({ id: minigames.id, manifest: minigames.manifest })
      .from(minigames)
      .where(eq(minigames.eventId, this.#event.eventId))
      .all();
    return {
      pages: [...WORLD_BUILTIN_PAGES, ...slugs.map((slug) => `p/${slug}`)],
      dialogues: [...installation.dialogueIds].sort(),
      minigames: minigameRows
        .map((row) => ({
          id: row.id,
          name: (JSON.parse(row.manifest) as { name: string }).name,
        }))
        .sort((a, b) => a.id.localeCompare(b.id)),
    };
  }

  /**
   * The objects and NPCs of the active world that name each minigame in their effective action, the admin's
   * assignment or else the preset (MG-17). Keyed by the minigame's id.
   */
  minigameUsage(): Map<string, MinigameUsage[]> {
    const usage = new Map<string, MinigameUsage[]>();
    const active = this.active();
    if (active === undefined) return usage;
    const overrides = new Map(
      this.#storedOverrides().map((item) => [`${item.map}/${item.object}`, item.action]),
    );
    for (const map of this.#objectsOf(active)) {
      const entries = [
        ...map.clickables.map((item) => ({ item, kind: "object" as const })),
        ...map.npcs.map((item) => ({ item, kind: "npc" as const })),
      ];
      for (const { item, kind } of entries) {
        const action = overrides.get(`${map.id}/${item.name}`) ?? item.preset;
        if (action?.kind !== "minigame") continue;
        const list = usage.get(action.minigameId) ?? [];
        list.push({
          map: map.id,
          object: item.name,
          kind,
          ...(item.label === undefined ? {} : { label: item.label }),
        });
        usage.set(action.minigameId, list);
      }
    }
    return usage;
  }

  /** The clickable objects and portals of every map, with the presets and the assignments (MAP-15). */
  objects(): WorldObjects {
    const active = this.active();
    const targets = this.#targets();
    if (active === undefined) return { startMap: "", maps: [], ...targets };
    const overrides = new Map(
      this.#storedOverrides().map((item) => [`${item.map}/${item.object}`, item.action]),
    );
    const hidden = new Set(
      this.#hiddenIndicators(active).map((item) => `${item.map}/${item.object}`),
    );
    const missing = (action: WorldObjectAction | undefined): boolean => {
      if (action === undefined) return false;
      if (action.kind === "page") return !targets.pages.includes(action.page);
      if (action.kind === "dialog") return !targets.dialogues.includes(action.dialogId);
      if (action.kind === "minigame") {
        return !targets.minigames.some((game) => game.id === action.minigameId);
      }
      return false;
    };
    return {
      startMap: active.startMap,
      maps: this.#objectsOf(active).map((map) => ({
        id: map.id,
        ...(map.name === undefined ? {} : { name: map.name }),
        clickables: map.clickables.map((clickable) => {
          const override = overrides.get(`${map.id}/${clickable.name}`);
          return {
            name: clickable.name,
            ...(clickable.label === undefined ? {} : { label: clickable.label }),
            hidden: clickable.hidden,
            ...(clickable.preset === undefined ? {} : { preset: clickable.preset }),
            ...(override === undefined ? {} : { override }),
            missing: missing(override ?? clickable.preset),
            showIndicator: !hidden.has(`${map.id}/${clickable.name}`),
          };
        }),
        npcs: map.npcs.map((npc) => {
          const key = `${map.id}/${npc.name}`;
          const override = overrides.get(key);
          return {
            name: npc.name,
            ...(npc.label === undefined ? {} : { label: npc.label }),
            ...(npc.preset === undefined ? {} : { preset: npc.preset }),
            ...(override === undefined ? {} : { override }),
            missing: missing(override ?? npc.preset),
            showIndicator: !hidden.has(key),
          };
        }),
        portals: map.portals.map((portal) => ({
          ...portal,
          showIndicator: !hidden.has(`${map.id}/${portal.name}`),
        })),
      })),
      ...targets,
    };
  }

  /**
   * Assigns an action to a clickable object of the active world, or returns it to its preset with `null`
   * (MAP-15). Live at once: the next load of the world reads it. The audit entry names ids only.
   */
  setAction(
    mapId: string,
    objectName: string,
    action: WorldObjectAction | null,
    actor: Actor,
  ): void {
    const active = this.active();
    if (active === undefined) throw new WorldObjectError("no_world", "no world is imported");
    const exists = this.#objectsOf(active).some(
      (map) =>
        map.id === mapId &&
        (map.clickables.some((item) => item.name === objectName) ||
          map.npcs.some((item) => item.name === objectName)),
    );
    if (!exists) {
      throw new WorldObjectError(
        "object_not_found",
        `the map ${mapId} has no clickable object or NPC ${objectName}`,
      );
    }
    if (action !== null) {
      const targets = this.#targets();
      const known =
        action.kind === "page"
          ? targets.pages.includes(action.page)
          : action.kind === "dialog"
            ? targets.dialogues.includes(action.dialogId)
            : action.kind === "minigame"
              ? targets.minigames.some((game) => game.id === action.minigameId)
              : true;
      if (!known)
        throw new WorldObjectError("target_not_found", "the target of the action does not exist");
    }
    const key = and(
      eq(worldObjectActions.eventId, this.#event.eventId),
      eq(worldObjectActions.mapId, mapId),
      eq(worldObjectActions.objectName, objectName),
    );
    this.#database.db.transaction((tx) => {
      tx.delete(worldObjectActions).where(key).run();
      if (action !== null) {
        tx.insert(worldObjectActions)
          .values({
            eventId: this.#event.eventId,
            mapId,
            objectName,
            action: JSON.stringify(action),
          })
          .run();
      }
      this.#event.audit(actor, "world.action", { map: mapId, object: objectName }, tx);
    });
  }

  /**
   * Turns the edge indicator and the label of a clickable object, an NPC or a portal of the active world on or off (GAME-26,
   * GAME-41). Live at once. The audit entry names the map and the object only.
   */
  setIndicator(mapId: string, objectName: string, show: boolean, actor: Actor): void {
    const active = this.active();
    if (active === undefined) throw new WorldObjectError("no_world", "no world is imported");
    const exists = this.#objectsOf(active).some(
      (map) =>
        map.id === mapId &&
        (map.clickables.some((item) => item.name === objectName) ||
          map.npcs.some((item) => item.name === objectName) ||
          map.portals.some((item) => item.name === objectName)),
    );
    if (!exists) {
      throw new WorldObjectError(
        "object_not_found",
        `the map ${mapId} has no clickable object, NPC or portal ${objectName}`,
      );
    }
    const key = and(
      eq(worldHiddenIndicators.eventId, this.#event.eventId),
      eq(worldHiddenIndicators.mapId, mapId),
      eq(worldHiddenIndicators.objectName, objectName),
    );
    this.#database.db.transaction((tx) => {
      tx.delete(worldHiddenIndicators).where(key).run();
      if (!show) {
        tx.insert(worldHiddenIndicators)
          .values({ eventId: this.#event.eventId, mapId, objectName })
          .run();
      }
      this.#event.audit(actor, "world.indicator", { map: mapId, object: objectName }, tx);
    });
  }

  /** The folder of the active world's door scene (`door/` of the package), when it has one. */
  doorDirectory(): string | undefined {
    const active = this.active();
    if (!active?.hasDoor) return undefined;
    return join(this.directory, active.importId, "door");
  }

  /**
   * One file of the active or the previous world (a rolled-back world keeps its address). Only maps,
   * tileset images and avatar sprites are served; anything else is not there.
   */
  file(importId: string, path: string): Buffer | undefined {
    if (!SERVED_FILE.test(path) || !isSafePath(path)) return undefined;
    const known = [this.active(), this.#role("previous")].some(
      (item) => item?.importId === importId,
    );
    if (!known) return undefined;
    // Last guard: the resolved file must lie inside the world's folder, whatever the path encodes.
    const root = resolve(this.directory, importId);
    const full = resolve(root, path);
    if (!full.startsWith(root + sep)) return undefined;
    try {
      return readFileSync(full);
    } catch {
      return undefined;
    }
  }

  /** The names the installation has, for the warnings of an import (MAP-08). */
  #installation(): InstallationNames {
    const pages = this.#database.db
      .select({ slug: contentPages.slug })
      .from(contentPages)
      .where(eq(contentPages.eventId, this.#event.eventId))
      .all();
    const dialogueRows = this.#database.db
      .select({ id: dialogues.id })
      .from(dialogues)
      .where(eq(dialogues.eventId, this.#event.eventId))
      .all();
    const minigameRows = this.#database.db
      .select({ id: minigames.id })
      .from(minigames)
      .where(eq(minigames.eventId, this.#event.eventId))
      .all();
    return {
      pageSlugs: new Set(pages.map((page) => page.slug)),
      dialogueIds: new Set(dialogueRows.map((row) => row.id)),
      minigameIds: new Set(minigameRows.map((row) => row.id)),
    };
  }

  /** The maps of a package by their ids, as their bytes. */
  static #mapBytes(files: WorldPackage["files"]): Map<string, Buffer> {
    const maps = new Map<string, Buffer>();
    for (const [path, bytes] of files) {
      if (path.startsWith("maps/") && path.endsWith(".json")) {
        maps.set(path.slice("maps/".length, -".json".length), bytes);
      }
    }
    return maps;
  }

  /**
   * Imports a package as a whole (MAP-04, MAP-06, MAP-16). Throws `WorldRefused` with every finding when
   * the package is not valid; then nothing has changed.
   */
  /** Imports a world package as the active world; imports and rollbacks run one at a time (MAP-09). */
  importPackage(archive: Buffer, actor: Actor): Promise<StoredWorld> {
    return this.#exclusive(() => this.#importPackage(archive, actor));
  }

  async #importPackage(archive: Buffer, actor: Actor): Promise<StoredWorld> {
    const check = checkWorldPackage(archive);
    if (!check.ok) throw new WorldRefused(check.findings);
    const { package: worldPackage } = check;
    const mapBytes = WorldService.#mapBytes(worldPackage.files);
    // An assignment follows its object by the map's id and the object's name. One whose object the package lacks
    // stays: it is listed as unmatched, and it applies again after a rollback or when the object returns (MAP-15).
    const existing = new Set(
      packageObjects(mapBytes).flatMap((map) =>
        map.clickables.map((clickable) => `${map.id}/${clickable.name}`),
      ),
    );
    const unmatched = this.#storedOverrides().filter(
      (item) => !existing.has(`${item.map}/${item.object}`),
    );
    const warnings = [
      ...check.findings,
      ...presetWarnings(mapBytes, this.#installation()),
      ...unmatched.map((item) =>
        warningFinding(
          `maps/${item.map}.json`,
          "action_unmatched",
          "the object no longer exists; its assigned action is kept and applies again if the object returns",
          item.object,
        ),
      ),
    ];

    const summaries = mapSummaries(worldPackage.files);
    // The atlases are derived files of the import (MAP-30), built before anything is written: a failed build fails
    // the import like a failed write, and the world never becomes active without them. A picture whose header passed
    // the validator but whose pixels cannot be decoded refuses the package with a finding that names it (story 6.2n).
    let atlases: Map<string, Buffer>;
    try {
      atlases = await buildAtlases({
        figures: worldPackage.figures,
        mapIds: summaries.map((map) => map.id),
        read: (path) => worldPackage.files.get(path),
        flyers: [...flyerFolders(worldPackage.files.keys()).keys()].sort(),
      });
    } catch (error) {
      if (error instanceof AtlasPictureError) throw new WorldRefused([error.finding()]);
      throw error;
    }
    const importId = randomUUID();
    const staging = join(this.directory, `staging-${importId}`);
    const target = join(this.directory, importId);
    const importedAt = this.#now();
    try {
      await mkdir(staging, { recursive: true });
      for (const [path, data] of [...worldPackage.files, ...atlases]) {
        await mkdir(dirname(join(staging, path)), { recursive: true });
        await writeFile(join(staging, path), data);
      }
      await rename(staging, target);
    } catch (error) {
      await rm(staging, { recursive: true, force: true });
      await rm(target, { recursive: true, force: true });
      throw error;
    }
    let removed: string | undefined;
    try {
      removed = this.#database.db.transaction((tx) => {
        const scope = eq(worldPackages.eventId, this.#event.eventId);
        // The folder to remove is the one of the row this transaction deletes, read inside it.
        const dropping = tx
          .select({ importId: worldPackages.importId })
          .from(worldPackages)
          .where(and(scope, eq(worldPackages.role, "previous")))
          .get();
        // The world before the previous one goes; the active world becomes the previous one.
        tx.delete(worldPackages)
          .where(and(scope, eq(worldPackages.role, "previous")))
          .run();
        tx.update(worldPackages)
          .set({ role: "previous" })
          .where(and(scope, eq(worldPackages.role, "active")))
          .run();
        tx.insert(worldPackages)
          .values({
            importId,
            eventId: this.#event.eventId,
            role: "active",
            name: worldPackage.manifest.name,
            formatVersion: worldPackage.manifest.formatVersion,
            startMap: worldPackage.manifest.startMap,
            tileWidth: worldPackage.manifest.tileWidth,
            tileHeight: worldPackage.manifest.tileHeight,
            importedAt,
            maps: JSON.stringify(summaries),
            avatar: JSON.stringify(worldPackage.figures),
            hasDoor: worldPackage.door !== undefined,
            warnings: JSON.stringify(warnings),
          })
          .run();
        // The first import switches guest access on; after that the admin decides, and a new import keeps it (MAP-19).
        tx.insert(eventSettings)
          .values({ eventId: this.#event.eventId, name: GUEST_ACCESS_SETTING, value: true })
          .onConflictDoNothing()
          .run();
        this.#event.audit(actor, "world.import", {}, tx);
        return dropping?.importId;
      });
    } catch (error) {
      // Nothing was committed: the new files go, and the active world stays as it was.
      await rm(staging, { recursive: true, force: true });
      await rm(target, { recursive: true, force: true });
      throw error;
    }
    // The world before the previous one is no longer read. A failure to remove its folder leaves the
    // folder behind; it does not undo or report the import, which has been committed.
    if (removed !== undefined) {
      this.#objectCache.delete(removed);
      this.#declaredSetsCache.delete(removed);
      await rm(join(this.directory, removed), { recursive: true, force: true }).catch(
        () => undefined,
      );
    }
    return {
      importId,
      name: worldPackage.manifest.name,
      formatVersion: worldPackage.manifest.formatVersion,
      startMap: worldPackage.manifest.startMap,
      tileWidth: worldPackage.manifest.tileWidth,
      tileHeight: worldPackage.manifest.tileHeight,
      importedAt,
      maps: summaries,
      figures: worldPackage.figures,
      hasDoor: worldPackage.door !== undefined,
      warnings,
    };
  }

  /**
   * Builds the atlases of the active and the previous world when they have none (imports made before story 6.2k,
   * MAP-30); the server calls it when it starts, before it answers requests. A world whose atlases exist is left as it
   * is. Answers the import ids it built for, and those whose build failed, with the error.
   */
  ensureAtlases(): Promise<{ built: string[]; failed: { importId: string; error: unknown }[] }> {
    return this.#exclusive(async () => {
      const built: string[] = [];
      const failed: { importId: string; error: unknown }[] = [];
      for (const world of [this.active(), this.#role("previous")]) {
        if (world === undefined) continue;
        try {
          if (await this.#buildAtlasesOf(world)) built.push(world.importId);
        } catch (error) {
          failed.push({ importId: world.importId, error });
        }
      }
      return { built, failed };
    });
  }

  /**
   * Builds the atlases of the active or previous world whose index is missing, when a request asks for it (decided
   * 2026-12-01, story 6.2n): a build that failed at the start heals without a restart. One build at a time (the
   * imports' queue); after a failure, the next try waits a minute. Answers whether the index exists now.
   */
  repairAtlases(importId: string): Promise<boolean> {
    if (this.#hasAtlases(importId)) return Promise.resolve(true);
    const failedAt = this.#atlasFailedAt.get(importId);
    if (failedAt !== undefined && this.#now().getTime() - failedAt < ATLAS_RETRY_MS) {
      return Promise.resolve(false);
    }
    return this.#exclusive(async () => {
      const world = [this.active(), this.#role("previous")].find(
        (item) => item?.importId === importId,
      );
      if (world === undefined) return false;
      try {
        await this.#buildAtlasesOf(world);
        this.#atlasFailedAt.delete(importId);
        return true;
      } catch {
        this.#atlasFailedAt.set(importId, this.#now().getTime());
        return false;
      }
    });
  }

  /** Whether an import has the atlas index of the current layout (MAP-30). */
  #hasAtlases(importId: string): boolean {
    return existsSync(join(this.directory, importId, WORLD_ATLAS_INDEX));
  }

  /** Builds the atlases of a stored world that has none; answers whether it built. */
  #buildAtlasesOf(world: StoredWorld): Promise<boolean> {
    const folder = join(this.directory, world.importId);
    return ensureAtlases(
      folder,
      world.figures,
      world.maps.map((map) => map.id),
    );
  }

  /** Makes the previous world the active one again; the active one becomes the previous (MAP-09). */
  rollback(actor: Actor): Promise<void> {
    return this.#exclusive(() => {
      this.#database.db.transaction((tx) => {
        const scope = eq(worldPackages.eventId, this.#event.eventId);
        const rows = tx.select().from(worldPackages).where(scope).all();
        const active = rows.find((row) => row.role === "active");
        const previous = rows.find((row) => row.role === "previous");
        if (active === undefined || previous === undefined) throw new NoPreviousWorld();
        // Both rows are replaced: the roles are unique per event, so they are swapped by rewriting them.
        tx.delete(worldPackages).where(scope).run();
        tx.insert(worldPackages)
          .values({ ...previous, role: "active" })
          .run();
        tx.insert(worldPackages)
          .values({ ...active, role: "previous" })
          .run();
        this.#event.audit(actor, "world.rollback", {}, tx);
      });
      return Promise.resolve();
    });
  }
}
