import "server-only";
import Stripe from "stripe";
import { and, desc, eq, like } from "drizzle-orm";
import { bd, t } from "@/db";
import { DUREE_PAIEMENT_MIN, type Commande, type CommandeComplete } from "@/metier/commandes";
import { PARFUMS } from "@/outils/couleur";
import { cheminPartage } from "@/outils/photo";
import { adresseSite, lienAbsolu } from "@/outils/site";

const memoire = globalThis as unknown as { __stripe?: Stripe; __remboursements?: Set<number> };

export const stripeBranche = () => Boolean(process.env.STRIPE_CLE_SECRETE);
/** Pour visiter la boutique sans compte Stripe : le paiement est simulé, et c'est écrit partout. */
export const modeDemonstration = () => process.env.PAIEMENT_DEMO === "1" && !stripeBranche();
export const paiementPossible = () => stripeBranche() || modeDemonstration();
/** Une clé « sk_test_ » ou « rk_test_ » n'encaisse rien. */
export const stripeEnTest = () => /^(sk|rk)_test_/.test(process.env.STRIPE_CLE_SECRETE ?? "");
/** Rien n'est payé pour de vrai : un bandeau le dit partout, et les commandes passées ainsi s'effacent avant d'ouvrir. */
export const boutiqueEnEssai = () => modeDemonstration() || stripeEnTest();

function stripe() {
  if (!memoire.__stripe) {
    // STRIPE_API ne sert qu'aux tests automatiques, pour viser un faux Stripe local.
    const api = process.env.STRIPE_API ? new URL(process.env.STRIPE_API) : null;
    memoire.__stripe = new Stripe(process.env.STRIPE_CLE_SECRETE!, {
      maxNetworkRetries: 2,
      timeout: 20_000,
      appInfo: { name: "Colliers-Colliers Maison" },
      ...(api ? { host: api.hostname, port: Number(api.port), protocol: api.protocol === "http:" ? ("http" as const) : ("https" as const) } : {}),
    });
  }
  return memoire.__stripe;
}

const euros = (nom: string, cents: number, quantite = 1, image?: string | null): Stripe.Checkout.SessionCreateParams.LineItem => ({
  quantity: quantite,
  price_data: {
    currency: "eur",
    unit_amount: cents,
    product_data: { name: nom.slice(0, 250), ...(image ? { images: [image] } : {}) },
  },
});

/** Ouvre la page de paiement de Stripe pour cette commande et renvoie son adresse. */
export async function ouvrirPaiement(c: CommandeComplete): Promise<string> {
  // Stripe va chercher les images lui-même : inutile de lui donner une adresse locale.
  const publique = adresseSite().startsWith("https:");
  const reference = `commande-${c.id}-${c.jeton.slice(0, 8)}`;
  const remise =
    c.remiseCents > 0
      ? await stripe().coupons.create(
          { amount_off: c.remiseCents, currency: "eur", duration: "once", max_redemptions: 1, name: (c.code ?? "Remise").slice(0, 40), metadata: { commande: String(c.id) } },
          { idempotencyKey: `${reference}-remise` },
        )
      : null;

  const session = await stripe().checkout.sessions.create(
    {
      mode: "payment",
      locale: "fr",
      submit_type: "pay",
      customer_email: c.email,
      client_reference_id: c.jeton,
      metadata: { commande: String(c.id) },
      payment_intent_data: { description: `Commande de ${c.prenom} ${c.nom}`, metadata: { commande: String(c.id) } },
      line_items: [
        ...c.lignes.map((l) => euros(l.nom, l.prixCents, l.quantite, publique && l.photo ? lienAbsolu(cheminPartage(l.photo)) : null)),
        ...(c.emballageCents > 0 ? [euros("Emballage cadeau", c.emballageCents)] : []),
        ...(c.livraisonCents > 0 ? [euros(c.modeLivraison === "relais" ? "Livraison en point relais" : "Livraison à domicile", c.livraisonCents)] : []),
      ],
      ...(remise ? { discounts: [{ coupon: remise.id }] } : {}),
      expires_at: Math.floor(Date.now() / 1000) + DUREE_PAIEMENT_MIN * 60,
      success_url: lienAbsolu(`/commande/${c.jeton}?merci=1`),
      cancel_url: lienAbsolu(`/commander?reprise=${c.jeton}`),
      branding_settings: {
        display_name: "Colliers-Colliers Maison",
        background_color: "#ffffff",
        button_color: PARFUMS.framboise,
        border_style: "rounded",
        font_family: "nunito",
      },
    },
    { idempotencyKey: reference },
  );
  if (!session.url) throw new Error("Stripe n’a pas renvoyé d’adresse de paiement.");
  bd().update(t.commandes).set({ stripeSession: session.id }).where(eq(t.commandes.id, c.id)).run();
  return session.url;
}

