import "server-only";
import { and, count, desc, eq, inArray, ne, sql, sum } from "drizzle-orm";
import { z } from "@/outils/zod";
import { bd, t, type Lien } from "@/db";
import { GENRES_CODE, SUPPORTS } from "@/db/schema";
import { dateLongue, enFrancais, finDuJour, jourCivil, lirePrix, minuit, prix } from "@/outils/format";
import { texte } from "./bijoux";
import type { Remise } from "./prix";

export { decrireRemise } from "@/outils/offre";

export type Campagne = typeof t.campagnes.$inferSelect;

/** Une commande en attente de paiement réserve son code, comme elle réserve son stock. */
const STATUTS_QUI_COMPTENT = ["en_attente", "payee", "prete", "expediee", "livree"] as const;

/** « noël 20 » et « NOEL20 » sont le même code. */
export const normaliserCode = (code: string) =>
  code
    .normalize("NFD")
    .replace(/[\u0300-\u036f\s]/g, "")
    .toUpperCase();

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
  if (!campagne || !campagne.actif) return { ok: false, raison: "Ce code n’existe pas ou n’est plus valable." };
  if (campagne.debutLe && maintenant < campagne.debutLe)
    return { ok: false, raison: `Ce code sera valable à partir du ${dateLongue(campagne.debutLe)}.` };
  if (campagne.finLe && maintenant > campagne.finLe)
    return { ok: false, raison: `Ce code n’est plus valable depuis le ${dateLongue(campagne.finLe)}.` };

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
    return { ok: false, raison: `Ce code s’applique dès ${prix(campagne.minimumCents)} d’achat.` };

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

/* ---------- Préparer une carte ---------- */

const jourOuRien = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Choisissez une date.");

export const schemaCampagne = z
  .object({
    nom: texte(60).min(1, "Donnez-lui un nom, pour vous y retrouver."),
    support: z.enum(SUPPORTS),
    genre: z.enum(GENRES_CODE),
    pourcent: z.number().int().min(0).max(100),
    montant: z.string(),
    code: z.string().transform(normaliserCode).pipe(z.string().min(3, "Au moins trois lettres.").max(14, "Quatorze signes au maximum.").regex(/^[A-Z0-9]+$/, "Des lettres et des chiffres seulement.")),
    debut: jourOuRien,
    fin: jourOuRien,
    titre: texte(40).transform(enFrancais),
    message: texte(110).transform(enFrancais),
    minimum: z.string(),
    maxUtilisations: z.number().int().min(1, "Au moins une fois.").max(100_000).nullable(),
    unParClient: z.boolean(),
    actif: z.boolean(),
  })
  .transform(({ pourcent, montant, minimum, debut, fin, ...v }, ctx) => {
    const souci = (champ: string, message: string) => ctx.addIssue({ code: "custom", path: [champ], message });
    const enCents = montant.trim() ? lirePrix(montant) : null;
    const minimumCents = minimum.trim() ? lirePrix(minimum) : 0;
    if (v.genre === "pourcentage" && pourcent < 1) souci("pourcent", "Combien offrez-vous\u00a0?");
    if (v.genre === "montant" && !enCents) souci("montant", "Écrivez un montant, par exemple 5.");
    if (minimumCents === null) souci("minimum", "Écrivez un montant, par exemple 30.");
    if (debut && fin && fin < debut) souci("fin", "La fin est avant le début.");
    return {
      ...v,
      valeur: v.genre === "pourcentage" ? pourcent : v.genre === "montant" ? (enCents ?? 0) : 0,
      minimumCents: minimumCents ?? 0,
      debutLe: debut ? minuit(debut) : null,
      finLe: fin ? finDuJour(fin) : null,
    };
  });

export type SaisieCampagne = z.input<typeof schemaCampagne>;

export const toutesLesCampagnes = () => bd().select().from(t.campagnes).orderBy(desc(t.campagnes.actif), desc(t.campagnes.id)).all();
export const campagneParId = (id: number) => bd().select().from(t.campagnes).where(eq(t.campagnes.id, id)).get();

/** NOEL20, sinon NOEL20B, NOEL20C : un chiffre de plus ferait croire à une autre réduction. */
export function codeLibre(prefere: string) {
  const pris = new Set(toutesLesCampagnes().map((c) => c.code));
  let code = prefere;
  for (let lettre = 66; pris.has(code) && lettre <= 90; lettre++) code = `${prefere}${String.fromCharCode(lettre)}`;
  return code;
}

/**
 * Le QR code d'une carte imprimée ne change plus jamais : son adresse est choisie une fois, à la création.
 * Elle est courte, pour que les petits carrés restent gros.
 */
function adresseLibre(code: string) {
  const base = code.toLowerCase().slice(0, 12);
  const prises = new Set(toutesLesCampagnes().map((c) => c.slug));
  let slug = base;
  for (let n = 2; prises.has(slug); n++) slug = `${base}${n}`;
  return slug;
}

export function enregistrerCampagne(id: number | null, v: z.output<typeof schemaCampagne>) {
  return id === null
    ? bd().insert(t.campagnes).values({ ...v, slug: adresseLibre(v.code) }).returning().get()
    : bd().update(t.campagnes).set(v).where(eq(t.campagnes.id, id)).returning().get();
}

export const activerCampagne = (id: number, actif: boolean) => bd().update(t.campagnes).set({ actif }).where(eq(t.campagnes.id, id)).run();

/** Une carte déjà scannée ou déjà utilisée est dans des sacs et des boîtes : on l'arrête, on ne l'efface pas. */
export function supprimerCampagne(id: number) {
  const utilisee = bd().select({ id: t.commandes.id }).from(t.commandes).where(eq(t.commandes.campagneId, id)).get() ?? bd().select({ id: t.visites.campagneId }).from(t.visites).where(eq(t.visites.campagneId, id)).get();
  if (utilisee) return false;
  bd().delete(t.campagnes).where(eq(t.campagnes.id, id)).run();
  return true;
}

export type EtatCampagne = "active" | "a_venir" | "finie" | "arretee";
export function etatCampagne(c: Campagne, maintenant = new Date()): EtatCampagne {
  if (!c.actif) return "arretee";
  if (c.debutLe && maintenant < c.debutLe) return "a_venir";
  return c.finLe && maintenant > c.finLe ? "finie" : "active";
}
