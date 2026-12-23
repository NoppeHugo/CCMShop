import "server-only";
import path from "node:path";

/**
 * Tout ce qui doit être sauvegardé vit dans ce seul dossier : base, photos, étiquettes.
 * Il n'existe qu'au démarrage : la construction ne doit pas essayer de l'embarquer.
 */
export function dossierDonnees() {
  return path.resolve(/* turbopackIgnore: true */ process.env.DONNEES ?? path.join(/* turbopackIgnore: true */ process.cwd(), "donnees"));
}

export const dossierPhotos = () => path.join(dossierDonnees(), "photos");
export const dossierEtiquettes = () => path.join(dossierDonnees(), "etiquettes");
export const dossierSauvegardes = () => path.join(dossierDonnees(), "sauvegardes");
export const dossierRessources = () => path.join(process.cwd(), "ressources");
