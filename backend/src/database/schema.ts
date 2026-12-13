// Drizzle schema of the application database. Tables are added with the
// features that need them; every change is followed by
// `npm run db:generate -w backend`, which writes a new migration (DATA-04).
// The migrations of stages 1 and 2 were squashed into one before the first release with
// a database (2026-11-10); released migrations are never changed (migration check).
//
// Every event-related table carries an `event_id` that references `events`
// (DATA-02); a test checks this for every table, so a table added later cannot
// forget it.
import {
  blob,
  foreignKey,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";

/**
 * The event of this installation (sw-architecture.md 19.3.1). Name, time zone and default
 * language are empty until the admin has completed the setup.
 */
export const events = sqliteTable("events", {
  id: text("id").primaryKey(),
  name: text("name"),
  /** The name under the home screen icon (PWA-08); null: the event's name, cut. */
  appName: text("app_name"),
  timezone: text("timezone"),
  defaultLanguage: text("default_language"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

/** Feature toggles (CFG-03), changeable at runtime. */
export const eventFeatures = sqliteTable(
  "event_features",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    name: text("name").notNull(),
    enabled: integer("enabled", { mode: "boolean" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.name] })],
);

/** Event settings (CFG-05), changeable at runtime. */
export const eventSettings = sqliteTable(
  "event_settings",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    name: text("name").notNull(),
    value: integer("value", { mode: "boolean" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.name] })],
);

/** Administrative actions: who, what, when (DATA-03). */
export const auditLog = sqliteTable(
  "audit_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    /** "cli", "user:<id>" or "anonymous" (a request without sign-in). */
    actor: text("actor").notNull(),
    action: text("action").notNull(),
    /** JSON object with the details of the action. */
    details: text("details").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("audit_log_event_time").on(table.eventId, table.createdAt)],
);

// --- Accounts and sessions (sw-architecture.md 7.1.1) ----------------------------
// Accounts, sessions and links belong to a person, not to an event: they carry no
// event_id. Only the event membership and its roles do (DATA-02).

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /**
     * Login name, lower case, never changes once set. Null while the account is inactive and was
     * created for an invitation (7.1.2); the unique index allows several empty values.
     */
    username: text("username").unique(),
    /** `inactive`: never activated, cannot sign in; `active`; `blocked` by an admin (ACC-17, ACC-18). */
    status: text("status", { enum: ["inactive", "active", "blocked"] })
      .notNull()
      .default("inactive"),
    displayName: text("display_name").notNull(),
    email: text("email"),
    emailStatus: text("email_status", { enum: ["unverified", "verified"] })
      .notNull()
      .default("unverified"),
    /** argon2id hash string; null until the owner sets a password with a one-time link. */
    passwordHash: text("password_hash"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    // An address can be verified by one account only (ACC-16); unverified ones may repeat.
    uniqueIndex("users_verified_email")
      .on(sql`lower(${table.email})`)
      .where(sql`${table.emailStatus} = 'verified'`),
  ],
);

/** A user's membership of an event; the roles are in `membership_roles`. */
export const memberships = sqliteTable(
  "memberships",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    /** How `vip` was granted (INV-11); null without the role. Cleared when vip is revoked. */
    vipAssignment: text("vip_assignment", { enum: ["invitation_code", "admin_promotion"] }),
    /** Adult or child (RSVP-13); the admin sets it, the guest never sees it. */
    personType: text("person_type", { enum: ["adult", "child"] })
      .notNull()
      .default("adult"),
    /** The id of the figure the user chose in the avatar editor (AVA-02); null until chosen. */
    avatarFigure: text("avatar_figure"),
    /** Whether the account's own figure is shown to others in the world (PRES-16); only an account with `admin` or `staff` can switch it off. */
    showFigure: integer("show_figure", { mode: "boolean" }).notNull().default(true),
    /** The guest chose "Später" in the RSVP: the reminder's badge shows until they answer (RSVP-27). Cleared by the answer. */
    rsvpLater: integer("rsvp_later", { mode: "boolean" }).notNull().default(false),
    /** When the guest last closed the discovery log in the game; entries changed after it show a golden diamond (GAME-58). Null: never closed. */
    discoveriesReadAt: integer("discoveries_read_at", { mode: "timestamp_ms" }),
    /** For `invitation_code`: the invitation that was redeemed. */
    vipInvitationId: integer("vip_invitation_id").references(
      (): AnySQLiteColumn => invitations.id,
      { onDelete: "set null" },
    ),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.userId] })],
);

/** Roles, capabilities and group memberships belong to a membership and go with it. */
const ofMembership = (table: { eventId: AnySQLiteColumn; userId: AnySQLiteColumn }) =>
  foreignKey({
    columns: [table.eventId, table.userId],
    foreignColumns: [memberships.eventId, memberships.userId],
  }).onDelete("cascade");

/** Roles `vip`, `staff`, `admin` of a membership; combinable (sw-architecture.md 8). */
export const membershipRoles = sqliteTable(
  "membership_roles",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["vip", "staff", "admin"] }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId, table.role] }),
    ofMembership(table),
  ],
);

