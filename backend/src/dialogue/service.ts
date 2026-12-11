// The dialogues of the game world (sw-architecture.md 6.2, 14.4; CNT-02, CNT-03, CNT-08, CNT-09): the admin edits them in
// Erlebniswelt › Dialoge; a clickable object or an NPC with the action `dialog` shows one, and the portrait is picked
// from the library of Erlebniswelt › Porträts (CNT-11). The id (the Kennung, CNT-12) is entered by the admin, with a
// suggestion made from the figure's name; a changed one follows into the assignments and the quest stages, while the
// Tiled presets that name the old one point to a missing dialogue (MAP-08). A dialogue in use cannot be deleted. Every change and its audit entry (ids only) run in one transaction.
import { and, eq } from "drizzle-orm";
import type {
  DialogueDetail,
  DialogueGuest,
  DialogueRequest,
  DialogueSummary,
  DialogueUse,
} from "@zappaloo/shared";
import {
  dialogues,
  portraits,
  questStageDialogues,
  worldObjectActions,
} from "../database/schema.ts";
import type { Database } from "../database/database.ts";
import type { Actor, EventService } from "../event/service.ts";
import type { WorldService } from "../world/service.ts";
import { questDialogueUses } from "../world/quest-service.ts";
import { newDialogueId } from "./id.ts";

export class DialogueError extends Error {
  readonly code:
    "dialogue_not_found" | "dialogue_in_use" | "dialogue_id_taken" | "portrait_not_found";
  /** For `dialogue_in_use`: the objects and the quest stages that show the dialogue. */
  readonly used: DialogueUse[];

  constructor(code: DialogueError["code"], message: string, used: DialogueUse[] = []) {
    super(message);
    this.name = "DialogueError";
    this.code = code;
    this.used = used;
  }
}

type Row = typeof dialogues.$inferSelect;

const linesOf = (row: Row): string[] => JSON.parse(row.lines) as string[];

export class DialogueService {
  readonly #database: Database;
  readonly #event: EventService;
  readonly #world: WorldService;

  constructor(database: Database, event: EventService, world: WorldService) {
    this.#database = database;
    this.#event = event;
    this.#world = world;
  }

