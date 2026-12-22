import "server-only";
import { listerCategories, tousLesBijoux, type FicheBijou } from "@/metier/catalogue";
import type { Valeurs } from "@/ui/gestion/FicheBijou";

const uniques = (mots: string[]) => [...new Set(mots.map((m) => m.trim()).filter(Boolean))].slice(0, 20);

/** Ce dont la fiche a besoin, qu'elle soit neuve ou déjà en ligne. */
export function departFiche(b: FicheBijou | null) {
  const autres = tousLesBijoux();
  const depart: Valeurs = b
    ? {
        nom: b.nom,
        prix: b.prixCents ? (b.prixCents / 100).toFixed(b.prixCents % 100 ? 2 : 0).replace(".", ",") : "",
        description: b.description,
        matieres: b.matieres,
        dimensions: b.dimensions,
        entretien: b.entretien,
        categorieId: b.categorieId,
        nouveauRayon: "",
        pieceUnique: b.pieceUnique,
        vedette: b.vedette,
        seuilAlerte: b.seuilAlerte,
        poidsGrammes: b.poidsGrammes,
        photos: b.photos.map(({ fichier, largeur, hauteur }) => ({ fichier, largeur, hauteur })),
        variantes: b.variantes.map((v, cle) => ({ cle, id: v.id, nom: v.nom ?? "", stock: v.stock, avant: v.stock })),
      }
    : {
        nom: "",
        prix: "",
        description: "",
        matieres: "",
        dimensions: "",
        // Le soin à prendre d'un collier change peu : on repart du dernier texte écrit.
        entretien: autres.find((x) => x.entretien)?.entretien ?? "",
        categorieId: null,
        nouveauRayon: "",
        pieceUnique: false,
        vedette: false,
        seuilAlerte: 1,
        poidsGrammes: 40,
        photos: [],
        variantes: [{ cle: 0, id: null, nom: "", stock: 1, avant: null }],
      };
  if (depart.variantes.length === 0) depart.variantes = [{ cle: 0, id: null, nom: "", stock: 0, avant: null }];
  return {
    depart,
    rayons: listerCategories().map(({ id, nom }) => ({ id, nom })),
    deja: { matieres: uniques(autres.map((x) => x.matieres)), dimensions: uniques(autres.map((x) => x.dimensions)) },
  };
}
