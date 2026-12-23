import { sql } from "drizzle-orm";
import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { Adresse, Composition, DetailsCreation, DonneesFacture, LigneRetractee, PointRelais } from "@/outils/types";

const maintenant = sql`(unixepoch())`;
const date = (nom: string) => integer(nom, { mode: "timestamp" });
const booleen = (nom: string) => integer(nom, { mode: "boolean" });

/* ---------- Accès à l'espace de gestion ---------- */

export const utilisateurs = sqliteTable("utilisateurs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  nom: text("nom").notNull(),
  /** Vide tant que la personne invitée n'a pas choisi son mot de passe. */
  motDePasse: text("mot_de_passe"),
  creeLe: date("cree_le").notNull().default(maintenant),
});

export const sessions = sqliteTable("sessions", {
  /** Empreinte du jeton : le vrai jeton n'existe que dans le cookie. */
  id: text("id").primaryKey(),
  utilisateurId: integer("utilisateur_id")
    .notNull()
    .references(() => utilisateurs.id, { onDelete: "cascade" }),
  appareil: text("appareil").notNull().default(""),
  creeLe: date("cree_le").notNull().default(maintenant),
  vueLe: date("vue_le").notNull().default(maintenant),
  expireLe: date("expire_le").notNull(),
});

/** Liens à usage unique : invitation ou mot de passe oublié. */
export const liens = sqliteTable("liens", {
  id: text("id").primaryKey(),
  utilisateurId: integer("utilisateur_id")
    .notNull()
    .references(() => utilisateurs.id, { onDelete: "cascade" }),
  expireLe: date("expire_le").notNull(),
});

export const abonnementsPush = sqliteTable("abonnements_push", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  utilisateurId: integer("utilisateur_id")
    .notNull()
    .references(() => utilisateurs.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  appareil: text("appareil").notNull().default(""),
  creeLe: date("cree_le").notNull().default(maintenant),
});

export const reglages = sqliteTable("reglages", {
  cle: text("cle").primaryKey(),
  valeur: text("valeur", { mode: "json" }).notNull(),
});

/* ---------- Catalogue ---------- */

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nom: text("nom").notNull(),
  slug: text("slug").notNull().unique(),
  ordre: integer("ordre").notNull().default(0),
});

export const STATUTS_BIJOU = ["brouillon", "en_ligne", "archive"] as const;

export const bijoux = sqliteTable(
  "bijoux",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    slug: text("slug").notNull().unique(),
    nom: text("nom").notNull(),
    description: text("description").notNull().default(""),
    /** Prix TVA comprise, en centimes. */
    prixCents: integer("prix_cents").notNull(),
    categorieId: integer("categorie_id").references(() => categories.id, { onDelete: "set null" }),
    statut: text("statut", { enum: STATUTS_BIJOU }).notNull().default("brouillon"),
    pieceUnique: booleen("piece_unique").notNull().default(false),
    vedette: booleen("vedette").notNull().default(false),
    /** Prévenir quand il reste ce nombre de pièces ou moins. */
    seuilAlerte: integer("seuil_alerte").notNull().default(1),
    matieres: text("matieres").notNull().default(""),
    dimensions: text("dimensions").notNull().default(""),
    entretien: text("entretien").notNull().default(""),
    poidsGrammes: integer("poids_grammes").notNull().default(40),
    /** Le même collier refait dans l'atelier : la fiche peut alors le montrer en 3D. */
    composition: text("composition", { mode: "json" }).$type<Composition>(),
    /** Fiche de démonstration, à effacer avant l'ouverture. */
    exemple: booleen("exemple").notNull().default(false),
    creeLe: date("cree_le").notNull().default(maintenant),
    majLe: date("maj_le").notNull().default(maintenant),
    publieLe: date("publie_le"),
  },
  (t) => [index("bijoux_statut").on(t.statut, t.publieLe)],
);

/** Le stock vit ici. Un bijou sans déclinaison a une seule variante, sans nom. */
export const variantes = sqliteTable(
  "variantes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    bijouId: integer("bijou_id")
      .notNull()
      .references(() => bijoux.id, { onDelete: "cascade" }),
    nom: text("nom"),
    stock: integer("stock").notNull().default(0),
    ordre: integer("ordre").notNull().default(0),
  },
  (t) => [index("variantes_bijou").on(t.bijouId)],
);

export const photos = sqliteTable(
  "photos",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    bijouId: integer("bijou_id")
      .notNull()
      .references(() => bijoux.id, { onDelete: "cascade" }),
    fichier: text("fichier").notNull(),
    largeur: integer("largeur").notNull(),
    hauteur: integer("hauteur").notNull(),
    ordre: integer("ordre").notNull().default(0),
  },
  (t) => [index("photos_bijou").on(t.bijouId, t.ordre)],
);

