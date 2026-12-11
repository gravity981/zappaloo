CREATE TABLE `minigames` (
	`event_id` text NOT NULL,
	`id` text NOT NULL,
	`import_id` text NOT NULL,
	`manifest` text NOT NULL,
	`active` integer NOT NULL,
	`imported_at` integer NOT NULL,
	`size_bytes` integer NOT NULL,
	`warnings` text NOT NULL,
	PRIMARY KEY(`event_id`, `id`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action
);
