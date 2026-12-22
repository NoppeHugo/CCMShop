import "server-only";
import { and, count, desc, eq, inArray, ne, sql, sum } from "drizzle-orm";
import { bd, t, type Lien } from "@/db";
import { dateLongue, jourCivil, prix } from "@/outils/format";
import type { Remise } from "./prix";

export type Campagne = typeof t.campagnes.$inferSelect;

/** Une commande en attente de paiement réserve son code, comme elle réserve son stock. */
const STATUTS_QUI_COMPTENT = ["en_attente", "payee", "prete", "expediee", "livree"] as const;

export const normaliserCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, "");

export function campagneParCode(code: string) {
  const propre = normaliserCode(code);
  if (!propre) return undefined;
  return bd().select().from(t.campagnes).where(eq(t.campagnes.code, propre)).get();
}

export const campagneParSlug = (slug: string) =>
  bd().select().from(t.campagnes).where(eq(t.campagnes.slug, slug.toLowerCase())).get();

export type Verdict = { ok: true; campagne: Campagne; remise: Remise } | { ok: false; raison: string };

/**
 * Un code est-il utilisable, maintenant, par cette personne ?
 * Sans adresse mail (dans le panier), on vérifie tout sauf « une fois par client ».
 */
export function verifierCampagne(
  campagne: Campagne | undefined,
  { email, sousTotalCents, lien = bd(), maintenant = new Date() }: { email?: string; sousTotalCents?: number; lien?: Lien; maintenant?: Date } = {},
): Verdict {
  if (!campagne || !campagne.actif) return { ok: false, raison: "Ce code n'existe pas ou n'est plus valable." };
  if (campagne.debutLe && maintenant < campagne.debutLe)
    return { ok: false, raison: `Ce code sera valable à partir du ${dateLongue(campagne.debutLe)}.` };
  if (campagne.finLe && maintenant > campagne.finLe)
    return { ok: false, raison: `Ce code n'est plus valable depuis le ${dateLongue(campagne.finLe)}.` };

  if (campagne.maxUtilisations !== null) {
    const { n } = lien
      .select({ n: count() })
      .from(t.commandes)
      .where(and(eq(t.commandes.campagneId, campagne.id), inArray(t.commandes.statut, [...STATUTS_QUI_COMPTENT])))
      .get()!;
    if (n >= campagne.maxUtilisations) return { ok: false, raison: "Ce code a déjà été utilisé le nombre de fois prévu." };
  }

  if (campagne.unParClient && email) {
    const deja = lien
      .select({ id: t.commandes.id })
      .from(t.commandes)
      .where(
        and(
          eq(t.commandes.campagneId, campagne.id),
          eq(t.commandes.email, email.trim().toLowerCase()),
          inArray(t.commandes.statut, STATUTS_QUI_COMPTENT.filter((s) => s !== "en_attente")),
        ),
      )
      .get();
    if (deja) return { ok: false, raison: "Vous avez déjà profité de ce code." };
  }

  if (sousTotalCents !== undefined && sousTotalCents < campagne.minimumCents)
    return { ok: false, raison: `Ce code s'applique dès ${prix(campagne.minimumCents)} d'achat.` };

  return {
    ok: true,
    campagne,
    remise: { genre: campagne.genre, valeur: campagne.valeur, minimumCents: campagne.minimumCents },
  };
}

/** La carte à montrer au client du marché : valable aujourd'hui, celle du marché d'abord, la plus récente ensuite. */
export function campagneAMontrer(): Campagne | undefined {
  const valables = bd().select().from(t.campagnes).where(eq(t.campagnes.actif, true)).orderBy(desc(t.campagnes.id)).all().filter((c) => verifierCampagne(c).ok);
  return valables.find((c) => c.support === "marche") ?? valables.find((c) => c.support === "colis");
}

/** « 20 % offerts », « 5 € offerts », « Livraison offerte » */
export function decrireRemise(c: Pick<Campagne, "genre" | "valeur">) {
  if (c.genre === "livraison") return "Livraison offerte";
  return c.genre === "pourcentage" ? `${c.valeur}\u00a0% offerts` : `${prix(c.valeur)} offerts`;
}

/** Compte un passage par le QR code. Aucun cookie, aucune donnée personnelle : juste un total par jour. */
export function noterVisite(campagneId: number) {
  bd()
    .insert(t.visites)
    .values({ campagneId, jour: jourCivil(), nombre: 1 })
    .onConflictDoUpdate({
      target: [t.visites.campagneId, t.visites.jour],
      set: { nombre: sql`${t.visites.nombre} + 1` },
    })
    .run();
}

export type BilanCampagne = { visites: number; commandes: number; ventesCents: number };

export function bilans(): Map<number, BilanCampagne> {
  const sortie = new Map<number, BilanCampagne>();
  const ligne = (id: number) => {
    if (!sortie.has(id)) sortie.set(id, { visites: 0, commandes: 0, ventesCents: 0 });
    return sortie.get(id)!;
  };
  for (const v of bd()
    .select({ id: t.visites.campagneId, n: sum(t.visites.nombre).mapWith(Number) })
    .from(t.visites)
    .groupBy(t.visites.campagneId)
    .all())
    ligne(v.id).visites = v.n;
  for (const c of bd()
    .select({ id: t.commandes.campagneId, n: count(), total: sum(t.commandes.totalCents).mapWith(Number) })
    .from(t.commandes)
    .where(and(inArray(t.commandes.statut, STATUTS_QUI_COMPTENT.filter((s) => s !== "en_attente")), ne(t.commandes.canal, "marche")))
    .groupBy(t.commandes.campagneId)
    .all()) {
    if (c.id === null) continue;
    const l = ligne(c.id);
    l.commandes = c.n;
    l.ventesCents = c.total;
  }
  return sortie;
}
