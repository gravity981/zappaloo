PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_quest_tasks` (
	`event_id` text NOT NULL,
	`quest_id` text NOT NULL,
	`position` integer NOT NULL,
	`kind` text NOT NULL,
	`map_id` text NOT NULL,
	`object_name` text NOT NULL,
	`after_others` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`event_id`, `quest_id`, `position`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`event_id`,`quest_id`) REFERENCES `quests`(`event_id`,`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "quest_tasks_after_others_talk" CHECK("__new_quest_tasks"."after_others" = 0 OR "__new_quest_tasks"."kind" = 'talk')
);
--> statement-breakpoint
INSERT INTO `__new_quest_tasks`("event_id", "quest_id", "position", "kind", "map_id", "object_name", "after_others") SELECT "event_id", "quest_id", "position", "kind", "map_id", "object_name", "after_others" FROM `quest_tasks`;--> statement-breakpoint
DROP TABLE `quest_tasks`;--> statement-breakpoint
ALTER TABLE `__new_quest_tasks` RENAME TO `quest_tasks`;--> statement-breakpoint
PRAGMA foreign_keys=ON;