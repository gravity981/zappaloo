CREATE TABLE `world_collectible_finds` (
	`event_id` text NOT NULL,
	`user_id` integer NOT NULL,
	`map_id` text NOT NULL,
	`object_name` text NOT NULL,
	`found_at` integer NOT NULL,
	PRIMARY KEY(`event_id`, `user_id`, `map_id`, `object_name`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`,`user_id`) REFERENCES `memberships`(`event_id`,`user_id`) ON UPDATE no action ON DELETE cascade
);