export type EtatPaiement = { etat: "paye"; paiement: string | null; montantCents: number } | { etat: "en_cours" | "attente" | "ferme" };

/**
 * Demande à Stripe où en est une commande. On ne se fie jamais à la seule adresse de retour :
 * n'importe qui peut l'ouvrir.
 */
export async function etatPaiement(c: Pick<Commande, "stripeSession">): Promise<EtatPaiement> {
  if (!joignable(c)) return { etat: "ferme" };
  return lireSession(await stripe().checkout.sessions.retrieve(c.stripeSession));
}

/** Une page de paiement ouverte avec la clé de test n'existe pas pour la vraie clé, et l'inverse. */
function joignable(c: Pick<Commande, "stripeSession">): c is { stripeSession: string } {
  return stripeBranche() && c.stripeSession !== null && c.stripeSession.startsWith("cs_test_") === stripeEnTest();
}

export function lireSession(s: Stripe.Checkout.Session): EtatPaiement {
  if (s.payment_status === "paid" || s.payment_status === "no_payment_required")
    return {
      etat: "paye",
      paiement: typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? null),
      montantCents: s.amount_total ?? 0,
    };
  // Terminé mais pas encore payé : un virement ou une domiciliation met quelques jours à arriver.
  if (s.status === "complete") return { etat: "attente" };
  return { etat: s.status === "open" ? "en_cours" : "ferme" };
}

/** Ferme la page de paiement d'une commande abandonnée : on ne paie pas pour une pièce remise en vente. */
export async function fermerPaiement(c: Pick<Commande, "stripeSession">) {
  if (!joignable(c)) return;
  await stripe().checkout.sessions.expire(c.stripeSession);
}

export async function adressePaiement(c: Pick<Commande, "stripeSession">) {
  if (!joignable(c)) return null;
  const s = await stripe().checkout.sessions.retrieve(c.stripeSession);
  return s.status === "open" ? s.url : null;
}

/* ---------- Remboursements ---------- */

const enCours = (memoire.__remboursements ??= new Set());
/** Vrai pendant qu'on rembourse depuis l'espace de gestion : l'avis de Stripe attend que ce soit noté. */
export const remboursementEnCours = (commandeId: number) => enCours.has(commandeId);

/**
 * Rend l'argent, puis laisse l'appelant noter le remboursement.
 * La clé d'idempotence contient ce qui a déjà été rendu : un double clic ne rembourse qu'une fois.
 */
export async function rembourser<T>(c: Commande, montantCents: number, noter: () => T): Promise<T> {
  enCours.add(c.id);
  try {
    if (c.stripePaiement && stripeBranche())
      await stripe().refunds.create(
        { payment_intent: c.stripePaiement, amount: montantCents, metadata: { commande: String(c.id) } },
        { idempotencyKey: `remboursement-${c.id}-${c.rembourseCents}-${montantCents}` },
      );
    return noter();
  } finally {
    enCours.delete(c.id);
  }
}

/* ---------- Avis envoyés par Stripe ---------- */

/** Vérifie la signature et relit l'avis. Lève une erreur si quelqu'un se fait passer pour Stripe. */
export function lireAvis(corps: string, signature: string) {
  const secret = process.env.STRIPE_SECRET_WEBHOOK;
  if (!secret) throw new Error("STRIPE_SECRET_WEBHOOK n’est pas réglé.");
  return Stripe.webhooks.constructEvent(corps, signature, secret);
}

export const commandeDuPaiement = (paiement: string) =>
  bd().select().from(t.commandes).where(eq(t.commandes.stripePaiement, paiement)).get();

/** Un avis peut arriver deux fois. Renvoie faux s'il a déjà été traité. */
export const avisDejaVu = (id: string) => Boolean(bd().select().from(t.evenements).where(eq(t.evenements.id, id)).get());
/** La dernière fois que Stripe a prévenu la boutique d'un paiement. Jamais, si l'adresse des avis n'est pas bonne. */
export const dernierAvis = () => bd().select({ le: t.evenements.creeLe }).from(t.evenements).where(like(t.evenements.id, "evt_%")).orderBy(desc(t.evenements.creeLe)).limit(1).get()?.le ?? null;
export const noterAvis = (id: string) => bd().insert(t.evenements).values({ id }).onConflictDoNothing().run();

/** La commande attend un paiement différé : on garde ses pièces plus longtemps. */
export const patienter = (id: number, jours = 8) =>
  bd()
    .update(t.commandes)
    .set({ expireLe: new Date(Date.now() + jours * 86_400_000) })
    .where(and(eq(t.commandes.id, id), eq(t.commandes.statut, "en_attente")))
    .run();
