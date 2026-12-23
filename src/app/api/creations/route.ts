import { z } from "@/outils/zod";
import { problemeComposition } from "@/metier/composition";
import { atelierOuvert, enregistrerCreation, lireAtelier, schemaComposition } from "@/metier/creations";
import { lireCorps, reponseJson, TROP_DE_DEMANDES } from "@/outils/requetes";
import { adresseIp, autoriser, HEURE } from "@/securite/limites";
import { creerApercu } from "@/services/apercus";

const schema = z.object({ composition: schemaComposition, nom: z.string().trim().max(60).default("") });

/** Garde un collier composé. Le prix et l'image sont refaits ici : le navigateur n'envoie que la recette. */
export async function POST(req: Request) {
  if (!autoriser(`creation:${await adresseIp()}`, 60, HEURE)) return TROP_DE_DEMANDES();
  if (!atelierOuvert()) return reponseJson({ erreur: "L’atelier est fermé pour le moment." }, 409);
  const lu = schema.safeParse(await lireCorps(req));
  if (!lu.success) return reponseJson({ erreur: "Ce collier est illisible. Rechargez la page." }, 400);
  const { composition, nom } = lu.data;
  const atelier = lireAtelier();
  const raison = problemeComposition(composition, atelier);
  if (raison) return reponseJson({ erreur: raison }, 409);
  const essai = enregistrerCreation(composition, { nom, apercu: await creerApercu(composition, atelier) });
  if (!essai.ok) return reponseJson({ erreur: essai.raison }, 409);
  return reponseJson({ jeton: essai.creation.jeton, prixCents: essai.creation.prixCents, apercu: essai.creation.apercu });
}
