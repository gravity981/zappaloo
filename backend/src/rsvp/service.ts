// RSVP: program items, menu options, the deadline, the guests' answers and the admin overview
// (RSVP-01 – RSVP-07, SEC-11; sw-architecture.md 7.4, 7.4.1). Allergies are health data: only
// the admin overview and the guest's own answer ever return them (SEC-11).
import { and, asc, count, eq, inArray } from "drizzle-orm";
import { MAX_COMPANIONS, menuOffered, menuRequired, menusFor, rsvpStatus } from "@zappaloo/shared";
import type {
  PersonType,
  Companion,
  CompanionRequest,
  Activity,
  ActivityRequest,
  ActivityUpdate,
  ProgramItem,
  ProgramItemRequest,
  ProgramItemUpdate,
  MenuOption,
  RsvpAnswer,
  RsvpAnswerRequest,
  RsvpCompanion,
  RsvpConfig,
  RsvpGuest,
  RsvpOverview,
  RsvpState,
  RsvpStatus,
} from "@zappaloo/shared";
import type { Database } from "../database/database.ts";
import {
  companionAttendance,
  companions,
  contentPlaces,
  activities,
  programItems,
  membershipProgramItems,
  membershipRoles,
  memberships,
  menuOptions,
  rsvpAnswers,
  rsvpAttendance,
  rsvpConfig,
  users,
} from "../database/schema.ts";
import type { Actor, EventService } from "../event/service.ts";
import type { Mailer } from "../mail/mailer.ts";
import { rsvpReminderMail } from "../mail/templates.ts";
import { attendingNow, pruneAnswers } from "./cleanup.ts";
import { closesAt } from "./deadline.ts";

export type RsvpErrorCode =
  | "program_item_not_found"
  | "activity_not_found"
  | "last_activity"
  | "invalid_time"
  | "place_not_found"
  | "menu_not_found"
  | "user_not_found"
  | "not_a_guest"
  | "rsvp_closed"
  | "invalid_attendance"
  | "menu_required"
  | "invalid_menu"
  | "companion_not_found"
  | "companion_not_editable"
  | "companion_decided"
  | "companion_limit";

