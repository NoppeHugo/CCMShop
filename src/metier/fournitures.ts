import "server-only";
import { asc, eq } from "drizzle-orm";
import { z } from "@/outils/zod";
import { bd, t } from "@/db";
import { FINITIONS, FORMES, MOTIFS, TYPES_FOURNITURE } from "@/db/schema";
import { champPrix, texte } from "./bijoux";
import { piecesUtiles } from "./composition";
import { fixerStock } from "./stock";

/** Encoder et ranger les perles, fils, fermoirs et pendentifs depuis l'espace de gestion. */

export type LigneFourniture = typeof t.fournitures.$inferSelect;

const couleur = z.string().regex(/^#[0-9a-f]{6}$/i, "Choisissez une couleur.");
const mesure = (mot: string, min: number, max: number) => z.number(mot).min(min, mot).max(max, mot);

export const schemaFourniture = z.object({
  type: z.enum(TYPES_FOURNITURE),
  nom: texte(60).min(1, "Donnez-lui un nom."),
  famille: texte(40),
  forme: z.enum(FORMES),
  finition: z.enum(FINITIONS),
  motif: z.enum(MOTIFS),
  couleur1: couleur,
  couleur2: couleur,
  couleur3: couleur,
  tailleMm: mesure("Une taille entre 0,3 et 80\u00a0mm.", 0.3, 80),
  longueurMm: mesure("Une longueur entre 0 et 80\u00a0mm.", 0, 80),
  prix: champPrix("Écrivez un prix, par exemple 0,80."),
  /** En pièces, ou en centimètres pour un fil. */
  stock: z.number().int().min(0).max(1_000_000),
  /** Le stock affiché à l'ouverture : une vente faite entre-temps ne doit pas être effacée. */
  avant: z.number().int().min(0).nullable(),
  seuilAlerte: z.number().int().min(0).max(100_000),
  photo: z
    .string()
    .regex(/^[a-z0-9]{8,40}$/)
    .nullable(),
  actif: z.boolean(),
});

export type SaisieFourniture = z.input<typeof schemaFourniture>;

export const fournitureParId = (id: number) => bd().select().from(t.fournitures).where(eq(t.fournitures.id, id)).get();

export const toutesLesFournitures = () =>
  bd().select().from(t.fournitures).orderBy(asc(t.fournitures.famille), asc(t.fournitures.ordre), asc(t.fournitures.nom)).all();

export function enregistrerFourniture(id: number | null, { prix: prixCents, stock, avant, ...v }: z.output<typeof schemaFourniture>) {
  return bd().transaction((tx) => {
    const ancienne = id ? tx.select().from(t.fournitures).where(eq(t.fournitures.id, id)).get() : undefined;
    // Un exemple qu'on a repris à son compte n'en est plus un.
    const valeurs = { ...v, prixCents, exemple: false };
    const f = ancienne ? tx.update(t.fournitures).set(valeurs).where(eq(t.fournitures.id, ancienne.id)).returning().get() : tx.insert(t.fournitures).values({ ...valeurs, stock: 0 }).returning().get();
    const change = ancienne ? stock - (avant ?? ancienne.stock) : stock;
    if (change !== 0) fixerStock(tx, { fournitureId: f.id }, f.stock + change);
    return f.id;
  });
}

/** Les pièces dont se servent les bijoux en 3D et les idées de départ, et les essais des clients si on les compte aussi. */
export function piecesMontees({ essais }: { essais: boolean }) {
  const creations = bd().select({ c: t.creations.composition }).from(t.creations).where(essais ? undefined : eq(t.creations.modele, true)).all();
  const bijoux = bd().select({ c: t.bijoux.composition }).from(t.bijoux).all();
  return new Set([...creations, ...bijoux].flatMap(({ c }) => (c ? piecesUtiles(c) : [])));
}

/** Ce dont un collier a besoin se met de côté, mais ne s'efface pas. */
export const utiliseeDansUnCollier = (id: number) => piecesMontees({ essais: true }).has(id);

export const supprimerFourniture = (id: number) => bd().delete(t.fournitures).where(eq(t.fournitures.id, id)).run();
