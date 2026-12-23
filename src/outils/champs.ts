import { z } from "@/outils/zod";

/** On nettoie avant de vérifier : le clavier du téléphone ajoute souvent une espace ou une majuscule. */
export const champEmail = z
  .string("Votre adresse mail")
  .trim()
  .toLowerCase()
  .max(160, "Cette adresse est trop longue.")
  .pipe(z.email("Cette adresse mail n’a pas l’air juste."));

/** Un numéro d'entreprise belge se vérifie : ses deux derniers chiffres dépendent des huit premiers. */
export const numeroEntreprise = z.string().transform((v, ctx) => {
  const chiffres = v.replace(/\D/g, "").padStart(10, "0");
  if (!v.trim()) return "";
  if (!/^[01]\d{9}$/.test(chiffres) || 97 - (Number(chiffres.slice(0, 8)) % 97) !== Number(chiffres.slice(8))) {
    ctx.addIssue({ code: "custom", message: "Ce numéro n’a pas l’air juste. Il compte dix chiffres, comme 0123.456.749." });
    return z.NEVER;
  }
  return `${chiffres.slice(0, 4)}.${chiffres.slice(4, 7)}.${chiffres.slice(7)}`;
});
