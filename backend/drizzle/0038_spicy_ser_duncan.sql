CREATE TABLE `achievement_texts` (
	`event_id` text NOT NULL,
	`achievement_id` text NOT NULL,
	`title` text,
	`text` text,
	`hint` text,
	PRIMARY KEY(`event_id`, `achievement_id`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `achievement_unlocks` (
	`event_id` text NOT NULL,
	`user_id` integer NOT NULL,
	`achievement_id` text NOT NULL,
	`unlocked_at` integer NOT NULL,
	PRIMARY KEY(`event_id`, `user_id`, `achievement_id`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`,`user_id`) REFERENCES `memberships`(`event_id`,`user_id`) ON UPDATE no action ON DELETE cascade
);
