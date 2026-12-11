CREATE TABLE `minigame_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`user_id` integer NOT NULL,
	`minigame_id` text NOT NULL,
	`variant` text NOT NULL,
	`version` text NOT NULL,
	`started_at` integer NOT NULL,
	`state` text NOT NULL,
	`score` real,
	`duration_ms` integer,
	`completed` integer DEFAULT false NOT NULL,
	`new_best` integer DEFAULT false NOT NULL,
	`result_data` text,
	`finished_at` integer,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`,`user_id`) REFERENCES `memberships`(`event_id`,`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `minigame_attempts_by_guest` ON `minigame_attempts` (`event_id`,`minigame_id`,`user_id`,`variant`);