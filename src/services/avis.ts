import "server-only";
import { z } from "@/outils/zod";
import { annulerEnAttente, commandeParId } from "@/metier/commandes";
import { signatureValable } from "./envois";
import { annoncerRemboursement, confirmerCommande, suivreColis } from "./evenements";
import { avisDejaVu, commandeDuPaiement, lireAvis, lireSession, noterAvis, patienter, remboursementEnCours } from "./paiement";

/**
 * Les avis envoyés par Stripe et Sendcloud. Chaque fonction renvoie le code HTTP à répondre :
 * tant que ce n'est pas 200, l'expéditeur réessaie plus tard.
 */

export function traiterAvisStripe(corps: string, signature: string): number {
  let avis: ReturnType<typeof lireAvis>;
  try {
    avis = lireAvis(corps, signature);
  } catch (e) {
    console.error("Avis Stripe refusé\u00a0:", e instanceof Error ? e.message.split("\n")[0] : e);
    return 400;
  }
  if (avisDejaVu(avis.id)) return 200;

  switch (avis.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired": {
      const session = avis.data.object;
      const c = commandeParId(Number(session.metadata?.commande));
      // Le même compte Stripe peut servir à autre chose : on ne touche qu'à nos propres paiements.
      if (!c || c.stripeSession !== session.id) break;
      const p = lireSession(session);
      if (p.etat === "paye") confirmerCommande(c.id, { stripePaiement: p.paiement });
      else if (avis.type === "checkout.session.completed") patienter(c.id);
      else annulerEnAttente(c.id);
      break;
    }
    case "charge.refunded": {
      const { payment_intent: paiement, amount_refunded: rendu } = avis.data.object;
      const c = paiement ? commandeDuPaiement(typeof paiement === "string" ? paiement : paiement.id) : undefined;
      if (!c) break;
      // Le remboursement vient de nous et n'est pas encore noté : que Stripe repasse dans un moment.
      if (remboursementEnCours(c.id)) return 503;
      if (rendu > c.rembourseCents) annoncerRemboursement(c.id, rendu - c.rembourseCents, { motif: "Remboursement fait depuis Stripe" });
    }
  }
  noterAvis(avis.id);
  return 200;
}

const schemaAvisColis = z.object({
  action: z.string(),
  parcel: z
    .object({
      id: z.union([z.number(), z.string()]).transform(String),
      tracking_number: z.string().nullish(),
      tracking_url: z.string().nullish(),
      status: z.object({ message: z.string() }).nullish(),
    })
    .nullish(),
});

export function traiterAvisSendcloud(corps: string, signature: string | null): number {
  if (!signatureValable(corps, signature)) return 401;
  let brut: unknown;
  try {
    brut = JSON.parse(corps);
  } catch {
    return 400;
  }
  const { data: avis } = schemaAvisColis.safeParse(brut);
  if (avis?.action === "parcel_status_changed" && avis.parcel?.status)
    suivreColis(avis.parcel.id, avis.parcel.status.message, {
      numeroSuivi: avis.parcel.tracking_number ?? undefined,
      lienSuivi: avis.parcel.tracking_url ?? undefined,
    });
  return 200;
}