/** Server-side sessions; only the SHA-256 of the cookie's token is stored. */
export const sessions = sqliteTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    csrfToken: text("csrf_token").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    lastUsedAt: integer("last_used_at", { mode: "timestamp_ms" }).notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("sessions_user").on(table.userId)],
);

/** One-time setup, reset and email verification links; only the SHA-256 of the token is stored. */
export const oneTimeLinks = sqliteTable(
  "one_time_links",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    tokenHash: text("token_hash").notNull().unique(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: text("purpose", { enum: ["setup", "reset", "verify"] }).notNull(),
    /** For `verify`: the address the link confirms; it counts only while the profile still has it. */
    email: text("email"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    usedAt: integer("used_at", { mode: "timestamp_ms" }),
  },
  (table) => [index("one_time_links_user").on(table.userId)],
);

// --- Staff capabilities and guest groups (sw-architecture.md 8, 12) ----------------

/** The fixed capabilities of a staff member; an admin switches them on per member (ROLE-06). */
export const membershipCapabilities = sqliteTable(
  "membership_capabilities",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    capability: text("capability", {
      enum: ["editWebsiteContent", "moderateContributions"],
    }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId, table.capability] }),
    ofMembership(table),
  ],
);

/** Guest groups: family, friends, … Independent of roles (GRP-01). */
export const guestGroups = sqliteTable(
  "guest_groups",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    name: text("name").notNull(),
    /** The name in lower case: names are unique per event regardless of case. */
    nameKey: text("name_key").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    uniqueIndex("guest_groups_name").on(table.eventId, table.nameKey),
    // Lets a member row reference the group together with its event.
    uniqueIndex("guest_groups_event").on(table.id, table.eventId),
  ],
);

export const guestGroupMembers = sqliteTable(
  "guest_group_members",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    groupId: integer("group_id")
      .notNull()
      .references(() => guestGroups.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.groupId, table.userId] }),
    index("guest_group_members_user").on(table.userId),
    // The member's event is the group's event, and the member belongs to it.
    foreignKey({
      columns: [table.groupId, table.eventId],
      foreignColumns: [guestGroups.id, guestGroups.eventId],
    }).onDelete("cascade"),
    ofMembership(table),
  ],
);

// --- Invitations (sw-architecture.md 9) ---------------------------------------------

/**
 * Personal invitation codes (INV-01 – INV-06). Only the SHA-256 of the code is stored (INV-02).
 * `status` holds what happened to the code; `expired` is not stored but derived from
 * `expires_at`, so a clock never has to flip a row.
 */
export const invitations = sqliteTable(
  "invitations",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    /** Whom the card is for; suggested as the display name at redemption. */
    guestName: text("guest_name").notNull(),
    note: text("note"),
    codeHash: text("code_hash").notNull().unique(),
    status: text("status", { enum: ["active", "redeemed", "revoked", "replaced"] })
      .notNull()
      .default("active"),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    redeemedAt: integer("redeemed_at", { mode: "timestamp_ms" }),
    /** Null again if the account is deleted; the code stays recorded as redeemed (INV-10). */
    redeemedBy: integer("redeemed_by").references(() => users.id, { onDelete: "set null" }),
    /** For a `replaced` code: the code that took its place. */
    replacedBy: integer("replaced_by").references((): AnySQLiteColumn => invitations.id),
    /** The invited person's account, inactive until the code is redeemed (ACC-17, 7.1.2). */
    userId: integer("user_id").references(() => users.id),
  },
  (table) => [index("invitations_event").on(table.eventId)],
);

// --- Access conditions (sw-architecture.md 11) ----------------------------------------

