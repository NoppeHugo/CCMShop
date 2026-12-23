import { dateLongue, prix } from "./format";

/** Ce qu'une carte promet, en mots. Sert sur la carte imprimée, sur le site, dans les mails et pendant qu'on la prépare. */

export type Offre = { genre: "pourcentage" | "montant" | "livraison"; valeur: number };

/** « 20 % offerts », « 5 € offerts », « Livraison offerte » */
export function decrireRemise(c: Offre) {
  if (c.genre === "livraison") return "Livraison offerte";
  return c.genre === "pourcentage" ? `${c.valeur}\u00a0% offerts` : `${prix(c.valeur)} offerts`;
}

/** « Une fois par personne, jusqu'au 31 janvier 2027, dès 30 € d'achat. » Vide s'il n'y a pas de condition. */
export function decrireConditions(c: { unParClient: boolean; finLe: Date | string | null; minimumCents: number }) {
  const mots = [
    c.unParClient && "une fois par personne",
    c.finLe && `jusqu’au ${dateLongue(c.finLe)}`,
    c.minimumCents > 0 && `dès ${prix(c.minimumCents)} d’achat`,
  ].filter(Boolean);
  const phrase = mots.join(", ");
  return phrase ? `${phrase[0]!.toUpperCase()}${phrase.slice(1)}.` : "";
}

export const MESSAGE_CARTE = "Scannez, choisissez\u00a0: c’est déjà déduit.";
