CREATE TABLE `portraits` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`event_id` text NOT NULL,
	`name` text NOT NULL,
	`picture` blob NOT NULL,
	`mime` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `portraits_event` ON `portraits` (`event_id`);--> statement-breakpoint
ALTER TABLE `dialogues` ADD `portrait_id` integer REFERENCES portraits(id);--> statement-breakpoint
-- CNT-11: one portrait per distinct picture of each event (identical bytes and type are one picture), named after the
-- figure name of the first dialogue (by id) that has it; the dialogues then point to it.
INSERT INTO `portraits` (`event_id`, `name`, `picture`, `mime`, `updated_at`)
SELECT `d`.`event_id`, `d`.`npc_name`, `d`.`portrait`, `d`.`portrait_mime`, `d`.`updated_at`
FROM `dialogues` AS `d`
WHERE `d`.`portrait` IS NOT NULL AND `d`.`portrait_mime` IS NOT NULL
  AND `d`.`id` = (
    SELECT MIN(`first`.`id`) FROM `dialogues` AS `first`
    WHERE `first`.`event_id` = `d`.`event_id` AND `first`.`portrait` = `d`.`portrait` AND `first`.`portrait_mime` = `d`.`portrait_mime`
  )
ORDER BY `d`.`event_id`, `d`.`id`;--> statement-breakpoint
UPDATE `dialogues` SET `portrait_id` = (
  SELECT `p`.`id` FROM `portraits` AS `p`
  WHERE `p`.`event_id` = `dialogues`.`event_id` AND `p`.`picture` = `dialogues`.`portrait` AND `p`.`mime` = `dialogues`.`portrait_mime`
) WHERE `portrait` IS NOT NULL AND `portrait_mime` IS NOT NULL;--> statement-breakpoint
ALTER TABLE `dialogues` DROP COLUMN `portrait`;--> statement-breakpoint
ALTER TABLE `dialogues` DROP COLUMN `portrait_mime`;