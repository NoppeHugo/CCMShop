import "server-only";
import { asc, eq } from "drizzle-orm";
import { z } from "@/outils/zod";
import { bd, t, type Lien } from "@/db";
import { pluriel } from "@/outils/format";
import type { DetailsCreation } from "@/outils/types";
import { campagneParCode, decrireRemise, verifierCampagne, type Campagne } from "./campagnes";
import { detaillerComposition, index } from "./composition";
import { creationParJeton, etatCreation, lireAtelier } from "./creations";
import { calculerTotal, sousTotal, type Port, type Total } from "./prix";
import { lireReglages, PAYS, type Reglages } from "./reglages";
import type { Besoin } from "./stock";

export const schemaArticles = z
  .array(
    z.discriminatedUnion("genre", [
      z.object({ genre: z.literal("bijou"), varianteId: z.number().int().positive(), quantite: z.number().int().min(1).max(50) }),
      z.object({ genre: z.literal("creation"), jeton: z.string().min(8).max(64), quantite: z.literal(1) }),
    ]),
  )
  .max(40);
export type Article = z.infer<typeof schemaArticles>[number];

export type ModeLivraison = "domicile" | "relais" | "retrait";
export const schemaPays = z.enum(PAYS);
export type Pays = z.infer<typeof schemaPays>;

export type LignePanier = {
  cle: string;
  genre: "bijou" | "creation";
  varianteId: number | null;
  creationId: number | null;
  nom: string;
  detail: string;
  photo: string | null;
  lien: string;
  prixCents: number;
  quantite: number;
  /** Quantité maximale commandable aujourd'hui. */
  max: number;
  probleme: string | null;
};

type LigneComplete = LignePanier & { besoins: Besoin[]; details: DetailsCreation | null };

/** Effacé de la boutique depuis. Sa ligne reste : sans elle, la personne ne pourrait pas l'enlever de son panier. */
const disparu = (a: Article): LigneComplete => ({
  ...(a.genre === "bijou"
    ? { cle: `v${a.varianteId}`, genre: a.genre, nom: "Un bijou", lien: "/boutique", probleme: "Il n’est plus à vendre." }
    : { cle: `c${a.jeton}`, genre: a.genre, nom: "Un collier composé", lien: "/composer", probleme: "On ne l’a plus en mémoire. Composez-le de nouveau." }),
  varianteId: null,
  creationId: null,
  detail: "",
  photo: null,
  prixCents: 0,
  quantite: 1,
  max: 0,
  besoins: [],
  details: null,
});

/** Relit chaque article en base : nom, prix et stock du moment. Rien de ce que dit le navigateur n'est cru. */
export function relireArticles(articles: Article[], lien: Lien = bd()): LigneComplete[] {
  const lignes: LigneComplete[] = [];
  let atelier: ReturnType<typeof lireAtelier> | null = null;
  for (const a of articles) {
    if (a.genre === "bijou") {
      const v = lien
        .select({ variante: t.variantes, bijou: t.bijoux })
        .from(t.variantes)
        .innerJoin(t.bijoux, eq(t.bijoux.id, t.variantes.bijouId))
        .where(eq(t.variantes.id, a.varianteId))
        .get();
      if (!v) {
        lignes.push(disparu(a));
        continue;
      }
      const photo = lien
        .select({ f: t.photos.fichier })
        .from(t.photos)
        .where(eq(t.photos.bijouId, v.bijou.id))
        .orderBy(asc(t.photos.ordre), asc(t.photos.id))
        .get();
      const enVente = v.bijou.statut === "en_ligne";
      const max = enVente ? v.variante.stock : 0;
      lignes.push({
        cle: `v${v.variante.id}`,
        genre: "bijou",
        varianteId: v.variante.id,
        creationId: null,
        nom: v.bijou.nom,
        detail: v.variante.nom ?? "",
        photo: photo?.f ?? null,
        lien: `/boutique/${v.bijou.slug}`,
        prixCents: v.bijou.prixCents,
        quantite: a.quantite,
        max,
        probleme:
          max === 0
            ? "Ce bijou vient de partir."
            : a.quantite > max
              ? `Il n’en reste que ${max}.`
              : null,
        besoins: [{ varianteId: v.variante.id, quantite: a.quantite }],
        details: null,
      });
    } else {
      const creation = creationParJeton(a.jeton);
      if (!creation) {
        lignes.push(disparu(a));
        continue;
      }
      atelier ??= lireAtelier();
      const etat = etatCreation(creation, atelier);
      const details = detaillerComposition(creation.composition, index(atelier.fournitures));
      lignes.push({
        cle: `c${creation.jeton}`,
        genre: "creation",
        varianteId: null,
        creationId: creation.id,
        nom: creation.nom || "Mon collier composé",
        detail: `${creation.composition.longueurCm}\u00a0cm, ${pluriel(creation.composition.perles.length, "perle")}`,
        photo: creation.apercu,
        lien: `/composer?creation=${creation.jeton}&modifier=1`,
        prixCents: etat.prixCents,
        quantite: 1,
        max: etat.probleme ? 0 : 1,
        probleme: etat.probleme,
        besoins: details.besoins,
        details,
      });
    }
  }
  return lignes;
}

