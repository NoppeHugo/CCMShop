import "server-only";
import { and, desc, eq, max } from "drizzle-orm";
import { bd, t, type Lien } from "@/db";
import { jourCivil, NOMS_PAYS } from "@/outils/format";
import type { Adresse, DonneesFacture, PointRelais } from "@/outils/types";
import { tvaComprise } from "./prix";
import { lireReglages } from "./reglages";

export type Facture = typeof t.factures.$inferSelect;
type Commande = typeof t.commandes.$inferSelect;
type Ligne = typeof t.lignes.$inferSelect;

/** Une commande passée pendant que les paiements étaient imités, ou avec la clé de test de Stripe. */
export const estEssai = (c: Pick<Commande, "paiement">) => c.paiement === "demonstration";

export const lignesAdresse = (a: Adresse | null) =>
  a
    ? [`${a.rue} ${a.numero}${a.boite ? ` bte ${a.boite}` : ""}`, `${a.codePostal} ${a.ville}`, NOMS_PAYS[a.pays] ?? a.pays]
    : [];

/** Le nom à écrire sur le colis : celui de la personne gâtée quand le cadeau part directement chez elle. */
export const nomSurColis = (c: Pick<Commande, "prenom" | "nom" | "adresse">) => c.adresse?.destinataire || `${c.prenom} ${c.nom}`.trim();

export const lignesRelais = (r: PointRelais | null) =>
  r ? [r.nom, `${r.rue} ${r.numero}`.trim(), `${r.codePostal} ${r.ville}`, NOMS_PAYS[r.pays] ?? r.pays] : [];

/**
 * Numéro suivant dans l'année. L'appel se fait dans une transaction : la suite n'a ni trou ni doublon.
 * Les commandes d'essai ont leur propre suite, rangée à l'année 0 : la première vraie vente porte bien le numéro 0001.
 */
function numeroSuivant(tx: Lien, type: Facture["type"], date: Date, essai: boolean) {
  const annee = essai ? 0 : Number(jourCivil(date).slice(0, 4));
  const dernier = tx
    .select({ rang: max(t.factures.rang) })
    .from(t.factures)
    .where(and(eq(t.factures.type, type), eq(t.factures.annee, annee)))
    .get();
  const rang = (dernier?.rang ?? 0) + 1;
  const numero = `${essai ? "ESSAI" : annee}-${String(rang).padStart(4, "0")}`;
  return { annee, rang, numero: type === "facture" ? numero : `NC-${numero}` };
}

const client = (c: Commande): DonneesFacture["client"] => ({
  nom: `${c.prenom} ${c.nom}`.trim(),
  adresse: [...(c.adresse?.destinataire ? [`Livraison chez ${c.adresse.destinataire}`] : []), ...lignesAdresse(c.adresse)],
  email: c.email,
});

function vendeur(): DonneesFacture["vendeur"] {
  const { entreprise: e } = lireReglages();
  return {
    nom: e.nom,
    gerante: e.gerante,
    adresse: [e.rue, `${e.codePostal} ${e.ville}`, "Belgique"].filter((l) => l.trim()),
    bce: e.bce,
    tva: e.bce ? `BE\u00a0${e.bce}` : "",
    email: e.email,
  };
}

export function emettreFacture(tx: Lien, commande: Commande, lignes: Ligne[], date = new Date()): Facture {
  const donnees: DonneesFacture = {
    vendeur: vendeur(),
    client: client(commande),
    commande: commande.numero ?? 0,
    dateVente: jourCivil(date),
    lignes: lignes.map((l) => ({ nom: l.nom, quantite: l.quantite, prixCents: l.prixCents, totalCents: l.prixCents * l.quantite })),
    remiseCents: commande.remiseCents,
    code: commande.code,
    livraisonCents: commande.livraisonCents,
    emballageCents: commande.emballageCents,
    totalCents: commande.totalCents,
    tauxTva: commande.tauxTva,
    tvaCents: commande.tvaCents,
    paiement: commande.paiement === "en_ligne" ? "Payé en ligne" : "Payé",
  };
  return tx
    .insert(t.factures)
    .values({ type: "facture", ...numeroSuivant(tx, "facture", date, estEssai(commande)), commandeId: commande.id, donnees, emiseLe: date })
    .returning()
    .get();
}

/** Un remboursement ne corrige jamais une facture : il en émet une autre, en négatif. */
export function emettreNoteCredit(tx: Lien, commande: Commande, montantCents: number, motif: string, date = new Date()): Facture {
  const origine = tx
    .select()
    .from(t.factures)
    .where(and(eq(t.factures.commandeId, commande.id), eq(t.factures.type, "facture")))
    .get();
  const donnees: DonneesFacture = {
    vendeur: vendeur(),
    client: origine?.donnees.client ?? client(commande),
    commande: commande.numero ?? 0,
    dateVente: jourCivil(date),
    lignes: [{ nom: `Remboursement, commande n°\u00a0${commande.numero}`, quantite: 1, prixCents: -montantCents, totalCents: -montantCents }],
    remiseCents: 0,
    code: null,
    livraisonCents: 0,
    emballageCents: 0,
    totalCents: -montantCents,
    tauxTva: commande.tauxTva,
    tvaCents: -tvaComprise(montantCents, commande.tauxTva),
    paiement: "Remboursé sur le moyen de paiement d’origine",
    corrige: origine?.numero,
    motif,
  };
  return tx
    .insert(t.factures)
    .values({ type: "note_credit", ...numeroSuivant(tx, "note_credit", date, estEssai(commande)), commandeId: commande.id, donnees, emiseLe: date })
    .returning()
    .get();
}

export const facturesDe = (commandeId: number) =>
  bd().select().from(t.factures).where(eq(t.factures.commandeId, commandeId)).orderBy(desc(t.factures.id)).all();
