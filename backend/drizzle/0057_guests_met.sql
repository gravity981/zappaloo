CREATE TABLE `world_guests_met` (
	`event_id` text NOT NULL,
	`user_id` integer NOT NULL,
	`guest_key` text NOT NULL,
	`met_at` integer NOT NULL,
	PRIMARY KEY(`event_id`, `user_id`, `guest_key`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`,`user_id`) REFERENCES `memberships`(`event_id`,`user_id`) ON UPDATE no action ON DELETE cascade
);