/** Tarif d'un mode de livraison vers un pays, ou null s'il n'est pas proposé. */
export function tarifPort(mode: ModeLivraison, pays: Pays, r: Reglages): Port | null {
  if (mode === "retrait") return r.livraison.retrait ? { cents: 0, offertDesCents: 0 } : null;
  const zone = r.livraison.zones.find((z) => z.pays === pays && z.actif);
  if (!zone) return null;
  return { cents: mode === "domicile" ? zone.domicileCents : zone.relaisCents, offertDesCents: zone.offerteDesCents };
}

export type EtatCode = { ok: true; code: string; libelle: string } | { ok: false; code: string; raison: string } | null;

export type Panier = { lignes: LignePanier[]; total: Total; code: EtatCode; achetable: boolean };

export type Choix = {
  code?: string;
  email?: string;
  mode?: ModeLivraison;
  pays?: Pays;
  emballage?: boolean;
};

/** Le calcul complet, réutilisé par le panier, la commande et l'enregistrement. */
export function calculerPanier(articles: Article[], choix: Choix = {}, lien: Lien = bd()) {
  const r = lireReglages();
  const lignes = relireArticles(articles, lien);
  const bonnes = lignes.filter((l) => !l.probleme);
  const st = sousTotal(bonnes);

  let campagne: Campagne | null = null;
  let remise = null;
  let code: EtatCode = null;
  if (choix.code) {
    const verdict = verifierCampagne(campagneParCode(choix.code), { email: choix.email, sousTotalCents: st, lien });
    if (verdict.ok) {
      campagne = verdict.campagne;
      remise = verdict.remise;
      code = { ok: true, code: campagne.code, libelle: decrireRemise(campagne) };
    } else {
      code = { ok: false, code: choix.code, raison: verdict.raison };
    }
  }

  // Dans le panier, avant l'adresse, on annonce le tarif le plus courant : à domicile, en Belgique.
  const port = tarifPort(choix.mode ?? "domicile", choix.pays ?? "BE", r);
  const total = calculerTotal({
    lignes: bonnes,
    remise,
    port,
    emballageCents: choix.emballage && r.cadeau.actif ? r.cadeau.prixCents : 0,
    tauxTva: r.tva.taux,
  });
  return { lignes, total, code, campagne, port, reglages: r, achetable: lignes.length > 0 && lignes.every((l) => !l.probleme) };
}

/** Version envoyée au navigateur, sans les coulisses. */
export function panierPublic(articles: Article[], choix: Choix = {}): Panier {
  const { lignes, total, code, achetable } = calculerPanier(articles, choix);
  return {
    lignes: lignes.map(({ besoins: _b, details: _d, ...publique }) => publique),
    total,
    code,
    achetable,
  };
}
