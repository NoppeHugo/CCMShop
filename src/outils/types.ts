/** Formes de données partagées entre la base, le serveur et le navigateur. */

export type Adresse = {
  /** Pour un cadeau envoyé directement chez la personne : son nom, à mettre sur le colis. */
  destinataire?: string;
  rue: string;
  numero: string;
  boite?: string;
  codePostal: string;
  ville: string;
  pays: CodePays;
};

export type CodePays = "BE" | "FR" | "LU" | "NL";

/** Une phrase, avec ou sans liens dedans. Seul le code en fabrique : ce qu'un visiteur a tapé reste du texte. */
export type Phrase = string | (string | { mot: string; lien: string })[];

export type PointRelais = {
  id: string;
  nom: string;
  rue: string;
  numero: string;
  codePostal: string;
  ville: string;
  pays: CodePays;
  transporteur: string;
};

/**
 * Un collier composé sur le site.
 * `perles` suit le fil de gauche à droite, le collier vu de face.
 */
export type Composition = {
  v: 1;
  longueurCm: number;
  filId: number;
  fermoirId: number;
  perles: number[];
  pendentifId: number | null;
};

/** Ce qui est figé sur la commande : de quoi monter le collier même si la perle change de nom. */
export type DetailsCreation = {
  longueurCm: number;
  fil: string;
  fermoir: string;
  pendentif: string | null;
  /** La suite exacte, résumée en groupes : 3 × Rouge, 1 × Nacre… */
  suite: { id: number; nom: string; nombre: number }[];
  /** Ce qu'il faut sortir des bocaux. */
  aPreparer: { id: number; nom: string; nombre: number }[];
  /** Pièces réservées dans le stock, fil compris (en centimètres). */
  besoins: { fournitureId: number; quantite: number }[];
  composition: Composition;
};

export type LigneFacture = {
  nom: string;
  quantite: number;
  prixCents: number;
  totalCents: number;
};

export type DonneesFacture = {
  vendeur: {
    nom: string;
    gerante: string;
    adresse: string[];
    bce: string;
    tva: string;
    email: string;
  };
  client: { nom: string; adresse: string[]; email: string };
  commande: number;
  dateVente: string;
  lignes: LigneFacture[];
  remiseCents: number;
  code: string | null;
  livraisonCents: number;
  emballageCents: number;
  totalCents: number;
  tauxTva: number;
  tvaCents: number;
  paiement: string;
  /** Pour une note de crédit : la facture corrigée. */
  corrige?: string;
  motif?: string;
};

export type LigneRetractee = { ligneId: number; nom: string; quantite: number };