/* ---------- Composer son collier ---------- */

export const TYPES_FOURNITURE = ["perle", "fil", "fermoir", "pendentif"] as const;
export const FORMES = [
  "ronde", "facettes", "olive", "tube", "cube", "toupie", "disque", "rocaille", "galet", "goutte", "coeur", "etoile", "fleur", "lune", "medaille",
  "cordon", "cable", "chaine",
  "mousqueton", "anneau", "toggle", "aimant",
] as const;
export const FINITIONS = ["mat", "satine", "brillant", "verre", "nacre", "metal", "bois"] as const;
export const MOTIFS = ["uni", "marbre", "raye", "mouchete", "pois", "fleurs", "photo"] as const;

/** Perles, fils, fermoirs et pendentifs disponibles dans l'atelier. */
export const fournitures = sqliteTable(
  "fournitures",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    type: text("type", { enum: TYPES_FOURNITURE }).notNull(),
    nom: text("nom").notNull(),
    famille: text("famille").notNull().default(""),
    forme: text("forme", { enum: FORMES }).notNull(),
    finition: text("finition", { enum: FINITIONS }).notNull().default("brillant"),
    motif: text("motif", { enum: MOTIFS }).notNull().default("uni"),
    couleur1: text("couleur1").notNull().default("#C8175A"),
    couleur2: text("couleur2").notNull().default("#FFFFFF"),
    couleur3: text("couleur3").notNull().default("#FFC21A"),
    /** Diamètre d'une perle, épaisseur d'un fil. */
    tailleMm: real("taille_mm").notNull().default(8),
    /** Place prise sur le fil, dans le sens du fil. */
    longueurMm: real("longueur_mm").notNull().default(8),
    prixCents: integer("prix_cents").notNull().default(0),
    /** Nombre de pièces, ou centimètres restants pour un fil. */
    stock: integer("stock").notNull().default(0),
    seuilAlerte: integer("seuil_alerte").notNull().default(10),
    photo: text("photo"),
    actif: booleen("actif").notNull().default(true),
    exemple: booleen("exemple").notNull().default(false),
    ordre: integer("ordre").notNull().default(0),
    creeLe: date("cree_le").notNull().default(maintenant),
  },
  (t) => [index("fournitures_type").on(t.type, t.actif, t.ordre)],
);

export const creations = sqliteTable("creations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  /** Sert d'adresse de partage : impossible à deviner. */
  jeton: text("jeton").notNull().unique(),
  nom: text("nom").notNull().default(""),
  composition: text("composition", { mode: "json" }).$type<Composition>().notNull(),
  apercu: text("apercu"),
  prixCents: integer("prix_cents").notNull(),
  /** Un modèle est une idée de départ proposée par l'atelier. */
  modele: booleen("modele").notNull().default(false),
  exemple: booleen("exemple").notNull().default(false),
  ordre: integer("ordre").notNull().default(0),
  creeLe: date("cree_le").notNull().default(maintenant),
});

/* ---------- Codes et cartes QR ---------- */

export const GENRES_CODE = ["pourcentage", "montant", "livraison"] as const;
export const SUPPORTS = ["marche", "colis", "mail", "autre"] as const;

export const campagnes = sqliteTable("campagnes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nom: text("nom").notNull(),
  /** Ce que le client tape, en majuscules. */
  code: text("code").notNull().unique(),
  /** Ce que contient le QR code : /c/<slug>. */
  slug: text("slug").notNull().unique(),
  genre: text("genre", { enum: GENRES_CODE }).notNull().default("pourcentage"),
  valeur: integer("valeur").notNull().default(20),
  support: text("support", { enum: SUPPORTS }).notNull().default("marche"),
  minimumCents: integer("minimum_cents").notNull().default(0),
  maxUtilisations: integer("max_utilisations"),
  unParClient: booleen("un_par_client").notNull().default(true),
  debutLe: date("debut_le"),
  finLe: date("fin_le"),
  actif: booleen("actif").notNull().default(true),
  titre: text("titre").notNull().default(""),
  message: text("message").notNull().default(""),
  creeLe: date("cree_le").notNull().default(maintenant),
});

export const visites = sqliteTable(
  "visites",
  {
    campagneId: integer("campagne_id")
      .notNull()
      .references(() => campagnes.id, { onDelete: "cascade" }),
    jour: text("jour").notNull(),
    nombre: integer("nombre").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.campagneId, t.jour] })],
);

/* ---------- Commandes ---------- */

export const STATUTS_COMMANDE = ["en_attente", "payee", "prete", "expediee", "livree", "annulee", "remboursee"] as const;
export const MODES_LIVRAISON = ["domicile", "relais", "retrait", "sur_place"] as const;
export const PAIEMENTS = ["en_ligne", "especes", "carte", "autre", "demonstration"] as const;

