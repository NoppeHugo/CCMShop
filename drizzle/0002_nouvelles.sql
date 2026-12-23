CREATE TABLE `nouvelles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cle` text NOT NULL,
	`sujet` text NOT NULL,
	`texte` text NOT NULL,
	`destinataires` integer NOT NULL,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `nouvelles_cle_unique` ON `nouvelles` (`cle`);