  #row(id: string): Row | undefined {
    return this.#database.db
      .select()
      .from(dialogues)
      .where(and(eq(dialogues.eventId, this.#event.eventId), eq(dialogues.id, id)))
      .get();
  }

  #require(id: string): Row {
    const row = this.#row(id);
    if (row === undefined)
      throw new DialogueError("dialogue_not_found", "there is no such dialogue");
    return row;
  }

  /**
   * The objects whose effective action (the admin's assignment, else the Tiled preset) shows the dialogue, then the NPCs
   * of quest stages that show it (QST-04), in the quests' order.
   */
  usedBy(id: string): DialogueUse[] {
    const used: DialogueUse[] = [];
    const maps = this.#world.objects().maps;
    for (const map of maps) {
      for (const clickable of map.clickables) {
        const action = clickable.override ?? clickable.preset;
        if (action?.kind === "dialog" && action.dialogId === id) {
          used.push({
            map: map.id,
            mapName: map.name ?? null,
            object: clickable.name,
            label: clickable.label ?? null,
          });
        }
      }
    }
    for (const use of questDialogueUses(this.#database.db, this.#event.eventId, id)) {
      const map = maps.find((candidate) => candidate.id === use.map);
      used.push({
        map: use.map,
        mapName: map?.name ?? null,
        object: use.object,
        label: map?.npcs.find((npc) => npc.name === use.object)?.label ?? null,
        quest: {
          id: use.quest,
          title: use.title,
          stage: use.stage,
          stages: use.stages,
          stageName: use.stageName,
        },
      });
    }
    return used;
  }

  /** The portrait of the event by id, or undefined. */
  #portrait(id: number | null): typeof portraits.$inferSelect | undefined {
    if (id === null) return undefined;
    return this.#database.db
      .select()
      .from(portraits)
      .where(and(eq(portraits.eventId, this.#event.eventId), eq(portraits.id, id)))
      .get();
  }

  /** A portrait a request names must exist in the library (CNT-11). */
  #checkPortrait(id: number | null): void {
    if (id !== null && this.#portrait(id) === undefined) {
      throw new DialogueError("portrait_not_found", "there is no such portrait");
    }
  }

  /** All dialogues by id, with the objects that show them. */
  list(): DialogueSummary[] {
    return this.#database.db
      .select()
      .from(dialogues)
      .where(eq(dialogues.eventId, this.#event.eventId))
      .all()
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((row) => ({
        id: row.id,
        npcName: row.npcName,
        greeting: row.greeting ?? "",
        lines: linesOf(row).length,
        portrait: this.#summaryPortrait(row),
        usedBy: this.usedBy(row.id),
      }));
  }

  #summaryPortrait(row: Row): DialogueSummary["portrait"] {
    const portrait = this.#portrait(row.portraitId);
    return portrait === undefined ? null : { id: portrait.id, name: portrait.name };
  }

  #detail(row: Row): DialogueDetail {
    return {
      id: row.id,
      npcName: row.npcName,
      greeting: row.greeting ?? "",
      lines: linesOf(row),
      portraitId: this.#portrait(row.portraitId)?.id ?? null,
      usedBy: this.usedBy(row.id),
    };
  }

  get(id: string): DialogueDetail {
    return this.#detail(this.#require(id));
  }

  /** Creates a dialogue; its Kennung is the one asked for, else made from the figure's name (CNT-09, CNT-12). */
  create(request: DialogueRequest, actor: Actor): DialogueDetail {
    const eventId = this.#event.eventId;
    this.#checkPortrait(request.portraitId);
    const id =
      request.id ??
      newDialogueId(request.npcName, (candidate) => this.#row(candidate) !== undefined);
    if (request.id !== undefined && this.#row(id) !== undefined) {
      throw new DialogueError("dialogue_id_taken", "this Kennung is taken");
    }
    this.#database.db.transaction((tx) => {
      tx.insert(dialogues)
        .values({
          eventId,
          id,
          npcName: request.npcName,
          greeting: request.greeting === "" ? null : request.greeting,
          lines: JSON.stringify(request.lines),
          portraitId: request.portraitId,
          updatedAt: new Date(),
        })
        .run();
      this.#event.audit(
        actor,
        "dialogue.create",
        { dialogue: id, portrait: request.portraitId },
        tx,
      );
    });
    return this.get(id);
  }

  /**
   * Changes a dialogue. A different `request.id` renames it (CNT-12): the admin's assignments and the quest stages that
   * name it follow in the same transaction (nothing else refers to it: the welcome flag is on the row, talks and finds
   * are kept by object), the audit entry names the old Kennung; a Tiled preset that names it points to nothing after.
   */
  update(id: string, request: DialogueRequest, actor: Actor): DialogueDetail {
    const eventId = this.#event.eventId;
    this.#require(id);
    this.#checkPortrait(request.portraitId);
    const next = request.id ?? id;
    if (next !== id && this.#row(next) !== undefined) {
      throw new DialogueError("dialogue_id_taken", "this Kennung is taken");
    }
    this.#database.db.transaction((tx) => {
      if (next !== id) {
        for (const row of tx
          .select()
          .from(worldObjectActions)
          .where(eq(worldObjectActions.eventId, eventId))
          .all()) {
          const action = JSON.parse(row.action) as { kind?: string; dialogId?: string };
          if (action.kind !== "dialog" || action.dialogId !== id) continue;
          tx.update(worldObjectActions)
            .set({ action: JSON.stringify({ ...action, dialogId: next }) })
            .where(
              and(
                eq(worldObjectActions.eventId, eventId),
                eq(worldObjectActions.mapId, row.mapId),
                eq(worldObjectActions.objectName, row.objectName),
              ),
            )
            .run();
        }
        tx.update(questStageDialogues)
          .set({ dialogueId: next })
          .where(
            and(eq(questStageDialogues.eventId, eventId), eq(questStageDialogues.dialogueId, id)),
          )
          .run();
      }
      tx.update(dialogues)
        .set({
          id: next,
          npcName: request.npcName,
          greeting: request.greeting === "" ? null : request.greeting,
          lines: JSON.stringify(request.lines),
          portraitId: request.portraitId,
          updatedAt: new Date(),
        })
        .where(and(eq(dialogues.eventId, eventId), eq(dialogues.id, id)))
        .run();
      this.#event.audit(
        actor,
        "dialogue.update",
        {
          dialogue: next,
          portrait: request.portraitId,
          ...(next === id ? {} : { previous: id }),
        },
        tx,
      );
    });
    return this.get(next);
  }

  /** Deletes a dialogue that no object shows; the error names the objects that do. */
  delete(id: string, actor: Actor): void {
    this.#require(id);
    const used = this.usedBy(id);
    if (used.length > 0) {
      throw new DialogueError("dialogue_in_use", "an object or a quest shows this dialogue", used);
    }
    const eventId = this.#event.eventId;
    this.#database.db.transaction((tx) => {
      tx.delete(dialogues)
        .where(and(eq(dialogues.eventId, eventId), eq(dialogues.id, id)))
        .run();
      this.#event.audit(actor, "dialogue.delete", { dialogue: id }, tx);
    });
  }

  /** The dialogue as the game shows it (CNT-02); throws `dialogue_not_found`. */
  forGuest(id: string): DialogueGuest {
    const row = this.#require(id);
    const portrait = this.#portrait(row.portraitId);
    return {
      id: row.id,
      npcName: row.npcName,
      lines: linesOf(row),
      portrait:
        portrait === undefined ? null : { id: portrait.id, version: portrait.updatedAt.getTime() },
    };
  }
}