export const commandes = sqliteTable(
  "commandes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Attribué au paiement : pas de trou dans la suite. */
    numero: integer("numero").unique(),
    jeton: text("jeton").notNull().unique(),
    statut: text("statut", { enum: STATUTS_COMMANDE }).notNull().default("en_attente"),
    canal: text("canal", { enum: ["site", "marche"] }).notNull().default("site"),
    paiement: text("paiement", { enum: PAIEMENTS }).notNull().default("en_ligne"),

    prenom: text("prenom").notNull().default(""),
    nom: text("nom").notNull().default(""),
    email: text("email").notNull().default(""),
    telephone: text("telephone").notNull().default(""),

    modeLivraison: text("mode_livraison", { enum: MODES_LIVRAISON }).notNull().default("domicile"),
    adresse: text("adresse", { mode: "json" }).$type<Adresse>(),
    relais: text("relais", { mode: "json" }).$type<PointRelais>(),

    sousTotalCents: integer("sous_total_cents").notNull().default(0),
    remiseCents: integer("remise_cents").notNull().default(0),
    livraisonCents: integer("livraison_cents").notNull().default(0),
    emballageCents: integer("emballage_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull().default(0),
    /** Taux en points de base (2100 = 21 %) et montant compris dans le total. */
    tauxTva: integer("taux_tva").notNull().default(2100),
    tvaCents: integer("tva_cents").notNull().default(0),
    rembourseCents: integer("rembourse_cents").notNull().default(0),

    campagneId: integer("campagne_id").references(() => campagnes.id, { onDelete: "set null" }),
    code: text("code"),

    emballageCadeau: booleen("emballage_cadeau").notNull().default(false),
    messageCadeau: text("message_cadeau").notNull().default(""),
    noteClient: text("note_client").notNull().default(""),
    noteInterne: text("note_interne").notNull().default(""),

    stripeSession: text("stripe_session").unique(),
    stripePaiement: text("stripe_paiement"),

    /** Références Sendcloud : l'envoi sert à annuler, le colis à suivre. */
    envoiId: text("envoi_id"),
    colisId: text("colis_id"),
    transporteur: text("transporteur"),
    numeroSuivi: text("numero_suivi"),
    lienSuivi: text("lien_suivi"),
    etiquette: text("etiquette"),
    /** Combien de fois l'étiquette a été annulée ou refusée : chaque demande porte une référence neuve. */
    essaiEnvoi: integer("essai_envoi").notNull().default(0),

    creeLe: date("cree_le").notNull().default(maintenant),
    expireLe: date("expire_le"),
    payeeLe: date("payee_le"),
    preteLe: date("prete_le"),
    expedieeLe: date("expediee_le"),
    livreeLe: date("livree_le"),
    merciLe: date("merci_le"),
  },
  (t) => [
    index("commandes_statut").on(t.statut, t.payeeLe),
    index("commandes_email").on(t.email),
    index("commandes_colis").on(t.colisId),
  ],
);

export const lignes = sqliteTable(
  "lignes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    commandeId: integer("commande_id")
      .notNull()
      .references(() => commandes.id, { onDelete: "cascade" }),
    genre: text("genre", { enum: ["bijou", "creation", "libre"] }).notNull(),
    varianteId: integer("variante_id").references(() => variantes.id, { onDelete: "set null" }),
    creationId: integer("creation_id").references(() => creations.id, { onDelete: "set null" }),
    /** Nom, prix et image figés au moment de l'achat. */
    nom: text("nom").notNull(),
    prixCents: integer("prix_cents").notNull(),
    quantite: integer("quantite").notNull(),
    photo: text("photo"),
    details: text("details", { mode: "json" }).$type<DetailsCreation>(),
  },
  (t) => [index("lignes_commande").on(t.commandeId)],
);

export const factures = sqliteTable(
  "factures",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    type: text("type", { enum: ["facture", "note_credit"] }).notNull(),
    annee: integer("annee").notNull(),
    rang: integer("rang").notNull(),
    numero: text("numero").notNull().unique(),
    commandeId: integer("commande_id")
      .notNull()
      .references(() => commandes.id),
    /** Copie figée : une facture ne change plus une fois émise. */
    donnees: text("donnees", { mode: "json" }).$type<DonneesFacture>().notNull(),
    emiseLe: date("emise_le").notNull().default(maintenant),
  },
  (t) => [uniqueIndex("factures_suite").on(t.type, t.annee, t.rang)],
);

