CREATE TABLE `abonnements_push` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`utilisateur_id` integer NOT NULL,
	`endpoint` text NOT NULL,
	`p256dh` text NOT NULL,
	`auth` text NOT NULL,
	`appareil` text DEFAULT '' NOT NULL,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `abonnements_push_endpoint_unique` ON `abonnements_push` (`endpoint`);--> statement-breakpoint
CREATE TABLE `abonnes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`prenom` text DEFAULT '' NOT NULL,
	`origine` text DEFAULT 'site' NOT NULL,
	`jeton` text NOT NULL,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL,
	`desinscrit_le` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `abonnes_email_unique` ON `abonnes` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `abonnes_jeton_unique` ON `abonnes` (`jeton`);--> statement-breakpoint
CREATE TABLE `bijoux` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`nom` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`prix_cents` integer NOT NULL,
	`categorie_id` integer,
	`statut` text DEFAULT 'brouillon' NOT NULL,
	`piece_unique` integer DEFAULT false NOT NULL,
	`vedette` integer DEFAULT false NOT NULL,
	`seuil_alerte` integer DEFAULT 1 NOT NULL,
	`matieres` text DEFAULT '' NOT NULL,
	`dimensions` text DEFAULT '' NOT NULL,
	`entretien` text DEFAULT '' NOT NULL,
	`poids_grammes` integer DEFAULT 40 NOT NULL,
	`exemple` integer DEFAULT false NOT NULL,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL,
	`maj_le` integer DEFAULT (unixepoch()) NOT NULL,
	`publie_le` integer,
	FOREIGN KEY (`categorie_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `bijoux_slug_unique` ON `bijoux` (`slug`);--> statement-breakpoint
CREATE INDEX `bijoux_statut` ON `bijoux` (`statut`,`publie_le`);--> statement-breakpoint
CREATE TABLE `campagnes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nom` text NOT NULL,
	`code` text NOT NULL,
	`slug` text NOT NULL,
	`genre` text DEFAULT 'pourcentage' NOT NULL,
	`valeur` integer DEFAULT 20 NOT NULL,
	`support` text DEFAULT 'marche' NOT NULL,
	`minimum_cents` integer DEFAULT 0 NOT NULL,
	`max_utilisations` integer,
	`un_par_client` integer DEFAULT true NOT NULL,
	`debut_le` integer,
	`fin_le` integer,
	`actif` integer DEFAULT true NOT NULL,
	`titre` text DEFAULT '' NOT NULL,
	`message` text DEFAULT '' NOT NULL,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `campagnes_code_unique` ON `campagnes` (`code`);--> statement-breakpoint
CREATE UNIQUE INDEX `campagnes_slug_unique` ON `campagnes` (`slug`);--> statement-breakpoint
CREATE TABLE `categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nom` text NOT NULL,
	`slug` text NOT NULL,
	`ordre` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_slug_unique` ON `categories` (`slug`);--> statement-breakpoint
CREATE TABLE `commandes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`numero` integer,
	`jeton` text NOT NULL,
	`statut` text DEFAULT 'en_attente' NOT NULL,
	`canal` text DEFAULT 'site' NOT NULL,
	`paiement` text DEFAULT 'en_ligne' NOT NULL,
	`prenom` text DEFAULT '' NOT NULL,
	`nom` text DEFAULT '' NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`telephone` text DEFAULT '' NOT NULL,
	`mode_livraison` text DEFAULT 'domicile' NOT NULL,
	`adresse` text,
	`relais` text,
	`sous_total_cents` integer DEFAULT 0 NOT NULL,
	`remise_cents` integer DEFAULT 0 NOT NULL,
	`livraison_cents` integer DEFAULT 0 NOT NULL,
	`emballage_cents` integer DEFAULT 0 NOT NULL,
	`total_cents` integer DEFAULT 0 NOT NULL,
	`taux_tva` integer DEFAULT 2100 NOT NULL,
	`tva_cents` integer DEFAULT 0 NOT NULL,
	`rembourse_cents` integer DEFAULT 0 NOT NULL,
	`campagne_id` integer,
	`code` text,
	`emballage_cadeau` integer DEFAULT false NOT NULL,
	`message_cadeau` text DEFAULT '' NOT NULL,
	`note_client` text DEFAULT '' NOT NULL,
	`note_interne` text DEFAULT '' NOT NULL,
	`stripe_session` text,
	`stripe_paiement` text,
	`envoi_id` text,
	`colis_id` text,
	`transporteur` text,
	`numero_suivi` text,
	`lien_suivi` text,
	`etiquette` text,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL,
	`expire_le` integer,
	`payee_le` integer,
	`prete_le` integer,
	`expediee_le` integer,
	`livree_le` integer,
	`merci_le` integer,
	FOREIGN KEY (`campagne_id`) REFERENCES `campagnes`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `commandes_numero_unique` ON `commandes` (`numero`);--> statement-breakpoint