/** Manual releases an admin has switched on; a `release` condition is true while its key is here. */
export const accessReleases = sqliteTable(
  "access_releases",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    key: text("key").notNull(),
    releasedAt: integer("released_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.key] })],
);

// --- RSVP (sw-architecture.md 7.4, 7.4.1) -------------------------------------------------

/**
 * Program items: what a guest is invited to and answers for (RSVP-02). At most one has the meal. A
 * program item has no time or place of its own; its activities do (WEB-12).
 */
export const programItems = sqliteTable(
  "program_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    name: text("name").notNull(),
    /** The Kürzel of the tables (RSVP-23); null: the first letter of the name. */
    shortCode: text("short_code"),
    hasMeal: integer("has_meal", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("program_items_event").on(table.eventId),
    uniqueIndex("program_items_meal")
      .on(table.eventId)
      .where(sql`${table.hasMeal} = 1`),
  ],
);

/**
 * Activities: what the programme shows (WEB-12). Each belongs to one program item, which keeps at
 * least one (RSVP-17); deleting the item deletes them.
 */
export const activities = sqliteTable(
  "activities",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    programItemId: integer("program_item_id")
      .notNull()
      .references(() => programItems.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startsAt: integer("starts_at", { mode: "timestamp_ms" }).notNull(),
    /** The optional end of the activity (WEB-07); null when it has none. */
    endsAt: integer("ends_at", { mode: "timestamp_ms" }),
    /** The place of the activity (CNT-07); an activity without a place has none. */
    placeId: integer("place_id").references((): AnySQLiteColumn => contentPlaces.id),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("activities_event").on(table.eventId),
    index("activities_program_item").on(table.programItemId),
  ],
);

/** The menu options: one list for adults and one for children (RSVP-03, RSVP-19). */
export const menuOptions = sqliteTable(
  "menu_options",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    name: text("name").notNull(),
    /** The Kürzel of the tables (RSVP-23); null: the first letter of the name. */
    shortCode: text("short_code"),
    /** The children's list; every menu that existed before epic 5.4 is an adults' menu. */
    forChildren: integer("for_children", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("menu_options_event").on(table.eventId)],
);

/** RSVP settings of the event; for now the deadline (RSVP-04). */
export const rsvpConfig = sqliteTable("rsvp_config", {
  eventId: text("event_id")
    .primaryKey()
    .references(() => events.id),
  /** The last day guests can change their RSVP, as `YYYY-MM-DD` in the event's time zone. */
  deadline: text("deadline"),
  /** Whether the RSVP asks for a song wish (RSVP-06); the admin switches it. */
  songEnabled: integer("song_enabled", { mode: "boolean" }).notNull().default(true),
  /** Yes or no per program item (RSVP-11); off: one answer per person, stored for every item. */
  perItem: integer("per_item", { mode: "boolean" }).notNull().default(false),
  /** Whether an added accompanying person waits for the admin's approval (RSVP-12). */
  companionApproval: integer("companion_approval", { mode: "boolean" }).notNull().default(false),
  /** Markdown: the contact information guests see after the RSVP (RSVP-25); empty shows nothing. */
  contact: text("contact").notNull().default(""),
  /** The invitation's title shown with the yes or no in the global mode (RSVP-28); empty: the site's name. */
  invitationTitle: text("invitation_title").notNull().default(""),
});

/** The program items a `vip` is invited to (RSVP-02). */
export const membershipProgramItems = sqliteTable(
  "membership_program_items",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    programItemId: integer("program_item_id")
      .notNull()
      .references(() => programItems.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId, table.programItemId] }),
    ofMembership(table),
  ],
);

/** The RSVP of a guest: one row once they have answered (RSVP-01, RSVP-03, RSVP-06). */
export const rsvpAnswers = sqliteTable(
  "rsvp_answers",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    menuId: integer("menu_id").references(() => menuOptions.id, { onDelete: "set null" }),
    /** Health data: only admins read it (SEC-11). */
    allergies: text("allergies"),
    /** "Anmerkungen" of the main invitee; protected like the allergies (RSVP-20, SEC-11). */
    remarks: text("remarks"),
    songWish: text("song_wish"),
    answeredAt: integer("answered_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.userId] }), ofMembership(table)],
);

/** Yes or no per invited program item (RSVP-01). */
export const rsvpAttendance = sqliteTable(
  "rsvp_attendance",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    programItemId: integer("program_item_id")
      .notNull()
      .references(() => programItems.id, { onDelete: "cascade" }),
    attending: integer("attending", { mode: "boolean" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId, table.programItemId] }),
    ofMembership(table),
  ],
);

// --- Accompanying persons (sw-architecture.md 7.4, 7.4.1; RSVP-08 – RSVP-10) ---------------

/**
 * A person a guest asks to bring: no account, the guest manages the data. The guest's own
 * membership owns the row, so it goes when the guest's account is deleted (RSVP-09).
 */
export const companions = sqliteTable(
  "companions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    hostUserId: integer("host_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Adult or child (RSVP-13); the guest chooses it when adding, the admin changes it. */
    personType: text("person_type", { enum: ["adult", "child"] })
      .notNull()
      .default("adult"),
    /** An optional note for the admin, e.g. "my daughter, 6" (RSVP-10). */
    note: text("note"),
    status: text("status", { enum: ["pending", "approved", "rejected"] })
      .notNull()
      .default("pending"),
    menuId: integer("menu_id").references(() => menuOptions.id, { onDelete: "set null" }),
    /** Health data: only admins and the guest read it (SEC-11). */
    allergies: text("allergies"),
    /** The id of the figure the guest chose for the companion (AVA-02); null until chosen. */
    avatarFigure: text("avatar_figure"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    decidedAt: integer("decided_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    index("companions_host").on(table.hostUserId),
    foreignKey({
      columns: [table.eventId, table.hostUserId],
      foreignColumns: [memberships.eventId, memberships.userId],
    }).onDelete("cascade"),
  ],
);

/** Yes or no per program item for a companion, for the program items the guest is invited to. */
export const companionAttendance = sqliteTable(
  "companion_attendance",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    companionId: integer("companion_id")
      .notNull()
      .references(() => companions.id, { onDelete: "cascade" }),
    programItemId: integer("program_item_id")
      .notNull()
      .references(() => programItems.id, { onDelete: "cascade" }),
    attending: integer("attending", { mode: "boolean" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.companionId, table.programItemId] })],
);

// --- Profiles (sw-architecture.md 3.6; PRES-09, PRES-13 – PRES-15) -----------------------