export class RsvpError extends Error {
  override name = "RsvpError";
  readonly code: RsvpErrorCode;
  constructor(code: RsvpErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

/** One person's answer after the checks of `#checkPerson`. */
interface CheckedPerson {
  attendance: { programItemId: number; attending: boolean }[];
  attending: number[];
  menuId: number | null;
  allergies: string | null;
}

type Tx = Parameters<Parameters<Database["db"]["transaction"]>[0]>[0];
type Reader = Pick<Database["db"], "select">;
type ProgramItemRow = typeof programItems.$inferSelect;
type ActivityRow = typeof activities.$inferSelect;

/** An activity as the API serves it; `names` maps place ids to the places' names (CNT-07). */
const toActivity = (row: ActivityRow, names: ReadonlyMap<number, string>): Activity => ({
  id: row.id,
  name: row.name,
  startsAt: row.startsAt.toISOString(),
  endsAt: row.endsAt?.toISOString() ?? null,
  placeId: row.placeId,
  place: row.placeId === null ? null : (names.get(row.placeId) ?? null),
});

/** A program item as the API serves it, with its activities by start (WEB-12). */
const toProgramItem = (
  row: ProgramItemRow,
  rows: readonly ActivityRow[],
  names: ReadonlyMap<number, string>,
): ProgramItem => ({
  id: row.id,
  name: row.name,
  shortCode: row.shortCode,
  hasMeal: row.hasMeal,
  activities: rows
    .filter((activity) => activity.programItemId === row.id)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || a.id - b.id)
    .map((activity) => toActivity(activity, names)),
});

/** The program items answered with yes (or with no), sorted. */
function programItemIdsOf(
  rows: { programItemId: number; attending: boolean }[],
  attending: boolean,
): number[] {
  return rows
    .filter((row) => row.attending === attending)
    .map((row) => row.programItemId)
    .sort((a, b) => a - b);
}

type CompanionRow = typeof companions.$inferSelect;

function toCompanion(
  row: CompanionRow,
  attendance: { companionId: number; programItemId: number; attending: boolean }[],
): Companion {
  const mine = attendance.filter((a) => a.companionId === row.id);
  return {
    id: row.id,
    name: row.name,
    note: row.note,
    status: row.status,
    personType: row.personType,
    attendingItemIds: programItemIdsOf(mine, true),
    declinedItemIds: programItemIdsOf(mine, false),
    menuId: row.menuId,
    allergies: row.allergies,
  };
}

/** The guest table row as the admin gets it: the address is only for the reminder mails. */
function withoutEmail(guest: RsvpGuest & { email: string | null }): RsvpGuest {
  const row: Partial<typeof guest> = { ...guest };
  delete row.email;
  return row as RsvpGuest;
}

/** A reminder reaches a guest without an answer who has a verified address (RSVP-07). */
const isReminded = (guest: RsvpGuest): boolean => guest.status === "none" && guest.verifiedEmail;

/** One cell per program item of the CSV export: ja, nein, or empty when not invited or not answered. */
function programItemCell(
  person: { attendingItemIds: number[]; declinedItemIds: number[] },
  programItemId: number,
): string {
  if (person.attendingItemIds.includes(programItemId)) return "ja";
  return person.declinedItemIds.includes(programItemId) ? "nein" : "";
}

/** The labels of the person types in the CSV export (RSVP-15). */
const PERSON_TYPE_LABELS: Record<PersonType, string> = {
  adult: "Erwachsen",
  child: "Kind",
};

/** A cell of the CSV export; a leading `=`, `+`, `-` or `@` would be run as a formula. */
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r;]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export class RsvpService {
  readonly #database: Database;
  readonly #event: EventService;
  readonly #now: () => Date;

  constructor(database: Database, event: EventService, now: () => Date = () => new Date()) {
    this.#database = database;
    this.#event = event;
    this.#now = now;
  }

  // --- Deadline, program items and menus (Einstellungen › Anmeldung) -----------------------------

  #programItems(reader: Reader = this.#database.db): ProgramItem[] {
    const names = this.#placeNames(reader);
    const eventId = this.#event.eventId;
    const rows = reader.select().from(activities).where(eq(activities.eventId, eventId)).all();
    const items = reader
      .select()
      .from(programItems)
      .where(eq(programItems.eventId, eventId))
      .orderBy(asc(programItems.id))
      .all()
      .map((row) => toProgramItem(row, rows, names));
    // A program item's order is the start of its first activity (RSVP-17).
    const first = (item: ProgramItem): number =>
      item.activities[0] ? Date.parse(item.activities[0].startsAt) : Number.MAX_SAFE_INTEGER;
    return items.sort((a, b) => first(a) - first(b) || a.id - b.id);
  }

  /** One program item with its activities. */
  #programItemView(tx: Reader, id: number): ProgramItem {
    const item = this.#programItems(tx).find((candidate) => candidate.id === id);
    if (!item) throw new RsvpError("program_item_not_found", "no such program item");
    return item;
  }

  /** The names of this event's places by id (CNT-07). */
  #placeNames(reader: Reader): Map<number, string> {
    return new Map(
      reader
        .select({ id: contentPlaces.id, name: contentPlaces.name })
        .from(contentPlaces)
        .where(eq(contentPlaces.eventId, this.#event.eventId))
        .all()
        .map((row) => [row.id, row.name] as const),
    );
  }

  /** A place a program item refers to must be a place of this event (CNT-07). */
  #requirePlace(tx: Reader, id: number): void {
    const row = tx
      .select({ id: contentPlaces.id })
      .from(contentPlaces)
      .where(and(eq(contentPlaces.id, id), eq(contentPlaces.eventId, this.#event.eventId)))
      .get();
    if (!row) throw new RsvpError("place_not_found", "no such place");
  }

  #menus(reader: Reader = this.#database.db): MenuOption[] {
    return reader
      .select({
        id: menuOptions.id,
        name: menuOptions.name,
        shortCode: menuOptions.shortCode,
        forChildren: menuOptions.forChildren,
      })
      .from(menuOptions)
      .where(eq(menuOptions.eventId, this.#event.eventId))
      .orderBy(asc(menuOptions.id))
      .all();
  }

  #songEnabled(reader: Reader = this.#database.db): boolean {
    return (
      reader
        .select({ songEnabled: rsvpConfig.songEnabled })
        .from(rsvpConfig)
        .where(eq(rsvpConfig.eventId, this.#event.eventId))
        .get()?.songEnabled ?? true
    );
  }

  #deadline(reader: Reader = this.#database.db): string | null {
    return (
      reader
        .select({ deadline: rsvpConfig.deadline })
        .from(rsvpConfig)
        .where(eq(rsvpConfig.eventId, this.#event.eventId))
        .get()?.deadline ?? null
    );
  }

  /** Yes or no per program item (RSVP-11); off: one answer per person (the default). */
  perItem(reader: Reader = this.#database.db): boolean {
    return (
      reader
        .select({ perItem: rsvpConfig.perItem })
        .from(rsvpConfig)
        .where(eq(rsvpConfig.eventId, this.#event.eventId))
        .get()?.perItem ?? false
    );
  }

  /** Whether an added accompanying person waits for the admin's approval (RSVP-12). */
  companionApproval(reader: Reader = this.#database.db): boolean {
    return (
      reader
        .select({ companionApproval: rsvpConfig.companionApproval })
        .from(rsvpConfig)
        .where(eq(rsvpConfig.eventId, this.#event.eventId))
        .get()?.companionApproval ?? false
    );
  }

  /** The contact information after the RSVP, Markdown, empty for none (RSVP-25). */
  contact(reader: Reader = this.#database.db): string {
    return (
      reader
        .select({ contact: rsvpConfig.contact })
        .from(rsvpConfig)
        .where(eq(rsvpConfig.eventId, this.#event.eventId))
        .get()?.contact ?? ""
    );
  }

  /** Sets the contact information (RSVP-25); the audit entry does not carry the text. */
  setContact(contact: string, actor: Actor): void {
    this.#database.db.transaction((tx) => {
      if (this.contact(tx) === contact) return;
      tx.insert(rsvpConfig)
        .values({ eventId: this.#event.eventId, contact })
        .onConflictDoUpdate({ target: rsvpConfig.eventId, set: { contact } })
        .run();
      this.#event.audit(actor, "rsvp.contact", { empty: contact.trim() === "" }, tx);
    });
  }

  /** The invitation's title, a short line, empty for the site's name (RSVP-28). */
  invitationTitle(reader: Reader = this.#database.db): string {
    return (
      reader
        .select({ title: rsvpConfig.invitationTitle })
        .from(rsvpConfig)
        .where(eq(rsvpConfig.eventId, this.#event.eventId))
        .get()?.title ?? ""
    );
  }

  /** Sets the invitation's title (RSVP-28); the audit entry says only whether it is empty. */
  setInvitationTitle(invitationTitle: string, actor: Actor): void {
    this.#database.db.transaction((tx) => {
      if (this.invitationTitle(tx) === invitationTitle) return;
      tx.insert(rsvpConfig)
        .values({ eventId: this.#event.eventId, invitationTitle })
        .onConflictDoUpdate({ target: rsvpConfig.eventId, set: { invitationTitle } })
        .run();
      this.#event.audit(
        actor,
        "rsvp.invitation_title",
        { empty: invitationTitle.trim() === "" },
        tx,
      );
    });
  }

  /** Switches between one answer per person and yes or no per program item (RSVP-11). */
  setPerItem(enabled: boolean, actor: Actor): void {
    this.#database.db.transaction((tx) => {
      if (this.perItem(tx) === enabled) return;
      tx.insert(rsvpConfig)
        .values({ eventId: this.#event.eventId, perItem: enabled })
        .onConflictDoUpdate({ target: rsvpConfig.eventId, set: { perItem: enabled } })
        .run();
      this.#event.audit(actor, "rsvp.per_item", { to: enabled }, tx);
    });
  }

  /**
   * Switches the approval of accompanying persons (RSVP-12). Switching it off approves every
   * request that waits for a decision; rejected ones stay rejected.
   */
  setCompanionApproval(enabled: boolean, actor: Actor): { approved: number } {
    return this.#database.db.transaction((tx) => {
      if (this.companionApproval(tx) === enabled) return { approved: 0 };
      tx.insert(rsvpConfig)
        .values({ eventId: this.#event.eventId, companionApproval: enabled })
        .onConflictDoUpdate({ target: rsvpConfig.eventId, set: { companionApproval: enabled } })
        .run();
      let approved = 0;
      if (!enabled) {
        const pending = tx
          .select({ id: companions.id })
          .from(companions)
          .where(and(eq(companions.eventId, this.#event.eventId), eq(companions.status, "pending")))
          .all();
        if (pending.length > 0) {
          tx.update(companions)
            .set({ status: "approved", decidedAt: this.#now() })
            .where(
              inArray(
                companions.id,
                pending.map((row) => row.id),
              ),
            )
            .run();
        }
        approved = pending.length;
      }
      this.#event.audit(actor, "rsvp.companion_approval", { to: enabled, approved }, tx);
      return { approved };
    });
  }

  config(): RsvpConfig {
    return {
      deadline: this.#deadline(),
      songEnabled: this.#songEnabled(),
      perItem: this.perItem(),
      companionApproval: this.companionApproval(),
      contact: this.contact(),
      invitationTitle: this.invitationTitle(),
      pendingCount: this.pendingCount(),
      programItems: this.#programItems(),
      menus: this.#menus(),
    };
  }

  /** True once the deadline day is over in the event's time zone (RSVP-04). */
  isClosed(): boolean {
    const deadline = this.#deadline();
    const { timezone } = this.#event.get();
    if (deadline === null || timezone === null) return false;
    return this.#now() >= closesAt(deadline, timezone);
  }

  setDeadline(deadline: string | null, actor: Actor): void {
    this.#database.db.transaction((tx) => {
      const before = this.#deadline(tx);
      if (before === deadline) return;
      tx.insert(rsvpConfig)
        .values({ eventId: this.#event.eventId, deadline })
        .onConflictDoUpdate({ target: rsvpConfig.eventId, set: { deadline } })
        .run();
      this.#event.audit(actor, "rsvp.deadline", { from: before, to: deadline }, tx);
    });
  }

  /** Switches the song wish on or off (RSVP-06); answers already given are kept. */
  setSongEnabled(enabled: boolean, actor: Actor): void {
    this.#database.db.transaction((tx) => {
      if (this.#songEnabled(tx) === enabled) return;
      tx.insert(rsvpConfig)
        .values({ eventId: this.#event.eventId, songEnabled: enabled })
        .onConflictDoUpdate({ target: rsvpConfig.eventId, set: { songEnabled: enabled } })
        .run();
      this.#event.audit(actor, "rsvp.song", { to: enabled }, tx);
    });
  }

  #programItem(tx: Reader, id: number): ProgramItemRow {
    const row = tx
      .select()
      .from(programItems)
      .where(and(eq(programItems.id, id), eq(programItems.eventId, this.#event.eventId)))
      .get();
    if (!row) throw new RsvpError("program_item_not_found", "no such program item");
    return row;
  }

  /** At most one program item has the meal: marking one clears the mark on another. */
  #clearMeal(tx: Tx): void {
    tx.update(programItems)
      .set({ hasMeal: false })
      .where(and(eq(programItems.eventId, this.#event.eventId), eq(programItems.hasMeal, true)))
      .run();
  }

  #activity(tx: Reader, id: number): ActivityRow {
    const row = tx
      .select()
      .from(activities)
      .where(and(eq(activities.id, id), eq(activities.eventId, this.#event.eventId)))
      .get();
    if (!row) throw new RsvpError("activity_not_found", "no such activity");
    return row;
  }

  /** Inserts an activity after checking its times and place (WEB-07, CNT-07). */
  #insertActivity(tx: Tx, programItemId: number, input: ActivityRequest): ActivityRow {
    if (input.endsAt && new Date(input.endsAt) <= new Date(input.startsAt)) {
      throw new RsvpError("invalid_time", "the end must be after the start");
    }
    if (input.placeId) this.#requirePlace(tx, input.placeId);
    return tx
      .insert(activities)
      .values({
        eventId: this.#event.eventId,
        programItemId,
        name: input.name,
        startsAt: new Date(input.startsAt),
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
        placeId: input.placeId ?? null,
        createdAt: this.#now(),
      })
      .returning()
      .get();
  }

  /** Creates a program item together with its activities, at least one (RSVP-17). */
  createProgramItem(input: ProgramItemRequest, actor: Actor): ProgramItem {
    return this.#database.db.transaction((tx) => {
      if (input.hasMeal) this.#clearMeal(tx);
      const row = tx
        .insert(programItems)
        .values({
          eventId: this.#event.eventId,
          name: input.name,
          shortCode: input.shortCode ?? null,
          hasMeal: input.hasMeal ?? false,
          createdAt: this.#now(),
        })
        .returning()
        .get();
      for (const activity of input.activities) this.#insertActivity(tx, row.id, activity);
      this.#event.audit(actor, "rsvp.program_item.create", { programItemId: row.id }, tx);
      return this.#programItemView(tx, row.id);
    });
  }

  updateProgramItem(id: number, changes: ProgramItemUpdate, actor: Actor): ProgramItem {
    return this.#database.db.transaction((tx) => {
      this.#programItem(tx, id);
      if (changes.hasMeal) this.#clearMeal(tx);
      tx.update(programItems)
        .set({
          ...(changes.name === undefined ? {} : { name: changes.name }),
          ...(changes.shortCode === undefined ? {} : { shortCode: changes.shortCode }),
          ...(changes.hasMeal === undefined ? {} : { hasMeal: changes.hasMeal }),
        })
        .where(eq(programItems.id, id))
        .run();
      this.#event.audit(actor, "rsvp.program_item.update", { programItemId: id }, tx);
      return this.#programItemView(tx, id);
    });
  }

  /** Adds an activity to a program item (RSVP-17). */
  createActivity(programItemId: number, input: ActivityRequest, actor: Actor): Activity {
    return this.#database.db.transaction((tx) => {
      this.#programItem(tx, programItemId);
      const row = this.#insertActivity(tx, programItemId, input);
      this.#event.audit(actor, "rsvp.activity.create", { activityId: row.id, programItemId }, tx);
      return toActivity(row, this.#placeNames(tx));
    });
  }

  updateActivity(id: number, changes: ActivityUpdate, actor: Actor): Activity {
    return this.#database.db.transaction((tx) => {
      const current = this.#activity(tx, id);
      const start = changes.startsAt === undefined ? current.startsAt : new Date(changes.startsAt);
      const end =
        changes.endsAt === undefined ? current.endsAt : changes.endsAt && new Date(changes.endsAt);
      if (end && end <= start) {
        throw new RsvpError("invalid_time", "the end must be after the start");
      }
      if (changes.placeId) this.#requirePlace(tx, changes.placeId);
      const row = tx
        .update(activities)
        .set({
          ...(changes.name === undefined ? {} : { name: changes.name }),
          ...(changes.startsAt === undefined ? {} : { startsAt: new Date(changes.startsAt) }),
          ...(changes.endsAt === undefined
            ? {}
            : { endsAt: changes.endsAt ? new Date(changes.endsAt) : null }),
          ...(changes.placeId === undefined ? {} : { placeId: changes.placeId }),
        })
        .where(eq(activities.id, id))
        .returning()
        .get();
      this.#event.audit(
        actor,
        "rsvp.activity.update",
        { activityId: id, programItemId: row.programItemId },
        tx,
      );
      return toActivity(row, this.#placeNames(tx));
    });
  }

  /** The last activity of a program item cannot be deleted; the program item is deleted instead (RSVP-17). */
  deleteActivity(id: number, actor: Actor): void {
    this.#database.db.transaction((tx) => {
      const current = this.#activity(tx, id);
      const siblings = tx
        .select({ value: count() })
        .from(activities)
        .where(eq(activities.programItemId, current.programItemId))
        .get()?.value;
      if ((siblings ?? 0) <= 1) {
        throw new RsvpError("last_activity", "a program item keeps at least one activity");
      }
      tx.delete(activities).where(eq(activities.id, id)).run();
      this.#event.audit(
        actor,
        "rsvp.activity.delete",
        { activityId: id, programItemId: current.programItemId },
        tx,
      );
    });
  }

  /**
   * Deleting a program item also removes the invitations' program items and the answers for it; a guest or
   * companion whose only yes it was goes back to "no answer" (`pruneAnswers`).
   */
  deleteProgramItem(id: number, actor: Actor): void {
    this.#database.db.transaction((tx) => {
      this.#programItem(tx, id);
      const eventId = this.#event.eventId;
      const affected = tx
        .select({ userId: membershipProgramItems.userId })
        .from(membershipProgramItems)
        .where(
          and(
            eq(membershipProgramItems.eventId, eventId),
            eq(membershipProgramItems.programItemId, id),
          ),
        )
        .all()
        .map(({ userId }) => ({ userId, before: attendingNow(tx, eventId, userId) }));
      tx.delete(programItems).where(eq(programItems.id, id)).run();
      for (const { userId, before } of affected) pruneAnswers(tx, eventId, userId, before);
      this.#event.audit(actor, "rsvp.program_item.delete", { programItemId: id }, tx);
    });
  }

  createMenu(
    name: string,
    actor: Actor,
    forChildren = false,
    shortCode: string | null = null,
  ): MenuOption {
    return this.#database.db.transaction((tx) => {
      const row = tx
        .insert(menuOptions)
        .values({
          eventId: this.#event.eventId,
          name,
          shortCode,
          forChildren,
          createdAt: this.#now(),
        })
        .returning({
          id: menuOptions.id,
          name: menuOptions.name,
          shortCode: menuOptions.shortCode,
          forChildren: menuOptions.forChildren,
        })
        .get();
      this.#event.audit(actor, "rsvp.menu.create", { menuId: row.id, forChildren }, tx);
      return row;
    });
  }

  #menu(tx: Reader, id: number): void {
    const row = tx
      .select({ id: menuOptions.id })
      .from(menuOptions)
      .where(and(eq(menuOptions.id, id), eq(menuOptions.eventId, this.#event.eventId)))
      .get();
    if (!row) throw new RsvpError("menu_not_found", "no such menu option");
  }

  renameMenu(id: number, name: string, actor: Actor, shortCode?: string | null): MenuOption {
    return this.#database.db.transaction((tx) => {
      this.#menu(tx, id);
      const row = tx
        .update(menuOptions)
        .set({ name, ...(shortCode === undefined ? {} : { shortCode }) })
        .where(eq(menuOptions.id, id))
        .returning({
          id: menuOptions.id,
          name: menuOptions.name,
          shortCode: menuOptions.shortCode,
          forChildren: menuOptions.forChildren,
        })
        .get();
      this.#event.audit(actor, "rsvp.menu.update", { menuId: id }, tx);
      return row;
    });
  }

  /** Deleting a menu option leaves the guests who chose it without a menu choice. */
  deleteMenu(id: number, actor: Actor): void {
    this.#database.db.transaction((tx) => {
      this.#menu(tx, id);
      tx.delete(menuOptions).where(eq(menuOptions.id, id)).run();
      this.#event.audit(actor, "rsvp.menu.delete", { menuId: id }, tx);
    });
  }

  // --- Invited program items ------------------------------------------------------------------------

  /** The ids of every program item of the event. */
  allProgramItemIds(reader: Reader = this.#database.db): number[] {
    return this.#programItems(reader).map((programItem) => programItem.id);
  }

  invitedProgramItemIds(userId: number, reader: Reader = this.#database.db): number[] {
    return reader
      .select({ programItemId: membershipProgramItems.programItemId })
      .from(membershipProgramItems)
      .where(
        and(
          eq(membershipProgramItems.eventId, this.#event.eventId),
          eq(membershipProgramItems.userId, userId),
        ),
      )
      .all()
      .map((row) => row.programItemId)
      .sort((a, b) => a - b);
  }

  /**
   * The RSVP status of a guest (7.4.1): "attending" once they attend a program item they are invited to.
   * Someone who is not a guest has no answer and is "none". Used for what only accepting guests see
   * (WEB-07, the waiting page).
   */
  guestStatus(userId: number, reader: Reader = this.#database.db): RsvpStatus {
    const attendance = this.#attendance(reader, userId);
    return rsvpStatus(
      this.#answer(reader, userId) !== null,
      this.invitedProgramItemIds(userId, reader),
      programItemIdsOf(attendance, true),
      programItemIdsOf(attendance, false),
    );
  }

  /**
   * Replaces the program items a `vip` is invited to (RSVP-02). Answers for program items that are no longer
   * invited are removed (`pruneAnswers`), so the guest table never shows an answer for a program item
   * without invitation; a program item added later is not answered yet.
   */
  setInvitedProgramItems(userId: number, programItemIds: number[], actor: Actor): number[] {
    const wanted = [...new Set(programItemIds)].sort((a, b) => a - b);
    return this.#database.db.transaction((tx) => {
      this.#guest(tx, userId);
      const known = new Set(this.allProgramItemIds(tx));
      if (wanted.some((id) => !known.has(id))) {
        throw new RsvpError("program_item_not_found", "no such program item");
      }
      const eventId = this.#event.eventId;
      const before = attendingNow(tx, eventId, userId);
      tx.delete(membershipProgramItems)
        .where(
          and(
            eq(membershipProgramItems.eventId, eventId),
            eq(membershipProgramItems.userId, userId),
          ),
        )
        .run();
      for (const programItemId of wanted) {
        tx.insert(membershipProgramItems).values({ eventId, userId, programItemId }).run();
      }
      pruneAnswers(tx, eventId, userId, before);
      this.#event.audit(actor, "user.program_items", { userId, programItemIds: wanted }, tx);
      return wanted;
    });
  }

  // --- Answers ------------------------------------------------------------------------------

  /** The user must be a `vip` of the event: only guests answer. */
  #guest(tx: Reader, userId: number): { displayName: string } {
    const user = tx
      .select({ displayName: users.displayName })
      .from(users)
      .where(eq(users.id, userId))
      .get();
    if (!user) throw new RsvpError("user_not_found", "no such user");
    const vip = tx
      .select({ role: membershipRoles.role })
      .from(membershipRoles)
      .where(
        and(
          eq(membershipRoles.eventId, this.#event.eventId),
          eq(membershipRoles.userId, userId),
          eq(membershipRoles.role, "vip"),
        ),
      )
      .get();
    if (!vip) throw new RsvpError("not_a_guest", "only guests answer the RSVP");
    return user;
  }

  #attendance(reader: Reader, userId: number): { programItemId: number; attending: boolean }[] {
    return reader
      .select({ programItemId: rsvpAttendance.programItemId, attending: rsvpAttendance.attending })
      .from(rsvpAttendance)
      .where(
        and(eq(rsvpAttendance.eventId, this.#event.eventId), eq(rsvpAttendance.userId, userId)),
      )
      .all();
  }

  #answer(reader: Reader, userId: number): RsvpAnswer | null {
    const row = reader
      .select()
      .from(rsvpAnswers)
      .where(and(eq(rsvpAnswers.eventId, this.#event.eventId), eq(rsvpAnswers.userId, userId)))
      .get();
    if (!row) return null;
    const attendance = this.#attendance(reader, userId);
    return {
      attendingItemIds: programItemIdsOf(attendance, true),
      declinedItemIds: programItemIdsOf(attendance, false),
      menuId: row.menuId,
      allergies: row.allergies,
      remarks: row.remarks,
      songWish: row.songWish,
      answeredAt: row.answeredAt.toISOString(),
    };
  }

  /** The person type of a guest (RSVP-13). */
  #personTypeOf(reader: Reader, userId: number): PersonType {
    return (
      reader
        .select({ personType: memberships.personType })
        .from(memberships)
        .where(and(eq(memberships.eventId, this.#event.eventId), eq(memberships.userId, userId)))
        .get()?.personType ?? "adult"
    );
  }

  /** What the wizard shows: the guest's invited program items, the menus, the deadline and the answer. */
  state(userId: number): RsvpState {
    const { db } = this.#database;
    const guest = this.#guest(db, userId);
    const invited = new Set(this.invitedProgramItemIds(userId));
    return {
      name: guest.displayName,
      deadline: this.#deadline(),
      closed: this.isClosed(),
      songEnabled: this.#songEnabled(),
      personType: this.#personTypeOf(db, userId),
      perItem: this.perItem(),
      companionApproval: this.companionApproval(),
      contact: this.contact(),
      invitationTitle: this.invitationTitle(),
      programItems: this.#programItems().filter((programItem) => invited.has(programItem.id)),
      menus: this.#menus(),
      answer: this.#answer(db, userId),
      later: this.#later(db, userId),
      companions: this.#companionsOf(db, userId),
    };
  }

  /** Whether the guest chose "Später" and has not answered since (RSVP-27). */
  #later(reader: Reader, userId: number): boolean {
    return (
      reader
        .select({ later: memberships.rsvpLater })
        .from(memberships)
        .where(and(eq(memberships.eventId, this.#event.eventId), eq(memberships.userId, userId)))
        .get()?.later ?? false
    );
  }

  /**
   * "Später" in the wizard (RSVP-27): the guest leaves the RSVP without an answer, and the reminder's badge
   * shows until they answer. Stored per account; nothing is stored for a guest who has answered, and not
   * after the deadline (the RSVP is closed then, RSVP-04).
   */
  setLater(userId: number): void {
    this.#database.db.transaction((tx) => {
      this.#guest(tx, userId);
      if (this.isClosed())
        throw new RsvpError("rsvp_closed", "the deadline for the RSVP has passed");
      if (this.guestStatus(userId, tx) !== "none") return;
      tx.update(memberships)
        .set({ rsvpLater: true })
        .where(and(eq(memberships.eventId, this.#event.eventId), eq(memberships.userId, userId)))
        .run();
    });
  }

  // --- Accompanying persons (RSVP-08 – RSVP-10) ---------------------------------------------

  /**
   * Checks the answer of one person against the invited program items and the meal rules, the same for
   * a guest and for a companion: yes or no for every invited program item, a menu for a person who
   * attends the meal program item while the person's menu list has entries (RSVP-19), allergies only for
   * someone who attends. `currentMenuId` is the menu the person has now: a child keeps an adults' menu
   * chosen before the children's list existed as long as it is sent back unchanged.
   */
  #checkPerson(
    tx: Reader,
    invited: number[],
    personType: PersonType,
    input: {
      attendance: { programItemId: number; attending: boolean }[];
      menuId?: number | null | undefined;
      allergies?: string | null | undefined;
    },
    currentMenuId: number | null = null,
  ): CheckedPerson {
    const given = input.attendance.map((a) => a.programItemId);
    if (
      new Set(given).size !== given.length ||
      given.length !== invited.length ||
      given.some((id) => !invited.includes(id))
    ) {
      throw new RsvpError(
        "invalid_attendance",
        "answer yes or no for every program item you are invited to, once each",
      );
    }
    // One answer per person (RSVP-11): the same yes or no for every invited program item.
    if (!this.perItem(tx) && new Set(input.attendance.map((a) => a.attending)).size > 1) {
      throw new RsvpError(
        "invalid_attendance",
        "answer once for all program items: the same yes or no for each",
      );
    }
    const attending = input.attendance.filter((a) => a.attending).map((a) => a.programItemId);
    const allMenus = this.#menus(tx);
    const menus = menusFor(allMenus, personType);
    let menuId: number | null = null;
    const programItems = this.#programItems(tx);
    if (menuOffered(programItems, menus.length, attending)) {
      if (input.menuId === undefined || input.menuId === null) {
        // Adults and children must choose from their own list (RSVP-14, RSVP-19).
        if (menuRequired(programItems, menus.length, attending)) {
          throw new RsvpError("menu_required", "choose a menu");
        }
      } else {
        const kept = input.menuId === currentMenuId && allMenus.some((m) => m.id === input.menuId);
        if (!kept && !menus.some((menu) => menu.id === input.menuId)) {
          throw new RsvpError("invalid_menu", "no such menu option");
        }
        menuId = input.menuId;
      }
    }
    return {
      attendance: input.attendance,
      attending,
      menuId,
      allergies: attending.length > 0 ? (input.allergies ?? null) : null,
    };
  }

  #companionRows(reader: Reader, hostUserId?: number) {
    return reader
      .select()
      .from(companions)
      .where(
        hostUserId === undefined
          ? eq(companions.eventId, this.#event.eventId)
          : and(eq(companions.eventId, this.#event.eventId), eq(companions.hostUserId, hostUserId)),
      )
      .orderBy(asc(companions.id))
      .all();
  }

  #companionsOf(reader: Reader, hostUserId: number): Companion[] {
    const rows = this.#companionRows(reader, hostUserId);
    const attendance = rows.length
      ? reader
          .select()
          .from(companionAttendance)
          .where(
            inArray(
              companionAttendance.companionId,
              rows.map((row) => row.id),
            ),
          )
          .all()
      : [];
    return rows.map((row) => toCompanion(row, attendance));
  }

  /** A companion of this guest; a stranger's id is "not found". */
  #companion(tx: Reader, id: number, hostUserId: number) {
    const row = tx
      .select()
      .from(companions)
      .where(
        and(
          eq(companions.id, id),
          eq(companions.hostUserId, hostUserId),
          eq(companions.eventId, this.#event.eventId),
        ),
      )
      .get();
    if (!row) throw new RsvpError("companion_not_found", "no such accompanying person");
    return row;
  }

  #saveCompanionAnswer(tx: Tx, companionId: number, person: CheckedPerson): void {
    const eventId = this.#event.eventId;
    tx.delete(companionAttendance).where(eq(companionAttendance.companionId, companionId)).run();
    for (const { programItemId, attending } of person.attendance) {
      tx.insert(companionAttendance)
        .values({ eventId, companionId, programItemId, attending })
        .run();
    }
    tx.update(companions)
      .set({ menuId: person.menuId, allergies: person.allergies })
      .where(eq(companions.id, companionId))
      .run();
  }

  /** Guests change companions only until the deadline; admins always (RSVP-04). */
  #assertOpen(admin: boolean): void {
    if (!admin && this.isClosed()) {
      throw new RsvpError("rsvp_closed", "the deadline for the RSVP has passed");
    }
  }

  /**
   * A guest asks to bring a person without an account (RSVP-08): name, optional note and the
   * person's RSVP. At most ten (pending and approved) per guest.
   */
  requestCompanion(userId: number, input: CompanionRequest, actor: Actor): RsvpState {
    this.#database.db.transaction((tx) => {
      this.#guest(tx, userId);
      this.#assertOpen(false);
      const open = this.#companionRows(tx, userId).filter((c) => c.status !== "rejected");
      if (open.length >= MAX_COMPANIONS) {
        throw new RsvpError(
          "companion_limit",
          `at most ${String(MAX_COMPANIONS)} accompanying persons per guest`,
        );
      }
      const person = this.#checkPerson(
        tx,
        this.invitedProgramItemIds(userId, tx),
        input.personType,
        input,
      );
      const row = tx
        .insert(companions)
        .values({
          eventId: this.#event.eventId,
          hostUserId: userId,
          name: input.name,
          personType: input.personType,
          note: input.note ?? null,
          createdAt: this.#now(),
          // Without approval (the default, RSVP-12) an added person counts right away.
          ...(this.companionApproval(tx)
            ? {}
            : { status: "approved" as const, decidedAt: this.#now() }),
        })
        .returning({ id: companions.id })
        .get();
      this.#saveCompanionAnswer(tx, row.id, person);
      this.#event.audit(actor, "companion.request", { companionId: row.id }, tx);
    });
    return this.state(userId);
  }

  /** While a request is pending, the guest changes name, note and the person's answer (RSVP-10). */
  updateCompanion(userId: number, id: number, input: CompanionRequest, actor: Actor): RsvpState {
    this.#database.db.transaction((tx) => {
      this.#guest(tx, userId);
      this.#assertOpen(false);
      const row = this.#companion(tx, id, userId);
      if (row.status !== "pending") {
        throw new RsvpError(
          "companion_not_editable",
          "only a pending request can be changed; change the answer of an approved person in the RSVP",
        );
      }
      const person = this.#checkPerson(
        tx,
        this.invitedProgramItemIds(userId, tx),
        input.personType,
        input,
        row.menuId,
      );
      tx.update(companions)
        .set({ name: input.name, note: input.note ?? null, personType: input.personType })
        .where(eq(companions.id, id))
        .run();
      this.#saveCompanionAnswer(tx, id, person);
      this.#event.audit(actor, "companion.request", { companionId: id }, tx);
    });
    return this.state(userId);
  }

  /** A pending request is withdrawn, a rejected one removed; an approved person stays (7.4.1). */
  withdrawCompanion(userId: number, id: number, actor: Actor): RsvpState {
    this.#database.db.transaction((tx) => {
      this.#guest(tx, userId);
      this.#assertOpen(false);
      const row = this.#companion(tx, id, userId);
      // With approval on, an approved person is removed by the hosts only (RSVP-10, RSVP-12).
      if (row.status === "approved" && this.companionApproval(tx)) {
        throw new RsvpError(
          "companion_not_editable",
          "an approved person is changed or removed by the hosts",
        );
      }
      tx.delete(companions).where(eq(companions.id, id)).run();
      this.#event.audit(actor, "companion.withdraw", { companionId: id }, tx);
    });
    return this.state(userId);
  }

  /** The admin approves or rejects a pending request (RSVP-09), also after the deadline. */
  decideCompanion(id: number, decision: "approved" | "rejected", actor: Actor): void {
    this.#database.db.transaction((tx) => {
      const row = tx
        .select()
        .from(companions)
        .where(and(eq(companions.id, id), eq(companions.eventId, this.#event.eventId)))
        .get();
      if (!row) throw new RsvpError("companion_not_found", "no such accompanying person");
      if (row.status !== "pending") {
        throw new RsvpError("companion_decided", "this request has been decided already");
      }
      tx.update(companions)
        .set({ status: decision, decidedAt: this.#now() })
        .where(eq(companions.id, id))
        .run();
      this.#event.audit(
        actor,
        decision === "approved" ? "companion.approve" : "companion.reject",
        { companionId: id },
        tx,
      );
    });
  }

  /** The admin removes an accompanying person at any time, also after the deadline (RSVP-12). */
  removeCompanion(id: number, actor: Actor): void {
    this.#database.db.transaction((tx) => {
      const row = tx
        .select({ id: companions.id })
        .from(companions)
        .where(and(eq(companions.id, id), eq(companions.eventId, this.#event.eventId)))
        .get();
      if (!row) throw new RsvpError("companion_not_found", "no such accompanying person");
      // The attendance goes by cascade; the card "Zuletzt" can no longer name the person.
      this.#event.audit(actor, "companion.remove", { companionId: id }, tx);
      tx.delete(companions).where(eq(companions.id, id)).run();
    });
  }

  /** The name and the type of an accompanying person are changed by the admin only (7.4.1, RSVP-13). */
  renameCompanion(
    id: number,
    patch: { name?: string | undefined; personType?: PersonType | undefined },
    actor: Actor,
  ): void {
    this.#database.db.transaction((tx) => {
      const row = tx
        .select()
        .from(companions)
        .where(and(eq(companions.id, id), eq(companions.eventId, this.#event.eventId)))
        .get();
      if (!row) throw new RsvpError("companion_not_found", "no such accompanying person");
      tx.update(companions)
        .set({
          ...(patch.name === undefined ? {} : { name: patch.name }),
          ...(patch.personType === undefined ? {} : { personType: patch.personType }),
        })
        .where(eq(companions.id, id))
        .run();
      this.#event.audit(
        actor,
        "companion.rename",
        {
          companionId: id,
          ...(patch.personType === undefined ? {} : { personType: patch.personType }),
        },
        tx,
      );
    });
  }

  /**
   * Saves the answer of a guest (RSVP-01, RSVP-03, RSVP-06): yes or no for every invited program item;
   * a menu choice for a person who attends the meal program item while menus exist; allergies and, while
   * the admin has switched it on, a song wish optionally. A guest who declines every program item keeps no menu, allergies or song wish.
   * After the deadline only an admin can change it (`admin`, RSVP-04).
   */
  answer(userId: number, input: RsvpAnswerRequest, actor: Actor, admin = false): RsvpState {
    this.#database.db.transaction((tx) => {
      this.#guest(tx, userId);
      if (!admin && this.isClosed()) {
        throw new RsvpError("rsvp_closed", "the deadline for the RSVP has passed");
      }
      const invited = this.invitedProgramItemIds(userId, tx);
      const person = this.#checkPerson(
        tx,
        invited,
        this.#personTypeOf(tx, userId),
        input,
        this.#answer(tx, userId)?.menuId ?? null,
      );
      const { menuId } = person;
      const anyAttending = person.attending.length > 0;
      const eventId = this.#event.eventId;
      tx.delete(rsvpAttendance)
        .where(and(eq(rsvpAttendance.eventId, eventId), eq(rsvpAttendance.userId, userId)))
        .run();
      for (const { programItemId, attending: yes } of input.attendance) {
        tx.insert(rsvpAttendance).values({ eventId, userId, programItemId, attending: yes }).run();
      }
      const values = {
        menuId,
        allergies: anyAttending ? (input.allergies ?? null) : null,
        // Like the allergies, only for a guest who attends something (RSVP-20).
        remarks: anyAttending ? (input.remarks ?? null) : null,
        // While the song wish is off, nothing is asked and an earlier wish stays as it is.
        ...(this.#songEnabled(tx)
          ? { songWish: anyAttending ? (input.songWish ?? null) : null }
          : {}),
        answeredAt: this.#now(),
      };
      // The answer ends the reminder (RSVP-27).
      tx.update(memberships)
        .set({ rsvpLater: false })
        .where(and(eq(memberships.eventId, eventId), eq(memberships.userId, userId)))
        .run();
      tx.insert(rsvpAnswers)
        .values({ eventId, userId, ...values })
        .onConflictDoUpdate({ target: [rsvpAnswers.eventId, rsvpAnswers.userId], set: values })
        .run();
      for (const companionAnswer of input.companions ?? []) {
        const companion = this.#companion(tx, companionAnswer.companionId, userId);
        if (companion.status === "rejected") {
          throw new RsvpError("companion_not_editable", "a rejected request cannot be changed");
        }
        this.#saveCompanionAnswer(
          tx,
          companion.id,
          this.#checkPerson(tx, invited, companion.personType, companionAnswer, companion.menuId),
        );
      }
      // Ids only: the allergies and remarks stay out of the log (SEC-04, SEC-11).
      this.#event.audit(actor, admin ? "rsvp.admin_answer" : "rsvp.answer", { userId }, tx);
    });
    return this.state(userId);
  }

  // --- Overview for the admin ---------------------------------------------------------------

  /** Every guest (`vip`) of the event with their answer; the email stays inside the service. */
  #guests(): (RsvpGuest & { email: string | null })[] {
    const { db } = this.#database;
    const eventId = this.#event.eventId;
    const rows = db
      .select({
        id: users.id,
        displayName: users.displayName,
        emailStatus: users.emailStatus,
        email: users.email,
        accountStatus: users.status,
        personType: memberships.personType,
      })
      .from(users)
      .innerJoin(membershipRoles, eq(membershipRoles.userId, users.id))
      .innerJoin(
        memberships,
        and(eq(memberships.userId, users.id), eq(memberships.eventId, membershipRoles.eventId)),
      )
      .where(and(eq(membershipRoles.eventId, eventId), eq(membershipRoles.role, "vip")))
      .orderBy(asc(users.displayName), asc(users.id))
      .all();
    const ids = rows.map((row) => row.id);
    const invited = ids.length
      ? db
          .select()
          .from(membershipProgramItems)
          .where(
            and(
              eq(membershipProgramItems.eventId, eventId),
              inArray(membershipProgramItems.userId, ids),
            ),
          )
          .all()
      : [];
    const attendance = ids.length
      ? db
          .select()
          .from(rsvpAttendance)
          .where(and(eq(rsvpAttendance.eventId, eventId), inArray(rsvpAttendance.userId, ids)))
          .all()
      : [];
    const answers = ids.length
      ? db
          .select()
          .from(rsvpAnswers)
          .where(and(eq(rsvpAnswers.eventId, eventId), inArray(rsvpAnswers.userId, ids)))
          .all()
      : [];
    return rows.map((row) => {
      const answer = answers.find((a) => a.userId === row.id);
      const mine = attendance.filter((a) => a.userId === row.id);
      const invitedProgramItemIds = invited
        .filter((p) => p.userId === row.id)
        .map((p) => p.programItemId)
        .sort((a, b) => a - b);
      const attendingItemIds = programItemIdsOf(mine, true);
      const declinedItemIds = programItemIdsOf(mine, false);
      // A reminder reaches an active account only: a blocked one gets no mail (ACC-18).
      const verified =
        row.accountStatus === "active" && row.emailStatus === "verified" && row.email !== null;
      return {
        userId: row.id,
        name: row.displayName,
        personType: row.personType,
        status: rsvpStatus(
          answer !== undefined,
          invitedProgramItemIds,
          attendingItemIds,
          declinedItemIds,
        ),
        invitedProgramItemIds,
        attendingItemIds,
        declinedItemIds,
        menuId: answer?.menuId ?? null,
        songWish: answer?.songWish ?? null,
        allergies: answer?.allergies ?? null,
        remarks: answer?.remarks ?? null,
        verifiedEmail: verified,
        emailState:
          row.email === null ? "none" : row.emailStatus === "verified" ? "verified" : "open",
        email: verified ? row.email : null,
      };
    });
  }

  /** Every companion of the event, with the name of the guest who asked. */
  #allCompanions(guests: RsvpGuest[]): RsvpCompanion[] {
    const { db } = this.#database;
    const rows = this.#companionRows(db);
    const attendance = rows.length
      ? db
          .select()
          .from(companionAttendance)
          .where(eq(companionAttendance.eventId, this.#event.eventId))
          .all()
      : [];
    const names = new Map(guests.map((g) => [g.userId, g.name]));
    return rows.map((row) => ({
      ...toCompanion(row, attendance),
      hostUserId: row.hostUserId,
      hostName: names.get(row.hostUserId) ?? "",
    }));
  }

  /** Totals per program item and menu, and the guest table (RSVP-05). Admin only: it holds allergies. */
  overview(): RsvpOverview {
    const config = this.config();
    const guests = this.#guests();
    const answered = guests.filter((g) => g.status !== "none");
    const everyone = this.#allCompanions(guests);
    // Approved companions count like guests; they are invited to their guest's program items.
    const approved = everyone
      .filter((c) => c.status === "approved")
      .flatMap((c) => {
        const host = guests.find((g) => g.userId === c.hostUserId);
        return host ? [c] : [];
      });
    const people = [...guests, ...approved];
    const totals = config.programItems.map((programItem) => ({
      programItemId: programItem.id,
      yes: people.filter((p) => p.attendingItemIds.includes(programItem.id)).length,
      no: people.filter((p) => p.declinedItemIds.includes(programItem.id)).length,
      yesByType: {
        adult: people.filter(
          (p) => p.personType === "adult" && p.attendingItemIds.includes(programItem.id),
        ).length,
        child: people.filter(
          (p) => p.personType === "child" && p.attendingItemIds.includes(programItem.id),
        ).length,
      },
    }));
    // Per person (RSVP-15): yes for whoever attends at least one program item, no for whoever
    // declined all they are invited to. Guests are invited to different program items, so no
    // single program item has these numbers.
    const attends = people.filter((p) => p.attendingItemIds.length > 0);
    const declines = [
      ...guests.filter((g) => g.status === "declined"),
      ...approved.filter((c) => {
        const invitedIds = guests.find((g) => g.userId === c.hostUserId)?.invitedProgramItemIds;
        return (
          rsvpStatus(true, invitedIds ?? [], c.attendingItemIds, c.declinedItemIds) === "declined"
        );
      }),
    ];
    const personTotals = {
      yes: attends.length,
      no: declines.length,
      yesByType: {
        adult: attends.filter((p) => p.personType === "adult").length,
        child: attends.filter((p) => p.personType === "child").length,
      },
    };
    const meal = config.programItems.find((programItem) => programItem.hasMeal);
    const counts = new Map<number | null, { count: number; childCount: number }>();
    if (meal) {
      // A child who left the menu open is not counted in the menus (RSVP-14).
      for (const person of people.filter(
        (p) =>
          p.attendingItemIds.includes(meal.id) && !(p.personType === "child" && p.menuId === null),
      )) {
        const entry = counts.get(person.menuId) ?? { count: 0, childCount: 0 };
        entry.count += 1;
        if (person.personType === "child") entry.childCount += 1;
        counts.set(person.menuId, entry);
      }
    }
    return {
      ...config,
      totals,
      personTotals,
      menuTotals: [...counts].map(([menuId, { count, childCount }]) => ({
        menuId,
        count,
        childCount,
      })),
      guests: guests.map(withoutEmail),
      companions: everyone,
      pendingCount: everyone.filter((c) => c.status === "pending").length,
      answered: answered.length,
      total: guests.length,
      reminderCount: guests.filter(isReminded).length,
    };
  }

  /** Requests waiting for a decision: the badge of the admin navigation (RSVP-09). */
  pendingCount(): number {
    return this.#database.db
      .select({ id: companions.id })
      .from(companions)
      .innerJoin(
        membershipRoles,
        and(
          eq(membershipRoles.eventId, companions.eventId),
          eq(membershipRoles.userId, companions.hostUserId),
          eq(membershipRoles.role, "vip"),
        ),
      )
      .where(and(eq(companions.eventId, this.#event.eventId), eq(companions.status, "pending")))
      .all().length;
  }

  /**
   * How many persons attend at least one program item: guests and approved companions (the waiting
   * page's `{waitingCount}`, ACS-11). Counts only, no answers leave the service.
   */
  acceptedCount(exceptUserId?: number): number {
    const { db } = this.#database;
    const eventId = this.#event.eventId;
    const guests = new Set(
      db
        .select({ userId: rsvpAttendance.userId })
        .from(rsvpAttendance)
        .innerJoin(
          membershipRoles,
          and(
            eq(membershipRoles.eventId, rsvpAttendance.eventId),
            eq(membershipRoles.userId, rsvpAttendance.userId),
            eq(membershipRoles.role, "vip"),
          ),
        )
        .where(and(eq(rsvpAttendance.eventId, eventId), eq(rsvpAttendance.attending, true)))
        .all()
        .map((row) => row.userId)
        .filter((id) => id !== exceptUserId),
    );
    const persons = new Set(
      db
        .select({ id: companionAttendance.companionId })
        .from(companionAttendance)
        .innerJoin(companions, eq(companions.id, companionAttendance.companionId))
        .where(
          and(
            eq(companionAttendance.eventId, eventId),
            eq(companionAttendance.attending, true),
            eq(companions.status, "approved"),
          ),
        )
        .all()
        .map((row) => row.id),
    );
    return guests.size + persons.size;
  }

  /** Guests without an answer who have a verified address (RSVP-07). */
  reminderRecipients(): { userId: number; name: string; email: string }[] {
    return this.#guests().flatMap((guest) =>
      isReminded(guest) && guest.email !== null
        ? [{ userId: guest.userId, name: guest.name, email: guest.email }]
        : [],
    );
  }

  /**
   * Sends the reminder to every guest without an answer who has a verified address (RSVP-07).
   * A mail that fails does not stop the others; the answer says how many were sent.
   */
  async remind(
    mailer: Mailer,
    publicUrl: string,
    actor: Actor,
    log: (error: unknown) => void,
  ): Promise<{ sent: number }> {
    const eventName = this.#event.get().name ?? "Zappaloo";
    const deadline = this.#deadline();
    const url = `${publicUrl.replace(/\/+$/, "")}/rsvp`;
    let sent = 0;
    for (const recipient of this.reminderRecipients()) {
      try {
        await mailer.send(
          rsvpReminderMail(recipient.email, eventName, recipient.name, deadline, url),
        );
        sent += 1;
      } catch (error) {
        log(error);
      }
    }
    this.#event.audit(actor, "rsvp.remind", { sent });
    return { sent };
  }

  /** The guest table as CSV for the hosts (RSVP-05); contains allergies, so admins only. */
  csv(): string {
    const overview = this.overview();
    // A child who still has a menu of the adults' list is marked (RSVP-19).
    const menuName = (id: number | null, personType: PersonType) => {
      const menu = id === null ? undefined : overview.menus.find((m) => m.id === id);
      if (!menu) return "";
      return personType === "child" && !menu.forChildren
        ? `${menu.name} (Erwachsenenmenü)`
        : menu.name;
    };
    const header = [
      "Name",
      "Typ",
      "Status",
      ...overview.programItems.map((programItem) => programItem.name),
      "Menü",
      ...(overview.songEnabled ? ["Songwunsch"] : []),
      "Allergien",
      "Anmerkungen",
    ];
    const status = { attending: "zugesagt", declined: "abgesagt", none: "ohne Antwort" } as const;
    const lines = overview.guests.flatMap((guest) => [
      [
        guest.name,
        PERSON_TYPE_LABELS[guest.personType],
        status[guest.status],
        ...overview.programItems.map((programItem) => programItemCell(guest, programItem.id)),
        menuName(guest.menuId, guest.personType),
        ...(overview.songEnabled ? [guest.songWish ?? ""] : []),
        guest.allergies ?? "",
        guest.remarks ?? "",
      ],
      // Approved companions follow their guest, marked with an arrow.
      ...overview.companions
        .filter((c) => c.hostUserId === guest.userId && c.status === "approved")
        .map((c) => [
          `↳ ${c.name}`,
          PERSON_TYPE_LABELS[c.personType],
          "bestätigt",
          ...overview.programItems.map((programItem) => programItemCell(c, programItem.id)),
          menuName(c.menuId, c.personType),
          ...(overview.songEnabled ? [""] : []),
          c.allergies ?? "",
          "",
        ]),
    ]);
    return [header, ...lines].map((row) => row.map(csvCell).join(";")).join("\r\n") + "\r\n";
  }
}

/** The places of the example event; the seed creates them before its program items. */
export const EXAMPLE_PLACE_NAMES = [
  "Kirche Muri",
  "Schlossgarten",
  "Landgasthof Linde",
  "Linde, Saal",
] as const;

/**
 * The example RSVP setup of dev and test (`zappaloo event seed-example`, CFG-07). `placeId` gives
 * the id of an example place by its name.
 */
export function seedExampleRsvp(
  rsvp: RsvpService,
  actor: Actor,
  placeId: (name: string) => number,
): void {
  // Program items with their activities: [name, meal, [activity name, start, place, end?][]].
  const programItems: [string, boolean, [string, string, string, string?][]][] = [
    [
      "Trauung",
      false,
      [
        ["Eintreffen", "2027-06-12T11:30:00.000Z", "Kirche Muri"],
        ["Trauung", "2027-06-12T12:00:00.000Z", "Kirche Muri", "2027-06-12T13:00:00.000Z"],
      ],
    ],
    ["Apéro", false, [["Apéro", "2027-06-12T13:30:00.000Z", "Schlossgarten"]]],
    [
      "Dinner",
      true,
      [
        ["Dinner", "2027-06-12T16:30:00.000Z", "Landgasthof Linde"],
        ["Paar-Quiz", "2027-06-12T18:30:00.000Z", "Linde, Saal"],
      ],
    ],
    ["Party", false, [["Party", "2027-06-12T20:00:00.000Z", "Linde, Saal"]]],
  ];
  for (const [name, hasMeal, items] of programItems) {
    rsvp.createProgramItem(
      {
        name,
        hasMeal,
        activities: items.map(([activityName, startsAt, place, endsAt]) => ({
          name: activityName,
          startsAt,
          endsAt: endsAt ?? null,
          placeId: placeId(place),
        })),
      },
      actor,
    );
  }
  for (const name of ["Fleisch", "Vegetarisch", "Vegan"]) rsvp.createMenu(name, actor);
  for (const name of ["Kindermenü", "Pasta"]) rsvp.createMenu(name, actor, true);
  rsvp.setDeadline("2027-05-01", actor);
}
