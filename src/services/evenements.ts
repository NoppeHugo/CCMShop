import "server-only";
import { eq, inArray } from "drizzle-orm";
import { bd, t } from "@/db";
import type { StockBas } from "@/metier/catalogue";
import { stocksBas } from "@/metier/catalogue";
import {
  commandeParId,
  corrigerCommande,
  enregistrerRemboursement,
  marquerExpediee,
  marquerLivree,
  marquerPayee,
  marquerPrete,
  nombreAPreparer,
  type CommandeComplete,
  type Correction,
  type OptionsRemboursement,
} from "@/metier/commandes";
import { lireReglages } from "@/metier/reglages";
import { deplacerAbonne, type Message, type Retractation } from "@/metier/relations";
import { enumerer, nommer, prix } from "@/outils/format";
import {
  mailAccuseRetractation,
  mailConfirmation,
  mailExpedition,
  mailNouveauMessage,
  mailNouvelleCommande,
  mailPrete,
  mailRemboursement,
  mailRetractationRecue,
  mailStockBas,
} from "./courriels/messages";
import { commandeDuColis, etapeDuColis } from "./envois";
import { notifier, type Notification } from "./notifications";

/** Ce qui se passe après chaque moment important : qui reçoit quoi. */

/** Une notification qui échoue ne doit jamais bloquer une commande. */
const prevenir = (n: Notification) => void notifier(n).catch((e) => console.error("Notification\u00a0:", e));

/**
 * Le paiement est confirmé. Appelé par Stripe, par le retour du client et par la tâche de fond :
 * seul le premier appel envoie les mails.
 */
export function confirmerCommande(id: number, paiement: { stripePaiement?: string | null } = {}): CommandeComplete | null {
  const resultat = marquerPayee(id, paiement);
  if (!resultat) return null;
  const { commande: c, nouvelle } = resultat;
  if (!nouvelle) return c;
  mailConfirmation(c);
  mailNouvelleCommande(c);
  prevenir({
    titre: `Commande de ${c.prenom}\u00a0: ${prix(c.totalCents)}`,
    corps: [enumerer(c.lignes.map((l) => nommer(l.quantite, l.nom))), c.emballageCadeau ? "À emballer en cadeau." : ""]
      .filter(Boolean)
      .join(". "),
    lien: `/admin/commandes/${c.id}`,
    etiquette: `commande-${c.id}`,
    pastille: nombreAPreparer(),
  });
  surveillerStock(c);
  return c;
}

/** Prévient quand cette vente vient de faire passer une pièce sous son seuil. Pas à chaque vente suivante. */
export function surveillerStock(c: CommandeComplete) {
  if (!lireReglages().alertes.stockBas) return;
  const pris = new Map<string, number>();
  const ajouter = (cle: string, n: number) => pris.set(cle, (pris.get(cle) ?? 0) + n);
  for (const l of c.lignes) {
    if (l.varianteId) ajouter(`v${l.varianteId}`, l.quantite);
    for (const b of l.details?.besoins ?? []) ajouter(`f${b.fournitureId}`, b.quantite * l.quantite);
  }
  const bas = stocksBas().filter((s) => pris.has(s.cle));
  if (bas.length === 0) return;
  const seuils = seuilsDe(bas);
  const nouveaux = bas.filter((s) => s.reste + pris.get(s.cle)! > (seuils.get(s.cle) ?? 0));
  if (nouveaux.length === 0) return;
  mailStockBas(nouveaux);
  prevenir({
    titre: "Il en reste peu",
    corps: enumerer(nouveaux.slice(0, 4).map((s) => `${s.nom} (${s.unite === "cm" ? `${s.reste}\u00a0cm` : s.reste})`)),
    lien: "/admin/stock",
    etiquette: "stock",
  });
}

