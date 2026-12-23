import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { and, eq, inArray } from "drizzle-orm";
import { bd, t } from "@/db";
import { slugLibre } from "@/metier/catalogue";
import { enregistrerCreation, lireAtelier } from "@/metier/creations";
import { piecesMontees } from "@/metier/fournitures";
import { dossierRessources } from "@/outils/chemins";
import { slugifier } from "@/outils/format";
import { creerApercu } from "../apercus";
import { enregistrerPhoto, supprimerPhoto } from "../photos";
import { BIJOUX, CATEGORIES, enComposition, FOURNITURES, MODELES, type CleFourniture } from "./donnees";

export const exemplesPresents = () =>
  Boolean(
    bd().select({ id: t.bijoux.id }).from(t.bijoux).where(eq(t.bijoux.exemple, true)).get() ??
      bd().select({ id: t.fournitures.id }).from(t.fournitures).where(eq(t.fournitures.exemple, true)).get(),
  );

function categorie(nom: string, ordre: number) {
  const slug = slugifier(nom);
  return (
    bd().select().from(t.categories).where(eq(t.categories.slug, slug)).get() ??
    bd().insert(t.categories).values({ nom, slug, ordre }).returning().get()
  );
}

/** Remplit la boutique de colliers, de perles et de modèles fictifs, tous marqués « exemple ». */
export async function installerExemples() {
  if (exemplesPresents()) return { bijoux: 0, fournitures: 0, modeles: 0 };

  const cles = Object.keys(FOURNITURES) as CleFourniture[];
  const ids = new Map<CleFourniture, number>();
  bd().transaction((tx) => {
    cles.forEach((cle, ordre) => {
      const f = tx
        .insert(t.fournitures)
        .values({ ...FOURNITURES[cle], ordre, exemple: true, seuilAlerte: FOURNITURES[cle].type === "fil" ? 200 : 5 })
        .returning({ id: t.fournitures.id })
        .get();
      ids.set(cle, f.id);
    });
  });
  const id = (cle: CleFourniture) => ids.get(cle)!;

  const parCategorie = new Map(CATEGORIES.map((nom, i) => [nom, categorie(nom, i).id]));
  // La vitrine montre les plus récents d'abord : on publie dans l'ordre inverse, à une minute d'écart.
  const depart = Date.now() - BIJOUX.length * 60_000;
  for (const [i, b] of [...BIJOUX].reverse().entries()) {
    const photos = await Promise.all(
      b.photos.map(async (_, k) =>
        enregistrerPhoto(await fs.readFile(path.join(dossierRessources(), "exemples", `${b.cle}-${k + 1}.webp`))),
      ),
    );
    bd().transaction((tx) => {
      const bijou = tx
        .insert(t.bijoux)
        .values({
          slug: slugLibre(b.nom, undefined, tx),
          nom: b.nom,
          description: b.description,
          prixCents: b.prixCents,
          categorieId: parCategorie.get(b.categorie) ?? null,
          statut: "en_ligne",
          pieceUnique: b.pieceUnique ?? false,
          vedette: b.vedette ?? false,
          matieres: b.matieres,
          dimensions: `${b.composition.longueurCm}\u00a0cm, fermoir compris`,
          poidsGrammes: b.poidsGrammes,
          composition: enComposition(b.composition, id),
          exemple: true,
          publieLe: new Date(depart + i * 60_000),
        })
        .returning()
        .get();
      tx.insert(t.variantes).values({ bijouId: bijou.id, stock: b.stock }).run();
      tx.insert(t.photos)
        .values(photos.map((p, ordre) => ({ bijouId: bijou.id, ordre, ...p })))
        .run();
    });
  }

  let modeles = 0;
  for (const [ordre, m] of MODELES.entries()) {
    const composition = enComposition(m.composition, id);
    const apercu = await creerApercu(composition, lireAtelier());
    const r = enregistrerCreation(composition, { nom: m.nom, apercu, modele: true });
    if (!r.ok) throw new Error(`Modèle «\u00a0${m.nom}\u00a0»\u00a0: ${r.raison}`);
    bd().update(t.creations).set({ exemple: true, ordre }).where(eq(t.creations.id, r.creation.id)).run();
    modeles++;
  }
  return { bijoux: BIJOUX.length, fournitures: cles.length, modeles };
}

/**
 * Retire les exemples. Ce qui a déjà été commandé pendant un essai garde sa ligne de commande :
 * le nom, le prix et l'image y ont été recopiés. Une perle d'exemple enfilée sur un vrai collier
 * reste aussi, mise de côté : sans elle, ce collier ne tournerait plus en 3D.
 */
export async function effacerExemples() {
  const bijoux = bd().select({ id: t.bijoux.id }).from(t.bijoux).where(eq(t.bijoux.exemple, true)).all().map((b) => b.id);
  const fichiers = bijoux.length
    ? bd().select({ f: t.photos.fichier }).from(t.photos).where(inArray(t.photos.bijouId, bijoux)).all().map((p) => p.f)
    : [];
  const creations = bd().select().from(t.creations).where(eq(t.creations.exemple, true)).all();
  let gardees = 0;
  bd().transaction((tx) => {
    if (bijoux.length) tx.delete(t.bijoux).where(inArray(t.bijoux.id, bijoux)).run();
    tx.delete(t.creations).where(eq(t.creations.exemple, true)).run();
    gardees = tx
      .update(t.fournitures)
      .set({ exemple: false, actif: false })
      .where(and(eq(t.fournitures.exemple, true), inArray(t.fournitures.id, [...piecesMontees({ essais: false })])))
      .run().changes;
    tx.delete(t.fournitures).where(eq(t.fournitures.exemple, true)).run();
  });
  await Promise.all([...fichiers, ...creations.map((c) => c.apercu)].map(supprimerPhoto));
  return { bijoux: bijoux.length, gardees };
}