CREATE UNIQUE INDEX `commandes_jeton_unique` ON `commandes` (`jeton`);--> statement-breakpoint
CREATE UNIQUE INDEX `commandes_stripe_session_unique` ON `commandes` (`stripe_session`);--> statement-breakpoint
CREATE INDEX `commandes_statut` ON `commandes` (`statut`,`payee_le`);--> statement-breakpoint
CREATE INDEX `commandes_email` ON `commandes` (`email`);--> statement-breakpoint
CREATE INDEX `commandes_colis` ON `commandes` (`colis_id`);--> statement-breakpoint
CREATE TABLE `courriels` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`destinataire` text NOT NULL,
	`repondre_a` text,
	`sujet` text NOT NULL,
	`html` text NOT NULL,
	`texte` text NOT NULL,
	`commande_id` integer,
	`facture_id` integer,
	`desinscription` text,
	`statut` text DEFAULT 'a_envoyer' NOT NULL,
	`essais` integer DEFAULT 0 NOT NULL,
	`prochain_essai_le` integer DEFAULT (unixepoch()) NOT NULL,
	`erreur` text,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL,
	`envoye_le` integer,
	FOREIGN KEY (`commande_id`) REFERENCES `commandes`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`facture_id`) REFERENCES `factures`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `courriels_file` ON `courriels` (`statut`,`prochain_essai_le`);--> statement-breakpoint
CREATE TABLE `creations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`jeton` text NOT NULL,
	`nom` text DEFAULT '' NOT NULL,
	`composition` text NOT NULL,
	`apercu` text,
	`prix_cents` integer NOT NULL,
	`modele` integer DEFAULT false NOT NULL,
	`exemple` integer DEFAULT false NOT NULL,
	`ordre` integer DEFAULT 0 NOT NULL,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `creations_jeton_unique` ON `creations` (`jeton`);--> statement-breakpoint
CREATE TABLE `evenements` (
	`id` text PRIMARY KEY NOT NULL,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `factures` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`annee` integer NOT NULL,
	`rang` integer NOT NULL,
	`numero` text NOT NULL,
	`commande_id` integer NOT NULL,
	`donnees` text NOT NULL,
	`emise_le` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`commande_id`) REFERENCES `commandes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `factures_numero_unique` ON `factures` (`numero`);--> statement-breakpoint
CREATE UNIQUE INDEX `factures_suite` ON `factures` (`type`,`annee`,`rang`);--> statement-breakpoint
CREATE TABLE `fournitures` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`nom` text NOT NULL,
	`famille` text DEFAULT '' NOT NULL,
	`forme` text NOT NULL,
	`finition` text DEFAULT 'brillant' NOT NULL,
	`motif` text DEFAULT 'uni' NOT NULL,
	`couleur1` text DEFAULT '#C8175A' NOT NULL,
	`couleur2` text DEFAULT '#FFFFFF' NOT NULL,
	`couleur3` text DEFAULT '#FFC21A' NOT NULL,
	`taille_mm` real DEFAULT 8 NOT NULL,
	`longueur_mm` real DEFAULT 8 NOT NULL,
	`prix_cents` integer DEFAULT 0 NOT NULL,
	`stock` integer DEFAULT 0 NOT NULL,
	`seuil_alerte` integer DEFAULT 10 NOT NULL,
	`photo` text,
	`actif` integer DEFAULT true NOT NULL,
	`exemple` integer DEFAULT false NOT NULL,
	`ordre` integer DEFAULT 0 NOT NULL,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `fournitures_type` ON `fournitures` (`type`,`actif`,`ordre`);--> statement-breakpoint
