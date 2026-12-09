ALTER TABLE `memberships` ADD `rsvp_later` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Guests who redeemed an invitation before this release and have not answered count as having chosen "Später" (RSVP-27).
-- An invited guest's account exists before the code is redeemed (ACC-17), inactive: only an account that is no longer
-- inactive has redeemed it.
UPDATE `memberships` SET `rsvp_later` = 1 WHERE `vip_assignment` = 'invitation_code' AND EXISTS (SELECT 1 FROM `users` WHERE `users`.`id` = `memberships`.`user_id` AND `users`.`status` <> 'inactive') AND NOT EXISTS (SELECT 1 FROM `rsvp_answers` WHERE `rsvp_answers`.`event_id` = `memberships`.`event_id` AND `rsvp_answers`.`user_id` = `memberships`.`user_id`);
