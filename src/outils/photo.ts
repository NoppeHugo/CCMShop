/** Adresses des photos : chaque photo existe en trois tailles, préparées à l'envoi. */

export const TAILLES = [400, 800, 1600] as const;
export type Taille = (typeof TAILLES)[number];

export const cheminPhoto = (fichier: string, taille: Taille) => `/media/${fichier}-${taille}.webp`;

/** Image carrée en JPEG, pour les partages et les mails : tous les logiciels la lisent. */
export const cheminPartage = (fichier: string) => `/media/${fichier}-partage.jpg`;

export const jeuPhotos = (fichier: string) => TAILLES.map((t) => `${cheminPhoto(fichier, t)} ${t}w`).join(", ");
