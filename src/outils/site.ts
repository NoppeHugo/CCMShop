import "server-only";

/** Adresse publique de la boutique, sans barre finale. Sert aux mails, aux QR codes et à Stripe. */
export function adresseSite() {
  return (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** « collierscolliersmaison.be » : ce qu'on imprime sur une carte. */
export const nomDomaine = () => new URL(adresseSite()).host.replace(/^www\./, "");

export const lienAbsolu = (chemin: string) => `${adresseSite()}${chemin.startsWith("/") ? chemin : `/${chemin}`}`;

/** Chemin d'une photo préparée par src/services/photos.ts. */
export { cheminPhoto, type Taille } from "./photo";
