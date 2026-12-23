/**
 * Tous les calculs d'argent passent par ici : un seul endroit, des centimes entiers, des prix TVA comprise.
 * Aucune dépendance : le serveur et les tests l'utilisent tel quel.
 */

export type LignePrix = { prixCents: number; quantite: number };

export type Remise = {
  genre: "pourcentage" | "montant" | "livraison";
  /** Pourcentage entier, ou centimes. Sans effet pour « livraison ». */
  valeur: number;
  minimumCents: number;
};

export type Port = { cents: number; offertDesCents: number };

export type Total = {
  sousTotalCents: number;
  remiseCents: number;
  livraisonCents: number;
  emballageCents: number;
  totalCents: number;
  tvaCents: number;
  /** Ce qu'il manque pour la livraison offerte. 0 : elle l'est déjà, null : pas proposé. */
  manqueLivraisonCents: number | null;
};

export const sousTotal = (lignes: LignePrix[]) => lignes.reduce((s, l) => s + l.prixCents * l.quantite, 0);

/** TVA comprise dans un montant TTC. Taux en points de base : 2100 pour 21 %. */
export const tvaComprise = (ttcCents: number, taux: number) => Math.round((ttcCents * taux) / (10_000 + taux));

export function montantRemise(sousTotalCents: number, remise: Remise | null) {
  if (!remise || remise.genre === "livraison" || sousTotalCents < remise.minimumCents) return 0;
  const brut = remise.genre === "pourcentage" ? Math.round((sousTotalCents * remise.valeur) / 100) : remise.valeur;
  return Math.max(0, Math.min(brut, sousTotalCents));
}

export function calculerTotal({
  lignes,
  remise = null,
  port,
  emballageCents = 0,
  tauxTva,
}: {
  lignes: LignePrix[];
  remise?: Remise | null;
  port: Port | null;
  emballageCents?: number;
  tauxTva: number;
}): Total {
  const st = sousTotal(lignes);
  const remiseCents = montantRemise(st, remise);
  const apresRemise = st - remiseCents;
  const portOffertParCode = remise?.genre === "livraison" && st >= remise.minimumCents;
  const seuil = port?.offertDesCents ?? 0;
  const portOffert = portOffertParCode || (seuil > 0 && apresRemise >= seuil);
  const livraisonCents = !port || portOffert ? 0 : port.cents;
  const totalCents = apresRemise + livraisonCents + emballageCents;
  return {
    sousTotalCents: st,
    remiseCents,
    livraisonCents,
    emballageCents,
    totalCents,
    tvaCents: tvaComprise(totalCents, tauxTva),
    manqueLivraisonCents: !port || seuil === 0 ? null : portOffert ? 0 : Math.max(0, seuil - apresRemise),
  };
}

/** Prix d'un collier composé : la main d'œuvre, le fil au mètre, le fermoir et chaque perle. */
export function prixCreation({
  mainOeuvreCents,
  filCentsParMetre,
  longueurCm,
  piecesCents,
}: {
  mainOeuvreCents: number;
  filCentsParMetre: number;
  longueurCm: number;
  piecesCents: number[];
}) {
  const fil = Math.round((filCentsParMetre * longueurCm) / 100);
  const brut = mainOeuvreCents + fil + piecesCents.reduce((s, c) => s + c, 0);
  // Arrondi aux 10 centimes : un prix de vitrine, pas un prix de calculette.
  return Math.round(brut / 10) * 10;
}
