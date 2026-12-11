CREATE TABLE `minigame_progress` (
	`event_id` text NOT NULL,
	`user_id` integer NOT NULL,
	`minigame_id` text NOT NULL,
	`data` text NOT NULL,
	`version` text NOT NULL,
	`saved_at` integer NOT NULL,
	PRIMARY KEY(`event_id`, `user_id`, `minigame_id`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`,`user_id`) REFERENCES `memberships`(`event_id`,`user_id`) ON UPDATE no action ON DELETE cascade
);