CREATE TABLE `liens` (
	`id` text PRIMARY KEY NOT NULL,
	`utilisateur_id` integer NOT NULL,
	`expire_le` integer NOT NULL,
	FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `lignes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`commande_id` integer NOT NULL,
	`genre` text NOT NULL,
	`variante_id` integer,
	`creation_id` integer,
	`nom` text NOT NULL,
	`prix_cents` integer NOT NULL,
	`quantite` integer NOT NULL,
	`photo` text,
	`details` text,
	FOREIGN KEY (`commande_id`) REFERENCES `commandes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`variante_id`) REFERENCES `variantes`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`creation_id`) REFERENCES `creations`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `lignes_commande` ON `lignes` (`commande_id`);--> statement-breakpoint
CREATE TABLE `marches` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nom` text NOT NULL,
	`lieu` text NOT NULL,
	`debut` text NOT NULL,
	`fin` text NOT NULL,
	`horaires` text DEFAULT '' NOT NULL,
	`visible` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `messages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nom` text NOT NULL,
	`email` text NOT NULL,
	`sujet` text NOT NULL,
	`message` text NOT NULL,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL,
	`lu_le` integer
);
--> statement-breakpoint
CREATE TABLE `mouvements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`variante_id` integer,
	`fourniture_id` integer,
	`delta` integer NOT NULL,
	`stock_apres` integer NOT NULL,
	`raison` text NOT NULL,
	`commande_id` integer,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`variante_id`) REFERENCES `variantes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`fourniture_id`) REFERENCES `fournitures`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`commande_id`) REFERENCES `commandes`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `mouvements_variante` ON `mouvements` (`variante_id`);--> statement-breakpoint
CREATE INDEX `mouvements_fourniture` ON `mouvements` (`fourniture_id`);--> statement-breakpoint
CREATE TABLE `photos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`bijou_id` integer NOT NULL,
	`fichier` text NOT NULL,
	`largeur` integer NOT NULL,
	`hauteur` integer NOT NULL,
	`ordre` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`bijou_id`) REFERENCES `bijoux`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `photos_bijou` ON `photos` (`bijou_id`,`ordre`);--> statement-breakpoint
CREATE TABLE `rappels` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`pour_qui` text NOT NULL,
	`occasion` text NOT NULL,
	`jour` integer NOT NULL,
	`mois` integer NOT NULL,
	`jeton` text NOT NULL,
	`dernier_envoi` integer,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rappels_jeton_unique` ON `rappels` (`jeton`);--> statement-breakpoint
CREATE INDEX `rappels_date` ON `rappels` (`mois`,`jour`);--> statement-breakpoint
CREATE TABLE `reglages` (
	`cle` text PRIMARY KEY NOT NULL,
	`valeur` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `retractations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`commande_id` integer NOT NULL,
	`nom` text NOT NULL,
	`email` text NOT NULL,
	`lignes` text NOT NULL,
	`motif` text DEFAULT '' NOT NULL,
	`recue_le` integer DEFAULT (unixepoch()) NOT NULL,
	`traitee_le` integer,
	FOREIGN KEY (`commande_id`) REFERENCES `commandes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`utilisateur_id` integer NOT NULL,
	`appareil` text DEFAULT '' NOT NULL,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL,
	`vue_le` integer DEFAULT (unixepoch()) NOT NULL,
	`expire_le` integer NOT NULL,
	FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `utilisateurs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`nom` text NOT NULL,
	`mot_de_passe` text,
	`cree_le` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `utilisateurs_email_unique` ON `utilisateurs` (`email`);--> statement-breakpoint
CREATE TABLE `variantes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`bijou_id` integer NOT NULL,
	`nom` text,
	`stock` integer DEFAULT 0 NOT NULL,
	`ordre` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`bijou_id`) REFERENCES `bijoux`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `variantes_bijou` ON `variantes` (`bijou_id`);--> statement-breakpoint
CREATE TABLE `visites` (
	`campagne_id` integer NOT NULL,
	`jour` text NOT NULL,
	`nombre` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`campagne_id`, `jour`),
	FOREIGN KEY (`campagne_id`) REFERENCES `campagnes`(`id`) ON UPDATE no action ON DELETE cascade
);
