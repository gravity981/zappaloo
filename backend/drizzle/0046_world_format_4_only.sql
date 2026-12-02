DELETE FROM `world_packages` WHERE `format_version` < 4;--> statement-breakpoint
UPDATE `world_packages` SET `role` = 'active' WHERE `role` = 'previous' AND NOT EXISTS (SELECT 1 FROM `world_packages` AS `other` WHERE `other`.`event_id` = `world_packages`.`event_id` AND `other`.`role` = 'active');
