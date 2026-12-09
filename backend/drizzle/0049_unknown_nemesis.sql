PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_achievements` (
	`event_id` text NOT NULL,
	`id` text NOT NULL,
	`position` integer NOT NULL,
	`title` text NOT NULL,
	`text` text,
	`hint` text,
	`icon` blob,
	`icon_mime` text,
	`trigger_kind` text,
	`trigger_target` text,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`event_id`, `id`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_achievements`("event_id", "id", "position", "title", "text", "hint", "icon", "icon_mime", "trigger_kind", "trigger_target", "updated_at") SELECT "event_id", "id", "position", "title", "text", "hint", "icon", "icon_mime", "trigger_kind", "trigger_target", "updated_at" FROM `achievements`;--> statement-breakpoint
DROP TABLE `achievements`;--> statement-breakpoint
ALTER TABLE `__new_achievements` RENAME TO `achievements`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `achievements_trigger` ON `achievements` (`event_id`,`trigger_kind`,`trigger_target`);