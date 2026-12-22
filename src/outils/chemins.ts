import "server-only";
import path from "node:path";

/** Tout ce qui doit être sauvegardé vit dans ce seul dossier : base, photos, étiquettes. */
export function dossierDonnees() {
  return path.resolve(process.env.DONNEES ?? path.join(process.cwd(), "donnees"));
}

export const dossierPhotos = () => path.join(dossierDonnees(), "photos");
export const dossierEtiquettes = () => path.join(dossierDonnees(), "etiquettes");
export const dossierSauvegardes = () => path.join(dossierDonnees(), "sauvegardes");
export const dossierRessources = () => path.join(process.cwd(), "ressources");
