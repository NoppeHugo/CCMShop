/**
 * Règles d'un collier composé. Le navigateur s'en sert pour guider, le serveur pour vérifier :
 * les deux lisent exactement les mêmes.
 */
import type { FINITIONS, FORMES, MOTIFS, TYPES_FOURNITURE } from "@/db/schema";
import type { Composition, DetailsCreation } from "@/outils/types";
import { prixCreation } from "./prix";

export type Forme = (typeof FORMES)[number];
export type Finition = (typeof FINITIONS)[number];
export type Motif = (typeof MOTIFS)[number];
export type TypeFourniture = (typeof TYPES_FOURNITURE)[number];

/** Ce que le navigateur connaît d'une perle, d'un fil ou d'un fermoir. */
export type Fourniture = {
  id: number;
  type: TypeFourniture;
  nom: string;
  famille: string;
  forme: Forme;
  finition: Finition;
  motif: Motif;
  couleur1: string;
  couleur2: string;
  couleur3: string;
  tailleMm: number;
  longueurMm: number;
  prixCents: number;
  stock: number;
  photo: string | null;
};

export type Atelier = {
  fournitures: Fourniture[];
  longueurs: number[];
  mainOeuvreCents: number;
};

/** Place gardée libre près du fermoir, pour le montage. */
export const RESERVE_MM = 30;
/** Fil perdu dans les nœuds et les boucles. */
export const CHUTE_CM = 8;

/** Les numéros de toutes les pièces d'un collier, une fois chacun. */
export const piecesUtiles = (c: Composition) => [...new Set([c.filId, c.fermoirId, ...c.perles, ...(c.pendentifId ? [c.pendentifId] : [])])];

/** Il faut au moins une perle, un fil et un fermoir pour monter un collier. */
export const deQuoiMonter = (a: Atelier) => (["perle", "fil", "fermoir"] as const).every((type) => a.fournitures.some((f) => f.type === type && f.stock > 0));

export const COMPOSITION_VIDE: Composition = {
  v: 1,
  longueurCm: 45,
  filId: 0,
  fermoirId: 0,
  perles: [],
  pendentifId: null,
};

export const index = (fournitures: Fourniture[]) => new Map(fournitures.map((f) => [f.id, f]));

/** Longueur occupée par les perles et le pendentif, en millimètres. */
export function longueurOccupee(c: Composition, parId: Map<number, Fourniture>) {
  const perles = c.perles.reduce((s, id) => s + (parId.get(id)?.longueurMm ?? 0), 0);
  return perles + (c.pendentifId ? (parId.get(c.pendentifId)?.longueurMm ?? 0) : 0);
}

export const longueurDisponible = (c: Composition) => c.longueurCm * 10 - RESERVE_MM;

export const compter = (ids: number[]) => {
  const total = new Map<number, number>();
  for (const id of ids) total.set(id, (total.get(id) ?? 0) + 1);
  return total;
};

/** Combien de fois peut-on encore ajouter cette pièce ? */
export function resteAjoutable(c: Composition, f: Fourniture, parId: Map<number, Fourniture>) {
  const place = Math.floor((longueurDisponible(c) - longueurOccupee(c, parId) + 0.001) / Math.max(0.5, f.longueurMm));
  const enStock = f.stock - (compter(c.perles).get(f.id) ?? 0);
  return Math.max(0, Math.min(place, enStock));
}

export function prixComposition(c: Composition, atelier: Atelier, parId = index(atelier.fournitures)) {
  return prixCreation({
    mainOeuvreCents: atelier.mainOeuvreCents,
    filCentsParMetre: parId.get(c.filId)?.prixCents ?? 0,
    longueurCm: c.longueurCm,
    piecesCents: [
      parId.get(c.fermoirId)?.prixCents ?? 0,
      ...c.perles.map((id) => parId.get(id)?.prixCents ?? 0),
      ...(c.pendentifId ? [parId.get(c.pendentifId)?.prixCents ?? 0] : []),
    ],
  });
}

export function besoinsComposition(c: Composition): DetailsCreation["besoins"] {
  return [
    { fournitureId: c.filId, quantite: c.longueurCm + CHUTE_CM },
    { fournitureId: c.fermoirId, quantite: 1 },
    ...[...compter(c.perles)].map(([fournitureId, quantite]) => ({ fournitureId, quantite })),
    ...(c.pendentifId ? [{ fournitureId: c.pendentifId, quantite: 1 }] : []),
  ];
}

/** Renvoie la première raison pour laquelle ce collier ne peut pas être monté, ou null si tout va bien. */
export function problemeComposition(c: Composition, atelier: Atelier, parId = index(atelier.fournitures)): string | null {
  if (!atelier.longueurs.includes(c.longueurCm)) return "Cette longueur n'est plus proposée.";
  const fil = parId.get(c.filId);
  if (!fil || fil.type !== "fil") return "Choisissez un fil.";
  const fermoir = parId.get(c.fermoirId);
  if (!fermoir || fermoir.type !== "fermoir") return "Choisissez un fermoir.";
  if (c.perles.length === 0 && !c.pendentifId) return "Ajoutez au moins une perle.";
  if (c.perles.some((id) => parId.get(id)?.type !== "perle")) return "Une des perles n'est plus disponible.";
  if (c.pendentifId && parId.get(c.pendentifId)?.type !== "pendentif") return "Ce pendentif n'est plus disponible.";
  if (longueurOccupee(c, parId) > longueurDisponible(c) + 0.01) return "Il y a trop de perles pour cette longueur.";
  for (const { fournitureId, quantite } of besoinsComposition(c)) {
    const f = parId.get(fournitureId)!;
    if (f.stock < quantite)
      return f.type === "perle"
        ? `Il ne reste que ${Math.max(0, f.stock)} «\u00a0${f.nom}\u00a0».`
        : `«\u00a0${f.nom}\u00a0» est épuisé.`;
  }
  return null;
}

/** Fige tout ce qu'il faut pour monter le collier, noms compris. */
export function detaillerComposition(c: Composition, parId: Map<number, Fourniture>): DetailsCreation {
  const nom = (id: number) => parId.get(id)?.nom ?? "Pièce retirée";
  const milieu = Math.ceil(c.perles.length / 2);
  const rang = c.pendentifId
    ? [...c.perles.slice(0, milieu), c.pendentifId, ...c.perles.slice(milieu)]
    : c.perles;
  const suite: DetailsCreation["suite"] = [];
  for (const id of rang) {
    const dernier = suite.at(-1);
    if (dernier?.id === id) dernier.nombre++;
    else suite.push({ id, nom: nom(id), nombre: 1 });
  }
  return {
    longueurCm: c.longueurCm,
    fil: nom(c.filId),
    fermoir: nom(c.fermoirId),
    pendentif: c.pendentifId ? nom(c.pendentifId) : null,
    suite,
    aPreparer: [...compter(c.perles)].map(([id, nombre]) => ({ id, nom: nom(id), nombre })).sort((a, b) => b.nombre - a.nombre),
    besoins: besoinsComposition(c),
    composition: c,
  };
}
