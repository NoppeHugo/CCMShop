import { z } from "@/outils/zod";
import { panierPublic, schemaArticles, schemaPays } from "@/metier/panier";
import { lireCorps, reponseJson, TROP_DE_DEMANDES } from "@/outils/requetes";
import { adresseIp, autoriser, MINUTE } from "@/securite/limites";

const schema = z.object({
  articles: schemaArticles,
  code: z.string().max(40).optional(),
  emballage: z.boolean().optional(),
  mode: z.enum(["domicile", "relais", "retrait"]).optional(),
  pays: schemaPays.optional(),
});

/** Noms, prix et stock du moment pour ce que le navigateur a gardé dans le panier. */
export async function POST(req: Request) {
  if (!autoriser(`panier:${await adresseIp()}`, 300, 10 * MINUTE)) return TROP_DE_DEMANDES();
  const lu = schema.safeParse(await lireCorps(req));
  if (!lu.success) return reponseJson({ erreur: "Votre panier est illisible. Rechargez la page." }, 400);
  const { articles, ...choix } = lu.data;
  return reponseJson(panierPublic(articles, choix));
}
