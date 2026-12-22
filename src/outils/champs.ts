import { z } from "zod";

/** On nettoie avant de vérifier : le clavier du téléphone ajoute souvent une espace ou une majuscule. */
export const champEmail = z
  .string("Votre adresse mail")
  .trim()
  .toLowerCase()
  .max(160, "Cette adresse est trop longue.")
  .pipe(z.email("Cette adresse mail n'a pas l'air juste."));