/** The options of "How I know the couple", one list per event, edited by the admin (PRES-15). */
export const relationOptions = sqliteTable(
  "relation_options",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    name: text("name").notNull(),
    /** The order of the list; the admin's order. */
    position: integer("position").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("relation_options_event").on(table.eventId)],
);

/**
 * What others see of a person: optional photo, greeting and "How I know the couple". One row per person: a guest
 * (`companion_id` null) or one of their companions. The photo is the processed picture itself (256 px, a few
 * kilobytes), so it goes with the row when the account or companion is deleted (ACC-12) and is part of every backup.
 */
export const profiles = sqliteTable(
  "profiles",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    /** The guest, or the host of the companion. */
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    companionId: integer("companion_id").references(() => companions.id, { onDelete: "cascade" }),
    greeting: text("greeting"),
    relationId: integer("relation_id").references(() => relationOptions.id, {
      onDelete: "set null",
    }),
    relationLine: text("relation_line"),
    photo: blob("photo", { mode: "buffer" }),
    photoMime: text("photo_mime"),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    uniqueIndex("profiles_guest")
      .on(table.eventId, table.userId)
      .where(sql`${table.companionId} is null`),
    uniqueIndex("profiles_companion").on(table.companionId),
  ],
);

// --- Seating plan (sw-architecture.md 3.6; PRES-05 – PRES-07, PRES-12) ----------------------

/** The tables of the seating plan, made by the admin: a name and the number of places (PRES-05). */
export const seatingTables = sqliteTable(
  "seating_tables",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    name: text("name").notNull(),
    /** The name in lower case, so that two tables cannot differ by their case only. */
    nameKey: text("name_key").notNull(),
    places: integer("places").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [uniqueIndex("seating_tables_name").on(table.eventId, table.nameKey)],
);

/**
 * The table of a person the admin placed (PRES-05): a guest (`u<user id>`) or an approved companion
 * (`c<companion id>`). A companion without a row follows the guest's table (PRES-07). A table that is deleted takes
 * its rows with it, so its persons have no table.
 */
export const seatingAssignments = sqliteTable(
  "seating_assignments",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    personKey: text("person_key").notNull(),
    tableId: integer("table_id")
      .notNull()
      .references(() => seatingTables.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.personKey] })],
);

/** When guests see the seating plan (PRES-06); without a row, or with no date, it stays hidden. */
export const seatingConfig = sqliteTable("seating_config", {
  eventId: text("event_id")
    .primaryKey()
    .references(() => events.id),
  visibleFrom: integer("visible_from", { mode: "timestamp_ms" }),
});

// --- Dialogues (sw-architecture.md 6.2, 14.4; CNT-02, CNT-03, CNT-08, CNT-09, CNT-12) -----------------

/**
 * A dialogue of the game world: the name of the figure, a greeting for the speech bubble and lines in Markdown that the
 * guest taps through, with an optional portrait picture. The id ("Kennung") is the `contentId` of Tiled presets; it is
 * suggested from the name when the dialogue is created, and the admin can change it later (CNT-12). The admin edits the
 * dialogue in Erlebniswelt › Dialoge.
 */
export const dialogues = sqliteTable(
  "dialogues",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    id: text("id").notNull(),
    npcName: text("npc_name").notNull(),
    /** The greeting in the speech bubble of the object or NPC that shows the dialogue; null: no speech bubble (CNT-09). */
    greeting: text("greeting"),
    /** Whether this is the welcome dialogue that opens once on the first entry; at most one per event (GAME-17). */
    welcome: integer("welcome", { mode: "boolean" }).notNull().default(false),
    /** The lines as a JSON array of Markdown texts. */
    lines: text("lines").notNull(),
    /** The portrait the dialogue shows on the left of its box, picked from the portraits of the event (CNT-11); null: none. */
    portraitId: integer("portrait_id").references((): AnySQLiteColumn => portraits.id),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.id] })],
);

/**
 * A portrait of the dialogue library (CNT-11): a name for the admin's list and the picture as uploaded (at most 1 MB and
 * 512 pixels per side, kept unchanged so that pixel art stays crisp, CNT-08). Dialogues pick one of them or none, as
 * pages pick places (CNT-07); one in use cannot be deleted. `updatedAt` is the version in the picture's address.
 */
export const portraits = sqliteTable(
  "portraits",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    name: text("name").notNull(),
    picture: blob("picture", { mode: "buffer" }).notNull(),
    mime: text("mime").notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("portraits_event").on(table.eventId)],
);

// --- Waiting page (sw-architecture.md 10.4; ACS-11, ACS-13) -------------------------------

/** The waiting page's settings: opening date, countdown switch and the admin's own texts. */
export const waitingConfig = sqliteTable("waiting_config", {
  eventId: text("event_id")
    .primaryKey()
    .references(() => events.id),
  openingAt: integer("opening_at", { mode: "timestamp_ms" }),
  countdownEnabled: integer("countdown_enabled", { mode: "boolean" }).notNull().default(false),
  /** Null: the default text. */
  textNone: text("text_none"),
  textAttending: text("text_attending"),
  textDeclined: text("text_declined"),
});

