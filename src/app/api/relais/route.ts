import { z } from "@/outils/zod";
import { schemaPays } from "@/metier/panier";
import { reponseJson, TROP_DE_DEMANDES } from "@/outils/requetes";
import { adresseIp, autoriser, MINUTE } from "@/securite/limites";
import { chercherRelais, EnvoiRefuse, modesPossibles } from "@/services/envois";

const schema = z.object({ pays: schemaPays, codePostal: z.string().trim().min(4).max(10), ville: z.string().trim().max(80).default("") });

export async function GET(req: Request) {
  if (!autoriser(`relais:${await adresseIp()}`, 60, 10 * MINUTE)) return TROP_DE_DEMANDES();
  const lu = schema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!lu.success || !modesPossibles(lu.data.pays).includes("relais")) return reponseJson({ erreur: "Indiquez votre code postal." }, 400);
  try {
    return reponseJson({ relais: await chercherRelais(lu.data.pays, lu.data.codePostal, lu.data.ville) });
  } catch (e) {
    if (!(e instanceof EnvoiRefuse)) throw e;
    console.error("Points relais\u00a0:", e.message);
    return reponseJson({ erreur: "La liste des points relais ne répond pas. Réessayez, ou choisissez la livraison à domicile." }, 502);
  }
}
