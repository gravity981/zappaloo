CREATE TABLE `quest_stage_dialogues` (
	`event_id` text NOT NULL,
	`quest_id` text NOT NULL,
	`stage` integer NOT NULL,
	`map_id` text NOT NULL,
	`npc_name` text NOT NULL,
	`dialogue_id` text NOT NULL,
	PRIMARY KEY(`event_id`, `quest_id`, `stage`, `map_id`, `npc_name`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`event_id`,`quest_id`) REFERENCES `quests`(`event_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `quest_tasks` (
	`event_id` text NOT NULL,
	`quest_id` text NOT NULL,
	`position` integer NOT NULL,
	`kind` text NOT NULL,
	`map_id` text NOT NULL,
	`object_name` text NOT NULL,
	`after_others` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`event_id`, `quest_id`, `position`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`event_id`,`quest_id`) REFERENCES `quests`(`event_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `quests` (
	`event_id` text NOT NULL,
	`id` text NOT NULL,
	`position` integer NOT NULL,
	`title` text NOT NULL,
	`start_map_id` text,
	`start_npc_name` text,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`event_id`, `id`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `quests_order` ON `quests` (`event_id`,`position`);--> statement-breakpoint
CREATE TABLE `world_npc_talks` (
	`event_id` text NOT NULL,
	`user_id` integer NOT NULL,
	`map_id` text NOT NULL,
	`npc_name` text NOT NULL,
	`first_talk_at` integer NOT NULL,
	`last_talk_at` integer NOT NULL,
	PRIMARY KEY(`event_id`, `user_id`, `map_id`, `npc_name`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`,`user_id`) REFERENCES `memberships`(`event_id`,`user_id`) ON UPDATE no action ON DELETE cascade
);