// --- Privacy notice (sw-architecture.md 24; SEC-09) ---------------------------------------

/** The admin's own privacy notice as Markdown; without a row the default text is used. */
export const privacyNotice = sqliteTable("privacy_notice", {
  eventId: text("event_id")
    .primaryKey()
    .references(() => events.id),
  markdown: text("markdown").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

/**
 * The copyright line of the footer (LIC-02; sw-architecture.md 19.6). No row means the default
 * `© <year> <event name>`; an empty text hides the line.
 */
export const footerNotice = sqliteTable("footer_notice", {
  eventId: text("event_id")
    .primaryKey()
    .references(() => events.id),
  copyright: text("copyright").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

// --- Content base (sw-architecture.md 6.2; CNT-01 – CNT-05, LANG-02) -----------------------

/**
 * A page of the website, addressed as `/p/<slug>`. Its title and text are in `content_texts`
 * under the item `page:<id>`. Positions are the order of the list, from 0.
 */
export const contentPages = sqliteTable(
  "content_pages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    slug: text("slug").notNull(),
    /** "In «Mehr» sichtbar". A hidden page is still reached by its address. */
    inMore: integer("in_more", { mode: "boolean" }).notNull(),
    position: integer("position").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    uniqueIndex("content_pages_slug").on(table.eventId, table.slug),
    index("content_pages_order").on(table.eventId, table.position),
  ],
);

/**
 * A content text per language key (LANG-02). `item` is `start` for the welcome text of the
 * start page or `page:<id>` for a page. Titles are empty for the start page.
 */
export const contentTexts = sqliteTable(
  "content_texts",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    item: text("item").notNull(),
    language: text("language").notNull(),
    title: text("title").notNull(),
    markdown: text("markdown").notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.item, table.language] })],
);

/**
 * An image uploaded in the content editor (CNT-06). The file lies in
 * `$DATA_DIR/events/<event>/content/` under `fileName`; `mime` is the type found by its content.
 */
export const contentImages = sqliteTable("content_images", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  eventId: text("event_id")
    .notNull()
    .references(() => events.id),
  /** Whose the image is: `start`, `page:<id>` or `place:<id>` (the map image of a place). */
  item: text("item").notNull().default("start"),
  fileName: text("file_name").notNull(),
  mime: text("mime").notNull(),
  bytes: integer("bytes").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

/**
 * A place (CNT-07): program items and pages refer to it. The map image is optional; the link
 * opens Google Maps in a new tab and is never embedded.
 */
export const contentPlaces = sqliteTable(
  "content_places",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    name: text("name").notNull(),
    address: text("address"),
    mapsUrl: text("maps_url"),
    mapImageId: integer("map_image_id").references(() => contentImages.id),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("content_places_event").on(table.eventId)],
);

/** The places a page lists as cards next to its text (CNT-07). */
export const contentPagePlaces = sqliteTable(
  "content_page_places",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    pageId: integer("page_id")
      .notNull()
      .references(() => contentPages.id),
    placeId: integer("place_id")
      .notNull()
      .references(() => contentPlaces.id),
  },
  (table) => [primaryKey({ columns: [table.pageId, table.placeId] })],
);

/**
 * The settings of the start page (sw-architecture.md 5.6, WEB-10, WEB-11): the hero image (one of
 * the start page's images, with its alt text) and the countdown switch (default on).
 */
export const contentStart = sqliteTable("content_start", {
  eventId: text("event_id")
    .primaryKey()
    .references(() => events.id),
  heroImageId: integer("hero_image_id").references(() => contentImages.id),
  heroAlt: text("hero_alt"),
  countdown: integer("countdown", { mode: "boolean" }).notNull().default(true),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

/**
 * The active theme of the event (sw-architecture.md 19.7, THM-04): one row. Its files lie in
 * `$DATA_DIR/events/<event>/theme/<importId>/`; the platform's default theme has no row.
 */
export const themeActive = sqliteTable("theme_active", {
  eventId: text("event_id")
    .primaryKey()
    .references(() => events.id),
  importId: text("import_id").notNull(),
  name: text("name").notNull(),
  formatVersion: integer("format_version").notNull(),
  importedAt: integer("imported_at", { mode: "timestamp_ms" }).notNull(),
  /** The seven colours as JSON. */
  colors: text("colors").notNull(),
  /** The fonts as JSON, or null when the package names none. */
  fonts: text("fonts"),
  /** The waiting card's colours as JSON, or null when the package names none (19.7). */
  waiting: text("waiting"),
});

/**
 * The world packages of an event (sw-architecture.md 14.4, MAP-09): the active world and the previous
 * one, which a rollback makes active again. One row per role, so there is at most one of each.
 */
export const worldPackages = sqliteTable(
  "world_packages",
  {
    importId: text("import_id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    role: text("role", { enum: ["active", "previous"] }).notNull(),
    name: text("name").notNull(),
    formatVersion: integer("format_version").notNull(),
    startMap: text("start_map").notNull(),
    tileWidth: integer("tile_width").notNull(),
    tileHeight: integer("tile_height").notNull(),
    importedAt: integer("imported_at", { mode: "timestamp_ms" }).notNull(),
    /** The map summaries as JSON: each map's id, name, and the counts of its clickable objects and portals. */
    maps: text("maps").notNull(),
    /** The figures a guest can choose (`avatar/figures.json`) as JSON. */
    avatar: text("avatar").notNull(),
    /** Whether the package has a door scene of its own. */
    hasDoor: integer("has_door", { mode: "boolean" }).notNull(),
    /** The warnings of the import as JSON. */
    warnings: text("warnings").notNull(),
  },
  (table) => [uniqueIndex("world_packages_role").on(table.eventId, table.role)],
);

/**
 * The actions the admin assigned to clickable objects (sw-architecture.md 14.2, MAP-15): one row per object of
 * a map, keyed by the map's id and the object's Tiled name, so an assignment survives a new import of the world.
 * The row replaces the preset of the Tiled file; without a row the preset applies.
 */
export const worldObjectActions = sqliteTable(
  "world_object_actions",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    mapId: text("map_id").notNull(),
    objectName: text("object_name").notNull(),
    /** The action as JSON (`worldActionSchema`). */
    action: text("action").notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.mapId, table.objectName] })],
);

