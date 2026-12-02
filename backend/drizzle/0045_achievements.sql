CREATE TABLE `achievements` (
	`event_id` text NOT NULL,
	`id` text NOT NULL,
	`position` integer NOT NULL,
	`title` text NOT NULL,
	`text` text,
	`hint` text,
	`icon` blob,
	`icon_mime` text,
	`trigger_kind` text NOT NULL,
	`trigger_target` text NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`event_id`, `id`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `achievements_trigger` ON `achievements` (`event_id`,`trigger_kind`,`trigger_target`);--> statement-breakpoint
CREATE TABLE `data_steps` (
	`event_id` text NOT NULL,
	`name` text NOT NULL,
	`done_at` integer NOT NULL,
	PRIMARY KEY(`event_id`, `name`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action
);
