CREATE TABLE `customer_recipients` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`customer_key` text NOT NULL,
	`email` text NOT NULL,
	`created_at` text NOT NULL
);