/**
 * The clickable objects and NPCs whose edge indicator and label the admin turned off (sw-architecture.md 14.4,
 * GAME-26, GAME-41): a row per map id and object or NPC name, so the setting survives a new import. Without a row
 * the indicator and label are shown. For less important information or surprises.
 */
export const worldHiddenIndicators = sqliteTable(
  "world_hidden_indicators",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    mapId: text("map_id").notNull(),
    objectName: text("object_name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.mapId, table.objectName] })],
);

/**
 * The collectibles a guest has picked up (sw-architecture.md 14.4, GAME-47): a row per user account, map id and
 * object name, with the time of the find, so a find survives reloads, devices and a new import while the key
 * exists. Finds of objects that are no longer in the active world are kept and not served.
 */
export const worldCollectibleFinds = sqliteTable(
  "world_collectible_finds",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mapId: text("map_id").notNull(),
    objectName: text("object_name").notNull(),
    /**
     * The set the item belonged to when it was found, so that a reset of the set (MAP-26) also deletes finds of items a
     * newer package no longer has. Null for finds stored before story 6.2j (unreleased, development data only).
     */
    setId: text("set_id"),
    foundAt: integer("found_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId, table.mapId, table.objectName] }),
    ofMembership(table),
  ],
);

/**
 * The NPCs a guest has talked to (sw-architecture.md 14.4, QST-03): a row per user account, map id and NPC name, with
 * the time of the first and of the last talk. The game reports a talk when it opens the NPC's dialogue. Talks of NPCs
 * that are no longer in the active world are kept and not served.
 */
export const worldNpcTalks = sqliteTable(
  "world_npc_talks",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mapId: text("map_id").notNull(),
    npcName: text("npc_name").notNull(),
    firstTalkAt: integer("first_talk_at", { mode: "timestamp_ms" }).notNull(),
    lastTalkAt: integer("last_talk_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId, table.mapId, table.npcName] }),
    ofMembership(table),
  ],
);

/**
 * The guests a player has met (sw-architecture.md 3.9, ACH-08): a row per user account and guest, `u<user id>` or
 * `c<companion id>` as the world names its figures, with the time the player first opened the guest's dialogue. The
 * key is no foreign key: a guest who is later deleted or no longer appears still counts. The admin's reset (ACH-09)
 * and the deletion of the account delete the rows.
 */
export const worldGuestsMet = sqliteTable(
  "world_guests_met",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    guestKey: text("guest_key").notNull(),
    metAt: integer("met_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId, table.guestKey] }),
    ofMembership(table),
  ],
);

/**
 * The quests of the event (sw-architecture.md 3.10, QST-01): defined in the admin area, not in the world package, and
 * ordered by `position`. A quest with a start map and NPC begins with a talk to that NPC (QST-06). Tasks and stage
 * dialogues name collectibles and NPCs by map id and object name, so they survive a new package (MAP-15).
 */
export const quests = sqliteTable(
  "quests",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    id: text("id").notNull(),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    startMapId: text("start_map_id"),
    startNpcName: text("start_npc_name"),
    /** The hint for guests while the quest has no progress (QST-10); null is none. */
    startHint: text("start_hint"),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.id] }),
    index("quests_order").on(table.eventId, table.position),
  ],
);

/**
 * The stages of a quest, in the admin's order (QST-01, QST-02): `position` is the stage's number, from 1. The name is
 * optional and only the admin sees it; empty, the editor shows "Stufe n" (decided 2026-12-02, epic 6.4). The hint is
 * optional and shown to guests in the discovery log while the stage is current (QST-08, story 7.3b).
 */
export const questStages = sqliteTable(
  "quest_stages",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    questId: text("quest_id").notNull(),
    position: integer("position").notNull(),
    name: text("name"),
    /** The hint for guests while the stage is current (QST-08); null is none. */
    hint: text("hint"),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.questId, table.position] }),
    foreignKey({
      columns: [table.eventId, table.questId],
      foreignColumns: [quests.eventId, quests.id],
    }).onDelete("cascade"),
  ],
);

