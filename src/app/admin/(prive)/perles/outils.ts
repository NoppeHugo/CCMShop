import "server-only";
import type { TypeFourniture } from "@/metier/composition";
import { toutesLesFournitures, type LigneFourniture } from "@/metier/fournitures";
import type { ValeursPiece } from "@/ui/gestion/FichePerle";
import { FORMES_DE, longueurUsuelle, TYPES } from "@/ui/gestion/pieces";

export const lireType = (v: unknown): TypeFourniture => TYPES.find((t) => t.cle === v)?.cle ?? "perle";

const ecrire = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");
const enEuros = (cents: number) => (cents ? (cents / 100).toFixed(cents % 100 ? 2 : 0).replace(".", ",") : "");

const DEPARTS: Record<TypeFourniture, Pick<ValeursPiece, "finition" | "couleur1" | "taille" | "stock" | "seuilAlerte">> = {
  perle: { finition: "brillant", couleur1: "#C8175A", taille: "10", stock: 20, seuilAlerte: 10 },
  fil: { finition: "mat", couleur1: "#2B0F1E", taille: "1,5", stock: 1000, seuilAlerte: 300 },
  fermoir: { finition: "metal", couleur1: "#E2B23C", taille: "12", stock: 10, seuilAlerte: 3 },
  pendentif: { finition: "metal", couleur1: "#E2B23C", taille: "26", stock: 5, seuilAlerte: 2 },
};

/** Ce que la fiche montre à l'ouverture : la pièce telle qu'elle est, une autre dont on part, ou du neuf. */
export function departPiece(type: TypeFourniture, f: LigneFourniture | null, copie = false) {
  const familles = [...new Set(toutesLesFournitures().map((x) => x.famille).filter(Boolean))];
  const depart: ValeursPiece = f
    ? {
        nom: copie ? "" : f.nom,
        famille: f.famille,
        forme: f.forme,
        finition: f.finition,
        motif: copie && f.motif === "photo" ? "uni" : f.motif,
        couleur1: f.couleur1.toUpperCase(),
        couleur2: f.couleur2.toUpperCase(),
        couleur3: f.couleur3.toUpperCase(),
        taille: ecrire(f.tailleMm),
        longueur: f.longueurMm === longueurUsuelle(type, f.forme, f.tailleMm) ? "" : ecrire(f.longueurMm),
        prix: enEuros(f.prixCents),
        stock: copie ? DEPARTS[type].stock : f.stock,
        avant: copie ? null : f.stock,
        seuilAlerte: f.seuilAlerte,
        photo: copie ? null : f.photo,
        actif: true,
        ...(copie ? {} : { actif: f.actif }),
      }
    : { nom: "", famille: "", forme: FORMES_DE[type][0]!.cle, motif: "uni", couleur2: "#FFFFFF", couleur3: "#FFC21A", longueur: "", prix: "", avant: null, photo: null, actif: true, ...DEPARTS[type] };
  return { type, depart, familles };
}
