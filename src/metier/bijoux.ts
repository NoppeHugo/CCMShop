import "server-only";
import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import { z } from "@/outils/zod";
import { bd, t, type Transaction } from "@/db";
import type { STATUTS_BIJOU } from "@/db/schema";
import { lirePrix, slugifier } from "@/outils/format";
import type { Composition } from "@/outils/types";
import { bijouParId, slugLibre, type FicheBijou } from "./catalogue";
import { fixerStock } from "./stock";

/** Créer, changer et ranger les bijoux depuis l'espace de gestion. */

export type StatutBijou = (typeof STATUTS_BIJOU)[number];

export const texte = (max: number) => z.string().trim().max(max, `${max} signes au maximum.`);

/** Un prix comme on l'écrit : « 34,50 », « 34.5 », « 34 € ». */
export const champPrix = (vide = "Écrivez un prix, par exemple 34,50.") =>
  z.string().transform((v, ctx) => {
    const cents = lirePrix(v);
    if (cents === null || cents > 1_000_000) {
      ctx.addIssue({ code: "custom", message: vide });
      return z.NEVER;
    }
    return cents;
  });

export const schemaPhoto = z.object({ fichier: z.string().regex(/^[a-z0-9]{8,40}$/), largeur: z.number().int().positive(), hauteur: z.number().int().positive() });

export const schemaBijou = z
  .object({
    nom: texte(80).min(1, "Donnez-lui un nom."),
    prix: champPrix(),
    description: texte(3000),
    matieres: texte(300),
    dimensions: texte(200),
    entretien: texte(600),
    categorieId: z.number().int().positive().nullable(),
    nouveauRayon: texte(40).default(""),
    pieceUnique: z.boolean(),
    vedette: z.boolean(),
    seuilAlerte: z.number().int().min(0).max(99),
    poidsGrammes: z.number().int().min(1, "Un poids en grammes.").max(5000),
    photos: z.array(schemaPhoto).max(12, "Douze photos au maximum."),
    variantes: z
      .array(
        z.object({
          id: z.number().int().positive().nullable(),
          nom: texte(40),
          stock: z.number().int().min(0).max(9999),
          /** Le stock affiché à l'ouverture de la page. Une vente faite entre-temps ne doit pas être effacée. */
          avant: z.number().int().min(0).nullable(),
        }),
      )
      .min(1)
      .max(30, "Trente couleurs au maximum."),
  })
  .superRefine((b, ctx) => {
    if (b.variantes.length === 1) return;
    const vus = new Set<string>();
    b.variantes.forEach((v, i) => {
      const nom = v.nom.toLowerCase();
      if (!nom) ctx.addIssue({ code: "custom", path: ["variantes", i, "nom"], message: "Donnez un nom à chaque couleur." });
      else if (vus.has(nom)) ctx.addIssue({ code: "custom", path: ["variantes", i, "nom"], message: "Deux couleurs portent le même nom." });
      vus.add(nom);
    });
  });

export type SaisieBijou = z.input<typeof schemaBijou>;

function rayon(tx: Transaction, nom: string) {
  const slug = slugifier(nom);
  const deja = tx.select().from(t.categories).where(eq(t.categories.slug, slug)).get();
  if (deja) return deja.id;
  const ordre = tx.select().from(t.categories).all().length;
  return tx.insert(t.categories).values({ nom, slug, ordre }).returning().get().id;
}

