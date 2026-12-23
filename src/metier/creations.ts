import "server-only";
import { and, asc, desc, eq, inArray, lt, min, notInArray, sql } from "drizzle-orm";
import { z } from "@/outils/zod";
import { bd, t } from "@/db";
import { jetonAleatoire } from "@/securite/jetons";
import type { Composition } from "@/outils/types";
import { index, piecesUtiles, prixComposition, problemeComposition, type Atelier, type Fourniture } from "./composition";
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

/* ---------- Idées de départ ---------- */

/** Toutes les idées de départ, même celles qu'on ne peut plus monter. */
export function tousLesModeles() {
  const atelier = lireAtelier();
  return bd()
    .select()
    .from(t.creations)
    .where(eq(t.creations.modele, true))
    .orderBy(asc(t.creations.ordre), desc(t.creations.id))
    .all()
    .map((c) => etatCreation(c, atelier));
}

/** Celles que l'atelier propose : seulement ce qu'on peut monter aujourd'hui. */
export const modelesDisponibles = () =>
  tousLesModeles()
    .filter((e) => !e.probleme)
    .map(({ creation: c, prixCents }) => ({ jeton: c.jeton, nom: c.nom, prixCents, apercu: c.apercu, composition: c.composition }));

export const modeleParId = (id: number) =>
  bd()
    .select()
    .from(t.creations)
    .where(and(eq(t.creations.id, id), eq(t.creations.modele, true)))
    .get();

const devantLesAutres = () => (bd().select({ o: min(t.creations.ordre) }).from(t.creations).where(eq(t.creations.modele, true)).get()?.o ?? 1) - 1;

/**
 * Une nouvelle idée passe devant les autres. Une idée changée garde sa place, et l'ancienne version
 * reste dans la base sans être proposée : quelqu'un l'a peut-être déjà dans son panier.
 */
export function garderModele(ancien: Creation | null, composition: Composition, { nom, apercu }: { nom: string; apercu: string | null }) {
  const ordre = ancien?.ordre ?? devantLesAutres();
  const r = enregistrerCreation(composition, { nom, apercu, modele: true });
  if (!r.ok) return r;
  bd().update(t.creations).set({ ordre }).where(eq(t.creations.id, r.creation.id)).run();
  if (ancien) retirerModele(ancien.id);
  return r;
}

export const mettreDevant = (id: number) => bd().update(t.creations).set({ ordre: devantLesAutres() }).where(eq(t.creations.id, id)).run();

/** L'idée n'est plus proposée. Elle redevient un simple essai, qui s'efface après trois mois si personne ne le commande. */
export const retirerModele = (id: number) => bd().update(t.creations).set({ modele: false, exemple: false, creeLe: new Date() }).where(eq(t.creations.id, id)).run();

/* ---------- Montrer en 3D ---------- */

/** Les pièces d'un collier, même celles que l'atelier ne propose plus : de quoi le montrer. Rien s'il en manque une. */
export function piecesDe(c: Composition): Fourniture[] | null {
  const ids = piecesUtiles(c);
  const pieces = bd().select(COLONNES).from(t.fournitures).where(inArray(t.fournitures.id, ids)).all();
  return pieces.length === ids.length ? pieces : null;
}

/** Longueurs d'un collier déjà fait : Sylvie n'a pas suivi la liste proposée aux clients. */
const LONGUEURS_FAITES = [35, 38, 40, 42, 45, 48, 50, 55, 60, 65, 70, 75, 80, 90, 100, 120];

/**
 * L'atelier pour refaire en 3D un collier qui existe déjà. Ses perles sont enfilées depuis longtemps :
 * le stock du moment ne compte pas, et ce qui est de côté peut encore servir.
 */
export function atelierSansCompter(c: Composition | null): Atelier {
  const atelier = lireAtelier();
  const siennes = c ? (piecesDe(c) ?? []) : [];
  const connues = new Set(atelier.fournitures.map((f) => f.id));
  return {
    ...atelier,
    fournitures: [...atelier.fournitures, ...siennes.filter((f) => !connues.has(f.id))].map((f) => ({ ...f, stock: 100_000 })),
    longueurs: [...new Set([...atelier.longueurs, ...LONGUEURS_FAITES, ...(c ? [c.longueurCm] : [])])].toSorted((a, b) => a - b),
  };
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
