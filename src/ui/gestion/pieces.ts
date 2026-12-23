import type { Finition, Forme, Motif, TypeFourniture } from "@/metier/composition";
import { nommerCouleur, type CleCouleur } from "@/outils/couleur";

/** Comment on nomme les perles, les fils et les fermoirs, côté atelier. */

export const TYPES: { cle: TypeFourniture; nom: string; un: string; nouveau: string; aide: string }[] = [
  { cle: "perle", nom: "Perles", un: "une perle", nouveau: "Nouvelle perle", aide: "Aucune perle pour l'instant. Une photo, une taille, et la première est sur l'étagère." },
  { cle: "fil", nom: "Fils et chaînes", un: "un fil", nouveau: "Nouveau fil", aide: "Aucun fil pour l'instant. Il en faut au moins un pour enfiler les perles." },
  { cle: "fermoir", nom: "Fermoirs", un: "un fermoir", nouveau: "Nouveau fermoir", aide: "Aucun fermoir pour l'instant. Il en faut au moins un pour fermer un collier." },
  { cle: "pendentif", nom: "Pendentifs", un: "un pendentif", nouveau: "Nouveau pendentif", aide: "Aucun pendentif. Ce n'est pas obligatoire\u00a0: l'atelier marche très bien sans." },
];

type NomForme = { cle: Forme; nom: string; /** Place prise sur le fil, par rapport à la hauteur. */ long?: number };

export const FORMES_DE: Record<TypeFourniture, NomForme[]> = {
  perle: [
    { cle: "ronde", nom: "Ronde" },
    { cle: "facettes", nom: "À facettes" },
    { cle: "olive", nom: "Olive", long: 1.45 },
    { cle: "tube", nom: "Tube", long: 2.4 },
    { cle: "disque", nom: "Disque", long: 0.4 },
    { cle: "rocaille", nom: "Rocaille", long: 0.75 },
    { cle: "cube", nom: "Cube" },
    { cle: "toupie", nom: "Toupie" },
    { cle: "galet", nom: "Galet", long: 1.25 },
    { cle: "goutte", nom: "Goutte", long: 0.75 },
    { cle: "coeur", nom: "Cœur" },
    { cle: "etoile", nom: "Étoile", long: 0.9 },
    { cle: "fleur", nom: "Fleur" },
    { cle: "lune", nom: "Lune" },
  ],
  fil: [
    { cle: "cordon", nom: "Cordon" },
    { cle: "cable", nom: "Câble" },
    { cle: "chaine", nom: "Chaîne" },
  ],
  fermoir: [
    { cle: "mousqueton", nom: "Mousqueton" },
    { cle: "anneau", nom: "Anneau ressort" },
    { cle: "toggle", nom: "Barre et anneau" },
    { cle: "aimant", nom: "Aimant" },
  ],
  pendentif: [
    { cle: "medaille", nom: "Médaille" },
    { cle: "coeur", nom: "Cœur" },
    { cle: "goutte", nom: "Goutte" },
    { cle: "fleur", nom: "Fleur" },
    { cle: "etoile", nom: "Étoile" },
    { cle: "lune", nom: "Lune" },
  ],
};

export const FINITIONS: { cle: Finition; nom: string }[] = [
  { cle: "brillant", nom: "Brillante" },
  { cle: "satine", nom: "Satinée" },
  { cle: "mat", nom: "Mate" },
  { cle: "verre", nom: "Verre" },
  { cle: "nacre", nom: "Nacrée" },
  { cle: "metal", nom: "Métal" },
  { cle: "bois", nom: "Bois" },
];

export const MOTIFS: { cle: Motif; nom: string; couleurs: 1 | 2 | 3 }[] = [
  { cle: "uni", nom: "Unie", couleurs: 1 },
  { cle: "raye", nom: "Rayée", couleurs: 2 },
  { cle: "pois", nom: "À pois", couleurs: 2 },
  { cle: "mouchete", nom: "Mouchetée", couleurs: 3 },
  { cle: "marbre", nom: "Marbrée", couleurs: 3 },
  { cle: "fleurs", nom: "Fleurie", couleurs: 3 },
];

export const METAUX = [
  { nom: "Doré", elle: "dorée", montre: "#E2B23C" },
  { nom: "Argenté", elle: "argentée", montre: "#D3D6DB" },
  { nom: "Or rose", elle: "or rose", montre: "#D99A82" },
  { nom: "Cuivre", elle: "cuivre", montre: "#B8663C" },
  { nom: "Bronze", elle: "bronze", montre: "#8A6A3E" },
  { nom: "Noir", elle: "noire", montre: "#3B3438" },
];

/** Place d'un pendentif sur le fil : celle de son petit anneau. */
export const PLACE_PENDENTIF = 5;

/** La longueur sur le fil qui va de soi pour cette forme et cette taille. */
export function longueurUsuelle(type: TypeFourniture, forme: Forme, tailleMm: number) {
  if (type === "fil") return 0;
  if (type !== "perle") return PLACE_PENDENTIF;
  return Math.round(tailleMm * (FORMES_DE.perle.find((f) => f.cle === forme)?.long ?? 1) * 10) / 10;
}

const MOTS: Record<CleCouleur, [il: string, elle: string]> = {
  rouge: ["rouge", "rouge"],
  rose: ["rose", "rose"],
  orange: ["orange", "orange"],
  jaune: ["jaune", "jaune"],
  vert: ["vert", "verte"],
  bleu: ["bleu", "bleue"],
  violet: ["violet", "violette"],
  brun: ["brun", "brune"],
  blanc: ["blanc", "blanche"],
  noir: ["noir", "noire"],
};
const AU_FEMININ = new Set<Forme>(["chaine", "medaille", "goutte", "fleur", "etoile", "lune"]);

/** Un nom tout prêt, pour ne pas devoir en inventer cent. */
export function nomPropose({ type, forme, finition, couleur1 }: { type: TypeFourniture; forme: Forme; finition: Finition; couleur1: string }, tailleMm: number) {
  const metal = finition === "metal" || type === "fermoir" ? METAUX.find((m) => m.montre === couleur1.toUpperCase()) : undefined;
  const [il, elle] = metal ? [metal.nom.toLowerCase(), metal.elle] : MOTS[nommerCouleur(couleur1)];
  const taille = `${tailleMm.toLocaleString("fr-BE")}\u00a0mm`;
  if (type === "perle") return `${il[0]!.toUpperCase()}${il.slice(1)} ${taille}`;
  const mot = `${FORMES_DE[type].find((f) => f.cle === forme)?.nom ?? ""} ${AU_FEMININ.has(forme) ? elle : il}`;
  return type === "fil" ? `${mot} ${taille}` : mot;
}
