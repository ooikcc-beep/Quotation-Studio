CREATE TABLE `companies` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`address` text DEFAULT '' NOT NULL,
	`contact` text DEFAULT '' NOT NULL,
	`letterhead_id` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `staff_accounts` ADD `company_id` text DEFAULT 'twister' NOT NULL;--> statement-breakpoint
ALTER TABLE `staff_accounts` ADD `role` text DEFAULT 'staff' NOT NULL;