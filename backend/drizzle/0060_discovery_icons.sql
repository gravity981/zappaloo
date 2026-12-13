CREATE TABLE `discovery_icons` (
	`event_id` text NOT NULL,
	`kind` text NOT NULL,
	`target_id` text NOT NULL,
	`icon` blob NOT NULL,
	`icon_mime` text NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`event_id`, `kind`, `target_id`),
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action
);
