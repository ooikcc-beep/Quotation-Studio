CREATE TABLE `quotation_reservations` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`number` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `quotation_reservations_number_unique` ON `quotation_reservations` (`number`);