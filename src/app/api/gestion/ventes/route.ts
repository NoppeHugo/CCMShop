import { CommandeImpossible, schemaVente, vendreAuMarche } from "@/metier/commandes";
import { lireCorps, reponseJson } from "@/outils/requetes";
import { reserve } from "@/securite/porte";

/** Une vente faite au marché, envoyée par le téléphone dès qu'il a du réseau. */
export const POST = reserve(async (req) => {
  const lu = schemaVente.safeParse(await lireCorps(req));
  if (!lu.success) return reponseJson({ erreur: "Cette vente est illisible." }, 400);
  try {
    const c = vendreAuMarche(lu.data);
    return reponseJson({ id: c.id, numero: c.numero });
  } catch (e) {
    if (e instanceof CommandeImpossible) return reponseJson({ erreur: e.message }, 422);
    throw e;
  }
});
