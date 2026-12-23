import { z } from "@/outils/zod";
import { annulerEnAttente, commandeParJeton } from "@/metier/commandes";
import { lireCorps, reponseJson, TROP_DE_DEMANDES } from "@/outils/requetes";
import { adresseIp, autoriser, HEURE } from "@/securite/limites";
import { confirmerCommande } from "@/services/evenements";
import { etatPaiement, fermerPaiement } from "@/services/paiement";

/**
 * La personne revient de la page de paiement sans avoir payé. Sa commande réservait les pièces :
 * sans ce passage, son propre panier lui dirait qu'elles viennent de partir.
 */
export async function POST(req: Request) {
  if (!autoriser(`reprise:${await adresseIp()}`, 60, HEURE)) return TROP_DE_DEMANDES();
  const lu = z.object({ jeton: z.string().min(16).max(64) }).safeParse(await lireCorps(req));
  const c = lu.success ? commandeParJeton(lu.data.jeton) : undefined;
  if (!c || c.statut === "annulee") return reponseJson({ etat: "libre" });
  if (c.statut !== "en_attente") return reponseJson({ etat: "payee", url: `/commande/${c.jeton}?merci=1` });
  try {
    const p = await etatPaiement(c);
    if (p.etat === "paye") {
      confirmerCommande(c.id, { stripePaiement: p.paiement });
      return reponseJson({ etat: "payee", url: `/commande/${c.jeton}?merci=1` });
    }
    if (p.etat === "attente") return reponseJson({ etat: "payee", url: `/commande/${c.jeton}` });
    if (p.etat === "en_cours") await fermerPaiement(c);
  } catch (e) {
    // Stripe ne répond pas : on ne libère rien, un paiement est peut-être en route.
    console.error("Reprise du panier\u00a0:", e);
    return reponseJson({ etat: "en_cours" });
  }
  annulerEnAttente(c.id);
  return reponseJson({ etat: "libre" });
}