function seuilsDe(liste: StockBas[]) {
  const numeros = (lettre: string) => liste.filter((s) => s.cle.startsWith(lettre)).map((s) => Number(s.cle.slice(1)));
  const [v, f] = [numeros("v"), numeros("f")];
  return new Map<string, number>([
    ...(v.length === 0
      ? []
      : bd()
          .select({ id: t.variantes.id, seuil: t.bijoux.seuilAlerte })
          .from(t.variantes)
          .innerJoin(t.bijoux, eq(t.bijoux.id, t.variantes.bijouId))
          .where(inArray(t.variantes.id, v))
          .all()
          .map((l) => [`v${l.id}`, l.seuil] as const)),
    ...(f.length === 0
      ? []
      : bd()
          .select({ id: t.fournitures.id, seuil: t.fournitures.seuilAlerte })
          .from(t.fournitures)
          .where(inArray(t.fournitures.id, f))
          .all()
          .map((l) => [`f${l.id}`, l.seuil] as const)),
  ]);
}

/** La commande est emballée : on prévient le client seulement s'il vient la chercher. */
export function annoncerPrete(id: number) {
  const c = marquerPrete(id);
  if (c?.modeLivraison === "retrait") mailPrete(c);
  return c;
}

export function annoncerExpedition(id: number, suivi: Parameters<typeof marquerExpediee>[1] = {}) {
  const c = marquerExpediee(id, suivi);
  if (c && c.modeLivraison !== "retrait") mailExpedition(c);
  return c;
}

/** Le client s'était trompé. Si c'est de mail, ce qu'il n'a jamais reçu repart à la bonne adresse. */
export function corrigerCoordonnees(id: number, v: Correction) {
  const avant = commandeParId(id);
  const c = corrigerCommande(id, v);
  if (!c || !avant || c.email === avant.email) return c;
  deplacerAbonne(avant.email, c.email);
  mailConfirmation(c);
  if (c.statut === "prete" && c.modeLivraison === "retrait") mailPrete(c);
  if (c.statut === "expediee" && c.modeLivraison !== "retrait") mailExpedition(c);
  return c;
}

/** Note un remboursement déjà fait et envoie la note de crédit. */
export function annoncerRemboursement(id: number, montantCents: number, options: OptionsRemboursement = {}) {
  const r = enregistrerRemboursement(id, montantCents, options);
  if (r) mailRemboursement(r.commande, r.note ? -r.note.donnees.totalCents : montantCents, r.note);
  return r?.commande ?? null;
}

export function annoncerMessage(m: Message) {
  mailNouveauMessage(m);
  prevenir({ titre: `Message de ${m.nom}`, corps: m.message.slice(0, 140), lien: "/admin/messages", etiquette: `message-${m.id}` });
}

export function annoncerRetractation(r: Retractation) {
  const c = commandeParId(r.commandeId)!;
  mailAccuseRetractation(r, c);
  mailRetractationRecue(r, c);
  prevenir({
    titre: `Rétractation, commande ${c.numero}`,
    corps: `${r.nom} rend ${enumerer(r.lignes.map((l) => l.nom))}.`,
    lien: `/admin/commandes/${c.id}`,
    etiquette: `retractation-${r.id}`,
  });
}

/** Une étape du voyage du colis, signalée par Sendcloud. */
export function suivreColis(colisId: string, message: string, suivi: { numeroSuivi?: string; lienSuivi?: string } = {}) {
  const c = commandeDuColis(colisId);
  const etape = etapeDuColis(message);
  if (!c || !etape) return;
  if (etape === "souci")
    return prevenir({
      titre: `Souci avec le colis ${c.numero}`,
      corps: `Le colis de ${c.prenom} ${c.nom} n’a pas pu être livré. Regardez le suivi.`,
      lien: `/admin/commandes/${c.id}`,
      etiquette: `colis-${c.id}`,
    });
  // Le colis roule, mais personne n'a touché « C'est parti » : on prévient le client nous-mêmes.
  if (c.statut === "payee" || c.statut === "prete") annoncerExpedition(c.id, suivi);
  if (etape === "livre") marquerLivree(c.id);
}
