import "server-only";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { bd, t, type Lien } from "@/db";
import { slugifier } from "@/outils/format";

export type Bijou = typeof t.bijoux.$inferSelect;
export type Variante = typeof t.variantes.$inferSelect;
export type Photo = typeof t.photos.$inferSelect;
export type Categorie = typeof t.categories.$inferSelect;

export type FicheBijou = Bijou & {
  variantes: Variante[];
  photos: Photo[];
  categorie: Categorie | null;
  /** Total des pièces disponibles, toutes déclinaisons confondues. */
  stock: number;
};

/** Complète des bijoux avec leurs déclinaisons, photos et catégorie, sans requête par bijou. */
function completer(bijoux: Bijou[]): FicheBijou[] {
  if (bijoux.length === 0) return [];
  const ids = bijoux.map((b) => b.id);
  const variantes = Map.groupBy(
    bd().select().from(t.variantes).where(inArray(t.variantes.bijouId, ids)).orderBy(asc(t.variantes.ordre), asc(t.variantes.id)).all(),
    (v) => v.bijouId,
  );
  const photos = Map.groupBy(
    bd().select().from(t.photos).where(inArray(t.photos.bijouId, ids)).orderBy(asc(t.photos.ordre), asc(t.photos.id)).all(),
    (p) => p.bijouId,
  );
  const categories = new Map(bd().select().from(t.categories).all().map((c) => [c.id, c]));
  return bijoux.map((b) => {
    const v = variantes.get(b.id) ?? [];
    return {
      ...b,
      variantes: v,
      photos: photos.get(b.id) ?? [],
      categorie: b.categorieId ? (categories.get(b.categorieId) ?? null) : null,
      stock: v.reduce((s, x) => s + x.stock, 0),
    };
  });
}

export const listerCategories = () => bd().select().from(t.categories).orderBy(asc(t.categories.ordre), asc(t.categories.nom)).all();

/** Bijoux visibles en boutique. Les pièces vendues passent à la fin, elles ne disparaissent pas d'un coup. */
export function bijouxEnLigne({ categorie, vedettes = false, limite }: { categorie?: string; vedettes?: boolean; limite?: number } = {}) {
  const cat = categorie ? bd().select().from(t.categories).where(eq(t.categories.slug, categorie)).get() : undefined;
  if (categorie && !cat) return [];
  const lignes = bd()
    .select()
    .from(t.bijoux)
    .where(
      and(
        eq(t.bijoux.statut, "en_ligne"),
        cat ? eq(t.bijoux.categorieId, cat.id) : undefined,
        vedettes ? eq(t.bijoux.vedette, true) : undefined,
      ),
    )
    .orderBy(desc(t.bijoux.publieLe), desc(t.bijoux.id))
    .all();
  const fiches = completer(lignes).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0));
  return limite ? fiches.slice(0, limite) : fiches;
}

export function bijouParSlug(slug: string) {
  const b = bd().select().from(t.bijoux).where(and(eq(t.bijoux.slug, slug), eq(t.bijoux.statut, "en_ligne"))).get();
  return b ? completer([b])[0] : undefined;
}

export function bijouParId(id: number) {
  const b = bd().select().from(t.bijoux).where(eq(t.bijoux.id, id)).get();
  return b ? completer([b])[0] : undefined;
}

export function bijouxVoisins(fiche: FicheBijou, nombre = 4) {
  const lignes = bd()
    .select()
    .from(t.bijoux)
    .where(and(eq(t.bijoux.statut, "en_ligne"), ne(t.bijoux.id, fiche.id)))
    .orderBy(sql`${t.bijoux.categorieId} is not ${fiche.categorieId}`, desc(t.bijoux.publieLe))
    .limit(nombre * 3)
    .all();
  return completer(lignes).filter((b) => b.stock > 0).slice(0, nombre);
}

/** Pour l'espace de gestion : tout, sauf ce qui est archivé quand on ne le demande pas. */
export function tousLesBijoux({ archives = false } = {}) {
  return completer(
    bd()
      .select()
      .from(t.bijoux)
      .where(archives ? eq(t.bijoux.statut, "archive") : ne(t.bijoux.statut, "archive"))
      .orderBy(desc(t.bijoux.majLe), desc(t.bijoux.id))
      .all(),
  );
}

/** Adresse web unique : « collier-soleil », puis « collier-soleil-2 »… */
export function slugLibre(nom: string, saufId?: number, lien: Lien = bd()) {
  const base = slugifier(nom);
  for (let n = 1; ; n++) {
    const essai = n === 1 ? base : `${base}-${n}`;
    const pris = lien.select({ id: t.bijoux.id }).from(t.bijoux).where(eq(t.bijoux.slug, essai)).get();
    if (!pris || pris.id === saufId) return essai;
  }
}

export type StockBas = { cle: string; nom: string; detail: string; reste: number; lien: string; unite: string };

/** Ce qui manque ou va manquer, bijoux et fournitures. Les pièces uniques vendues ne comptent pas. */
export function stocksBas(): StockBas[] {
  const bijoux = bd()
    .select({
      id: t.bijoux.id,
      nom: t.bijoux.nom,
      variante: t.variantes.nom,
      varianteId: t.variantes.id,
      stock: t.variantes.stock,
    })
    .from(t.variantes)
    .innerJoin(t.bijoux, eq(t.bijoux.id, t.variantes.bijouId))
    .where(and(eq(t.bijoux.statut, "en_ligne"), eq(t.bijoux.pieceUnique, false), sql`${t.variantes.stock} <= ${t.bijoux.seuilAlerte}`))
    .orderBy(asc(t.variantes.stock))
    .all()
    .map((l) => ({ cle: `v${l.varianteId}`, nom: l.nom, detail: l.variante ?? "", reste: l.stock, lien: `/admin/bijoux/${l.id}`, unite: "pièce" }));
  const fournitures = bd()
    .select()
    .from(t.fournitures)
    .where(and(eq(t.fournitures.actif, true), sql`${t.fournitures.stock} <= ${t.fournitures.seuilAlerte}`))
    .orderBy(asc(t.fournitures.stock))
    .all()
    .map((f) => ({
      cle: `f${f.id}`,
      nom: f.nom,
      detail: f.type === "fil" ? "fil" : f.type,
      reste: f.stock,
      lien: `/admin/perles/${f.id}`,
      unite: f.type === "fil" ? "cm" : "pièce",
    }));
  return [...bijoux, ...fournitures];
}