/** Enregistre un bijou, ses photos et ses couleurs. `statut` ne change que si on le demande. */
export function enregistrerBijou(id: number | null, b: z.output<typeof schemaBijou>, statut?: StatutBijou): FicheBijou {
  const fini = bd().transaction((tx) => {
    const avant = id ? tx.select().from(t.bijoux).where(eq(t.bijoux.id, id)).get() : undefined;
    const futur = statut ?? avant?.statut ?? "brouillon";
    const valeurs = {
      nom: b.nom,
      prixCents: b.prix,
      description: b.description,
      matieres: b.matieres,
      dimensions: b.dimensions,
      entretien: b.entretien,
      categorieId: b.nouveauRayon ? rayon(tx, b.nouveauRayon) : b.categorieId,
      pieceUnique: b.pieceUnique,
      vedette: b.vedette,
      seuilAlerte: b.seuilAlerte,
      poidsGrammes: b.poidsGrammes,
      statut: futur,
      // Un exemple qu'on a repris à son compte n'en est plus un : il ne part pas avec les autres.
      exemple: false,
      majLe: new Date(),
      publieLe: avant?.publieLe ?? (futur === "en_ligne" ? new Date() : null),
      // Une adresse déjà partagée ou imprimée ne change plus, même si le nom change.
      slug: avant?.publieLe ? avant.slug : slugLibre(b.nom, avant?.id, tx),
    };
    const bijou = avant
      ? tx.update(t.bijoux).set(valeurs).where(eq(t.bijoux.id, avant.id)).returning().get()
      : tx.insert(t.bijoux).values(valeurs).returning().get();

    const variantes = b.pieceUnique ? b.variantes.slice(0, 1) : b.variantes;
    const connues = new Map(tx.select().from(t.variantes).where(eq(t.variantes.bijouId, bijou.id)).all().map((v) => [v.id, v]));
    const gardees = variantes.flatMap((v) => (v.id && connues.has(v.id) ? [v.id] : []));
    tx.delete(t.variantes)
      .where(and(eq(t.variantes.bijouId, bijou.id), gardees.length ? notInArray(t.variantes.id, gardees) : undefined))
      .run();
    variantes.forEach((v, ordre) => {
      const nom = variantes.length > 1 || v.nom ? v.nom || null : null;
      const connue = v.id ? connues.get(v.id) : undefined;
      const varianteId = connue
        ? tx.update(t.variantes).set({ nom, ordre }).where(eq(t.variantes.id, connue.id)).returning().get().id
        : tx.insert(t.variantes).values({ bijouId: bijou.id, nom, ordre, stock: 0 }).returning().get().id;
      const change = connue ? v.stock - (v.avant ?? connue.stock) : v.stock;
      const total = Math.max(0, (connue?.stock ?? 0) + change);
      if (change !== 0) fixerStock(tx, { varianteId }, b.pieceUnique ? Math.min(1, total) : total);
    });

    // Les fichiers retirés s'effacent plus tard, d'eux-mêmes, s'ils n'illustrent aucune commande.
    tx.delete(t.photos).where(eq(t.photos.bijouId, bijou.id)).run();
    if (b.photos.length) tx.insert(t.photos).values(b.photos.map((p, ordre) => ({ ...p, bijouId: bijou.id, ordre }))).run();
    return bijou.id;
  });
  return bijouParId(fini)!;
}

export function changerStatutBijou(id: number, statut: StatutBijou) {
  const b = bijouParId(id);
  if (!b) return null;
  bd()
    .update(t.bijoux)
    .set({ statut, majLe: new Date(), publieLe: b.publieLe ?? (statut === "en_ligne" ? new Date() : null) })
    .where(eq(t.bijoux.id, id))
    .run();
  return bijouParId(id)!;
}

/** Le même collier refait dans l'atelier, pour qu'on puisse le tourner et le voir porté. Rien : plus de vue 3D. */
export const changerVue3d = (id: number, composition: Composition | null) => bd().update(t.bijoux).set({ composition }).where(eq(t.bijoux.id, id)).run();

export const supprimerBijou = (id: number) => bd().delete(t.bijoux).where(eq(t.bijoux.id, id)).run();

/** Repart d'un bijou existant : mêmes textes, mêmes couleurs, mais ni photo ni stock. */
export function copierBijou(id: number) {
  const b = bijouParId(id);
  if (!b) return null;
  return bd().transaction((tx) => {
    const nom = `${b.nom} (copie)`.slice(0, 80);
    const { description, matieres, dimensions, entretien, categorieId, prixCents, pieceUnique, seuilAlerte, poidsGrammes } = b;
    const copie = tx
      .insert(t.bijoux)
      .values({ nom, slug: slugLibre(nom, undefined, tx), description, matieres, dimensions, entretien, categorieId, prixCents, pieceUnique, seuilAlerte, poidsGrammes, statut: "brouillon" })
      .returning()
      .get();
    tx.insert(t.variantes).values(b.variantes.map((v, ordre) => ({ bijouId: copie.id, nom: v.nom, ordre, stock: 0 }))).run();
    return copie.id;
  });
}

/* ---------- Rayons ---------- */

export const ajouterRayon = (nom: string) => bd().transaction((tx) => rayon(tx, nom));

/** Le nom change, l'adresse reste : un lien déjà partagé continue de marcher. */
export const renommerRayon = (id: number, nom: string) => bd().update(t.categories).set({ nom }).where(eq(t.categories.id, id)).run();

export const supprimerRayon = (id: number) => bd().delete(t.categories).where(eq(t.categories.id, id)).run();

export function rangerRayons(ids: number[]) {
  bd().transaction((tx) => ids.forEach((id, ordre) => tx.update(t.categories).set({ ordre }).where(eq(t.categories.id, id)).run()));
}

/** Combien de pièces de ce bijou sont parties, sur le site et au marché. */
export function piecesVendues(id: number) {
  const r = bd()
    .select({ n: sql<number>`coalesce(sum(${t.lignes.quantite}), 0)` })
    .from(t.lignes)
    .innerJoin(t.variantes, eq(t.variantes.id, t.lignes.varianteId))
    .innerJoin(t.commandes, eq(t.commandes.id, t.lignes.commandeId))
    .where(and(eq(t.variantes.bijouId, id), inArray(t.commandes.statut, ["payee", "prete", "expediee", "livree"])))
    .get();
  return r?.n ?? 0;
}
