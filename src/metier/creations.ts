import "server-only";
import { and, asc, desc, eq, lt, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { bd, t } from "@/db";
import { jetonAleatoire } from "@/securite/jetons";
import type { Composition } from "@/outils/types";
import { index, prixComposition, problemeComposition, type Atelier, type Fourniture } from "./composition";
import { lireReglages } from "./reglages";

export const schemaComposition = z.object({
  v: z.literal(1),
  longueurCm: z.number().int().min(20).max(120),
  filId: z.number().int().positive(),
  fermoirId: z.number().int().positive(),
  perles: z.array(z.number().int().positive()).max(600),
  pendentifId: z.number().int().positive().nullable(),
}) satisfies z.ZodType<Composition>;

const COLONNES = {
  id: t.fournitures.id,
  type: t.fournitures.type,
  nom: t.fournitures.nom,
  famille: t.fournitures.famille,
  forme: t.fournitures.forme,
  finition: t.fournitures.finition,
  motif: t.fournitures.motif,
  couleur1: t.fournitures.couleur1,
  couleur2: t.fournitures.couleur2,
  couleur3: t.fournitures.couleur3,
  tailleMm: t.fournitures.tailleMm,
  longueurMm: t.fournitures.longueurMm,
  prixCents: t.fournitures.prixCents,
  stock: t.fournitures.stock,
  photo: t.fournitures.photo,
};

/** Tout ce que l'atelier propose en ce moment. */
export function lireAtelier(): Atelier {
  const { creation } = lireReglages();
  const fournitures: Fourniture[] = bd()
    .select(COLONNES)
    .from(t.fournitures)
    .where(eq(t.fournitures.actif, true))
    .orderBy(asc(t.fournitures.type), asc(t.fournitures.ordre), asc(t.fournitures.nom))
    .all();
  return { fournitures, longueurs: creation.longueurs, mainOeuvreCents: creation.mainOeuvreCents };
}

/** L'atelier est ouvert s'il y a de quoi monter un collier. */
export function atelierOuvert() {
  if (!lireReglages().creation.active) return false;
  const types = new Set(
    bd()
      .selectDistinct({ type: t.fournitures.type })
      .from(t.fournitures)
      .where(and(eq(t.fournitures.actif, true), sql`${t.fournitures.stock} > 0`))
      .all()
      .map((l) => l.type),
  );
  return types.has("perle") && types.has("fil") && types.has("fermoir");
}

export type Creation = typeof t.creations.$inferSelect;

export const creationParJeton = (jeton: string) =>
  bd().select().from(t.creations).where(eq(t.creations.jeton, jeton)).get();

/** Enregistre un collier après avoir tout revérifié et recalculé le prix côté serveur. */
export function enregistrerCreation(
  composition: Composition,
  { nom = "", apercu = null, modele = false }: { nom?: string; apercu?: string | null; modele?: boolean } = {},
): { ok: true; creation: Creation } | { ok: false; raison: string } {
  const atelier = lireAtelier();
  const parId = index(atelier.fournitures);
  const raison = problemeComposition(composition, atelier, parId);
  if (raison) return { ok: false, raison };
  const creation = bd()
    .insert(t.creations)
    .values({
      jeton: jetonAleatoire(12),
      nom: nom.trim().slice(0, 60),
      composition,
      apercu,
      prixCents: prixComposition(composition, atelier, parId),
      modele,
    })
    .returning()
    .get();
  return { ok: true, creation };
}

export type EtatCreation = { creation: Creation; prixCents: number; probleme: string | null };

/** Prix et disponibilité d'un collier enregistré, au jour d'aujourd'hui. */
export function etatCreation(creation: Creation, atelier = lireAtelier()): EtatCreation {
  const parId = index(atelier.fournitures);
  const probleme = problemeComposition(creation.composition, atelier, parId);
  return {
    creation,
    probleme,
    prixCents: probleme ? creation.prixCents : prixComposition(creation.composition, atelier, parId),
  };
}

/** Idées de départ proposées par l'atelier, seulement celles qu'on peut monter aujourd'hui. */
export function modelesDisponibles() {
  const atelier = lireAtelier();
  return bd()
    .select()
    .from(t.creations)
    .where(eq(t.creations.modele, true))
    .orderBy(asc(t.creations.ordre), desc(t.creations.id))
    .all()
    .map((c) => etatCreation(c, atelier))
    .filter((e) => !e.probleme);
}

/** Efface les essais de plus de 90 jours que personne n'a commandés. Renvoie les aperçus à supprimer. */
export function oublierVieuxEssais() {
  const limite = new Date(Date.now() - 90 * 86_400_000);
  const commandees = bd()
    .select({ id: t.lignes.creationId })
    .from(t.lignes)
    .where(sql`${t.lignes.creationId} is not null`);
  return bd()
    .delete(t.creations)
    .where(and(eq(t.creations.modele, false), lt(t.creations.creeLe, limite), notInArray(t.creations.id, commandees)))
    .returning({ apercu: t.creations.apercu })
    .all()
    .flatMap((l) => (l.apercu ? [l.apercu] : []));
}
