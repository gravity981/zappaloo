CREATE TABLE `collectible_set_settings` (
	`event_id` text NOT NULL,
	`set_id` text NOT NULL,
	`title` text,
	`hint` text,
	`shown` integer DEFAULT true NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`event_id`, `set_id`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `quests` ADD `start_hint` text;