export const retractations = sqliteTable("retractations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  commandeId: integer("commande_id")
    .notNull()
    .references(() => commandes.id, { onDelete: "cascade" }),
  nom: text("nom").notNull(),
  email: text("email").notNull(),
  lignes: text("lignes", { mode: "json" }).$type<LigneRetractee[]>().notNull(),
  motif: text("motif").notNull().default(""),
  recueLe: date("recue_le").notNull().default(maintenant),
  traiteeLe: date("traitee_le"),
});

/** Journal du stock : qui a bougé, de combien, et pourquoi. */
export const RAISONS = ["vente_site", "vente_marche", "annulation", "retour", "ajustement", "creation"] as const;
export const mouvements = sqliteTable(
  "mouvements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    varianteId: integer("variante_id").references(() => variantes.id, { onDelete: "cascade" }),
    fournitureId: integer("fourniture_id").references(() => fournitures.id, { onDelete: "cascade" }),
    delta: integer("delta").notNull(),
    stockApres: integer("stock_apres").notNull(),
    raison: text("raison", { enum: RAISONS }).notNull(),
    commandeId: integer("commande_id").references(() => commandes.id, { onDelete: "set null" }),
    creeLe: date("cree_le").notNull().default(maintenant),
  },
  (t) => [index("mouvements_variante").on(t.varianteId), index("mouvements_fourniture").on(t.fournitureId)],
);

/* ---------- Relation client ---------- */

export const abonnes = sqliteTable("abonnes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  prenom: text("prenom").notNull().default(""),
  origine: text("origine").notNull().default("site"),
  jeton: text("jeton").notNull().unique(),
  creeLe: date("cree_le").notNull().default(maintenant),
  desinscritLe: date("desinscrit_le"),
});

/** Les mails écrits à tous les inscrits. La clé vient de la page d'écriture : le même mail ne part pas deux fois. */
export const nouvelles = sqliteTable("nouvelles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  cle: text("cle").notNull().unique(),
  sujet: text("sujet").notNull(),
  texte: text("texte").notNull(),
  destinataires: integer("destinataires").notNull(),
  creeLe: date("cree_le").notNull().default(maintenant),
});

/** Pense-bête cadeau : « rappelez-moi l'anniversaire de Mamie ». */
export const rappels = sqliteTable(
  "rappels",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    email: text("email").notNull(),
    pourQui: text("pour_qui").notNull(),
    occasion: text("occasion").notNull(),
    jour: integer("jour").notNull(),
    mois: integer("mois").notNull(),
    jeton: text("jeton").notNull().unique(),
    /** Année du dernier rappel envoyé, pour n'écrire qu'une fois par an. */
    dernierEnvoi: integer("dernier_envoi"),
    creeLe: date("cree_le").notNull().default(maintenant),
  },
  (t) => [index("rappels_date").on(t.mois, t.jour)],
);

export const messages = sqliteTable("messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nom: text("nom").notNull(),
  email: text("email").notNull(),
  sujet: text("sujet").notNull(),
  message: text("message").notNull(),
  creeLe: date("cree_le").notNull().default(maintenant),
  luLe: date("lu_le"),
});

export const marches = sqliteTable("marches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nom: text("nom").notNull(),
  lieu: text("lieu").notNull(),
  /** Dates civiles AAAA-MM-JJ. */
  debut: text("debut").notNull(),
  fin: text("fin").notNull(),
  horaires: text("horaires").notNull().default(""),
  visible: booleen("visible").notNull().default(true),
});

/* ---------- Coulisses ---------- */

/** File d'attente des mails : un mail qui échoue est retenté, jamais perdu. */
export const courriels = sqliteTable(
  "courriels",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    destinataire: text("destinataire").notNull(),
    repondreA: text("repondre_a"),
    sujet: text("sujet").notNull(),
    html: text("html").notNull(),
    texte: text("texte").notNull(),
    commandeId: integer("commande_id").references(() => commandes.id, { onDelete: "set null" }),
    factureId: integer("facture_id").references(() => factures.id, { onDelete: "set null" }),
    /** Lien « ne plus m'écrire » : les messageries en font un bouton. */
    desinscription: text("desinscription"),
    statut: text("statut", { enum: ["a_envoyer", "envoye", "echec"] }).notNull().default("a_envoyer"),
    essais: integer("essais").notNull().default(0),
    prochainEssaiLe: date("prochain_essai_le").notNull().default(maintenant),
    erreur: text("erreur"),
    creeLe: date("cree_le").notNull().default(maintenant),
    envoyeLe: date("envoye_le"),
  },
  (t) => [index("courriels_file").on(t.statut, t.prochainEssaiLe)],
);

/** Événements Stripe et Sendcloud déjà traités : ils peuvent arriver deux fois. */
export const evenements = sqliteTable("evenements", {
  id: text("id").primaryKey(),
  creeLe: date("cree_le").notNull().default(maintenant),
});
