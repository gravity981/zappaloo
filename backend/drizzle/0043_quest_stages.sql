CREATE TABLE `quest_progress` (
	`event_id` text NOT NULL,
	`user_id` integer NOT NULL,
	`quest_id` text NOT NULL,
	`completed_at` integer,
	`reset_at` integer,
	PRIMARY KEY(`event_id`, `user_id`, `quest_id`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`,`user_id`) REFERENCES `memberships`(`event_id`,`user_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`,`quest_id`) REFERENCES `quests`(`event_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `quest_stages` (
	`event_id` text NOT NULL,
	`quest_id` text NOT NULL,
	`position` integer NOT NULL,
	`name` text,
	PRIMARY KEY(`event_id`, `quest_id`, `position`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`event_id`,`quest_id`) REFERENCES `quests`(`event_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_quest_tasks` (
	`event_id` text NOT NULL,
	`quest_id` text NOT NULL,
	`stage` integer NOT NULL,
	`position` integer NOT NULL,
	`kind` text NOT NULL,
	`map_id` text NOT NULL,
	`object_name` text NOT NULL,
	PRIMARY KEY(`event_id`, `quest_id`, `stage`, `position`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`event_id`,`quest_id`,`stage`) REFERENCES `quest_stages`(`event_id`,`quest_id`,`position`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
-- Quests had no editor before story 6.4b: tasks written by hand go into a first stage of their quest.
INSERT INTO `quest_stages`("event_id", "quest_id", "position", "name") SELECT DISTINCT "event_id", "quest_id", 1, NULL FROM `quest_tasks`;--> statement-breakpoint
INSERT INTO `__new_quest_tasks`("event_id", "quest_id", "stage", "position", "kind", "map_id", "object_name") SELECT "event_id", "quest_id", 1, "position", "kind", "map_id", "object_name" FROM `quest_tasks`;--> statement-breakpoint
DROP TABLE `quest_tasks`;--> statement-breakpoint
ALTER TABLE `__new_quest_tasks` RENAME TO `quest_tasks`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_quest_stage_dialogues` (
	`event_id` text NOT NULL,
	`quest_id` text NOT NULL,
	`stage` integer NOT NULL,
	`map_id` text NOT NULL,
	`npc_name` text NOT NULL,
	`dialogue_id` text,
	PRIMARY KEY(`event_id`, `quest_id`, `stage`, `map_id`, `npc_name`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`event_id`,`quest_id`) REFERENCES `quests`(`event_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_quest_stage_dialogues`("event_id", "quest_id", "stage", "map_id", "npc_name", "dialogue_id") SELECT "event_id", "quest_id", "stage", "map_id", "npc_name", "dialogue_id" FROM `quest_stage_dialogues`;--> statement-breakpoint
DROP TABLE `quest_stage_dialogues`;--> statement-breakpoint
ALTER TABLE `__new_quest_stage_dialogues` RENAME TO `quest_stage_dialogues`;