/**
 * The tasks of a stage of a quest, in the admin's order: `collect` a collectible or `talk` to an NPC (QST-02). The tasks
 * of a stage count in any order.
 */
export const questTasks = sqliteTable(
  "quest_tasks",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    questId: text("quest_id").notNull(),
    /** The stage's number (`quest_stages.position`). */
    stage: integer("stage").notNull(),
    position: integer("position").notNull(),
    kind: text("kind", { enum: ["collect", "talk"] }).notNull(),
    mapId: text("map_id").notNull(),
    objectName: text("object_name").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.questId, table.stage, table.position] }),
    foreignKey({
      columns: [table.eventId, table.questId, table.stage],
      foreignColumns: [questStages.eventId, questStages.questId, questStages.position],
    }).onDelete("cascade"),
  ],
);

/**
 * The entry an NPC has at a state of a quest (QST-04, decision 12 of epic 6.4): the state is 0 for "nicht begonnen"
 * (only in a quest with a start), 1 … n for the stages and n + 1 for "abgeschlossen". The entry is a dialogue, named by
 * its id, or null for "normal action" (the NPC's action of the Objekte tab). A state without a row keeps the entry of
 * the state before. A dialogue named here cannot be deleted (decided 2026-12-02, mock question 73).
 */
export const questStageDialogues = sqliteTable(
  "quest_stage_dialogues",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    questId: text("quest_id").notNull(),
    stage: integer("stage").notNull(),
    mapId: text("map_id").notNull(),
    npcName: text("npc_name").notNull(),
    dialogueId: text("dialogue_id"),
  },
  (table) => [
    primaryKey({
      columns: [table.eventId, table.questId, table.stage, table.mapId, table.npcName],
    }),
    foreignKey({
      columns: [table.eventId, table.questId],
      foreignColumns: [quests.eventId, quests.id],
    }).onDelete("cascade"),
  ],
);

/**
 * A guest's stored state of a quest (sw-architecture.md 3.10, QST-02, QST-07): the time the quest was completed, which
 * stays when the finds of its collectibles are reset in Sammelobjekte, and the time of the admin's last reset of the
 * quest for this guest, before which talks no longer count for this quest. The stage the guest has reached is stored
 * with the moment it became current (decision 16): progress never goes back, and a talk counts for a stage only when
 * it is later than that moment. A row exists once any of them is set.
 */
export const questProgress = sqliteTable(
  "quest_progress",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questId: text("quest_id").notNull(),
    completedAt: integer("completed_at", { mode: "timestamp_ms" }),
    resetAt: integer("reset_at", { mode: "timestamp_ms" }),
    /** The stage the guest has reached (1 … n) and the moment it became current (decision 16); null: none stored. */
    stage: integer("stage"),
    stageAt: integer("stage_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId, table.questId] }),
    ofMembership(table),
    foreignKey({
      columns: [table.eventId, table.questId],
      foreignColumns: [quests.eventId, quests.id],
    }).onDelete("cascade"),
  ],
);

/**
 * The achievements a user has unlocked (sw-architecture.md 3.9, ACH-02): a row per user account and achievement id
 * (`collectibles:<set>` for a collectible set, ACH-03), with the time it was unlocked. An unlock stays when a new
 * package adds items to the set; a reset of the guest's finds of the set (MAP-26) deletes it.
 */
export const achievementUnlocks = sqliteTable(
  "achievement_unlocks",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    achievementId: text("achievement_id").notNull(),
    unlockedAt: integer("unlocked_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId, table.achievementId] }),
    ofMembership(table),
  ],
);

/**
 * The achievements of the event (sw-architecture.md 3.9, ACH-06) in the admin's order, each with exactly one trigger:
 * the kind (`collectibles`: a complete collectible set; story 6.4d.3 adds `quest`) and its target (the set id). The id
 * of one made from a set before story 6.4d.1 is `collectibles:<set>`, so the stored unlocks stay valid. The icon is
 * kept as uploaded or copied (like a dialogue portrait, CNT-08); the trigger is unique, so a set is the trigger of at
 * most one achievement.
 */
export const achievements = sqliteTable(
  "achievements",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    id: text("id").notNull(),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    text: text("text"),
    hint: text("hint"),
    icon: blob("icon", { mode: "buffer" }),
    iconMime: text("icon_mime"),
    triggerKind: text("trigger_kind"),
    triggerTarget: text("trigger_target"),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.id] }),
    uniqueIndex("achievements_trigger").on(table.eventId, table.triggerKind, table.triggerTarget),
  ],
);

/**
 * The optional icons of the discovery log (QST-09, MAP-39, story 7.3g): one PNG per quest or per collectible set, by the
 * quest's or the set's id, so a set's icon survives a new world package while the id stays. Kept as uploaded (like an
 * achievement's icon, ACH-06, but a row of its own); a deleted quest takes its icon with it.
 */
export const discoveryIcons = sqliteTable(
  "discovery_icons",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    /** `quest` or `set`. */
    kind: text("kind", { enum: ["quest", "set"] }).notNull(),
    targetId: text("target_id").notNull(),
    icon: blob("icon", { mode: "buffer" }).notNull(),
    iconMime: text("icon_mime").notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.kind, table.targetId] })],
);

/**
 * The admin's settings of a collectible set (MAP-40, MAP-41, MAP-42, epic 7.4), by the set's id, so they survive a new
 * world package while the id stays: an optional title (null: the package's label), an optional hint for the discovery
 * log, and whether the set is in the discoveries. A set without a row has the defaults (no title, no hint, shown). A
 * row of its own and not columns of `discovery_icons`, because that table's icon is required.
 */
export const collectibleSetSettings = sqliteTable(
  "collectible_set_settings",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    setId: text("set_id").notNull(),
    title: text("title"),
    hint: text("hint"),
    shown: integer("shown", { mode: "boolean" }).notNull().default(true),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.setId] })],
);

/** Data steps that migrations cannot do in SQL (they need files): a row per event and step once it has run. */
export const dataSteps = sqliteTable(
  "data_steps",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    name: text("name").notNull(),
    doneAt: integer("done_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.name] })],
);

/**
 * LEGACY, read once by the step `migrateSetAchievements` (story 6.4d.1); kept by story 6.4d.2 so that an update from
 * v3.0.0 keeps the admin's texts, and dropped by a later story once a release has run the step. The admin's texts of a
 * set's achievement (ACH-05), by its id. A null column means the default: the set's label as the title.
 */
export const achievementTexts = sqliteTable(
  "achievement_texts",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    achievementId: text("achievement_id").notNull(),
    title: text("title"),
    text: text("text"),
    hint: text("hint"),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.achievementId] })],
);

/**
 * The imported minigames of an event (sw-architecture.md 4.7, MG-17, MG-21): one row per game, identified by the
 * `id` of its manifest. A known id replaces the row's import and keeps its switch. The package's files lie in
 * `$DATA_DIR/events/<event>/minigames/<id>/<importId>/`. Removing a game deletes the row; its results and progress
 * (stories 7d and 7.1) are keyed by the id alone, so they stay hidden until the same id is imported again.
 */
export const minigames = sqliteTable(
  "minigames",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    /** The `id` of the manifest. */
    id: text("id").notNull(),
    importId: text("import_id").notNull(),
    /** The manifest of the imported version as JSON. */
    manifest: text("manifest").notNull(),
    /** The "Aktiv" switch: off for a new game, kept when a new version is imported (MG-21). */
    active: integer("active", { mode: "boolean" }).notNull(),
    importedAt: integer("imported_at", { mode: "timestamp_ms" }).notNull(),
    /** The size of the unpacked files in bytes. */
    sizeBytes: integer("size_bytes").notNull(),
    /** The warnings of the import as JSON. */
    warnings: text("warnings").notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.id] })],
);

/**
 * The attempts at the minigames (sw-architecture.md 4.4, MG-05, MG-06): one generic table for every game. An attempt
 * is `open` from its start, `finished` once its result was accepted (then `score`, `durationMs`, `completed`,
 * `resultData` and `finishedAt` are set) or `abandoned` (a new start closed it, or a result outside the plausible
 * bounds). The game's id is no foreign key: the results stay, hidden, when a game is removed, and count again when
 * the same id is imported again. They belong to the membership and go with it (SEC-08).
 */
export const minigameAttempts = sqliteTable(
  "minigame_attempts",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    minigameId: text("minigame_id").notNull(),
    /** The variant, `""` for a game without variants. */
    variant: text("variant").notNull(),
    /** The version of the game when the attempt started. */
    version: text("version").notNull(),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
    state: text("state", { enum: ["open", "finished", "abandoned"] }).notNull(),
    score: real("score"),
    /** Measured by the server, from the start to the result (MG-05). */
    durationMs: integer("duration_ms"),
    completed: integer("completed", { mode: "boolean" }).notNull().default(false),
    /** Whether the result was a new personal best of its variant when it was accepted. */
    newBest: integer("new_best", { mode: "boolean" }).notNull().default(false),
    /** The game's own data of the result as JSON, at most 4 KB. */
    resultData: text("result_data"),
    finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    index("minigame_attempts_by_guest").on(
      table.eventId,
      table.minigameId,
      table.userId,
      table.variant,
    ),
    ofMembership(table),
  ],
);

/**
 * The saved progress of the minigames (sw-architecture.md 4.5, MG-23): one value per guest and game, at most 64 KB of
 * JSON, with the version of the game that saved it. As for the attempts, the game's id is no foreign key: progress
 * stays, hidden, when a game is removed and is kept when a new version is imported. It belongs to the membership and
 * goes with it (SEC-08).
 */
export const minigameProgress = sqliteTable(
  "minigame_progress",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    minigameId: text("minigame_id").notNull(),
    /** The game's value as JSON. */
    data: text("data").notNull(),
    /** The version of the game that saved it. */
    version: text("version").notNull(),
    savedAt: integer("saved_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId, table.minigameId] }),
    ofMembership(table),
  ],
);
