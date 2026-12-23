import { eq } from "drizzle-orm";
import { bd, t } from "@/db";
import { annulerEnAttente, CommandeImpossible, creerCommande, schemaCommande } from "@/metier/commandes";
import { abonner } from "@/metier/relations";
import { erreursParChamp, lireCorps, reponseJson, TROP_DE_DEMANDES } from "@/outils/requetes";
import { adresseIp, autoriser, HEURE } from "@/securite/limites";
import { mailBienvenueAbonne } from "@/services/courriels/messages";
import { modesPossibles } from "@/services/envois";
import { confirmerCommande } from "@/services/evenements";
import { boutiqueEnEssai, modeDemonstration, ouvrirPaiement, paiementPossible } from "@/services/paiement";

/** Stripe refuse un paiement par carte de moins de 50 centimes. */
const MINIMUM_CENTS = 50;

/** Crée la commande, réserve les pièces et renvoie l'adresse de la page de paiement. */
export async function POST(req: Request) {
  if (!autoriser(`commande:${await adresseIp()}`, 20, HEURE)) return TROP_DE_DEMANDES();
  if (!paiementPossible()) return reponseJson({ erreur: "Le paiement en ligne n’est pas encore branché. Écrivez à Sylvie, elle s’en occupe avec vous." }, 503);
  const lu = schemaCommande.safeParse(await lireCorps(req));
  if (!lu.success) return reponseJson({ erreur: "Il manque quelque chose. Regardez les champs en rouge.", champs: erreursParChamp(lu.error) }, 422);
  const d = lu.data;
  if (!modesPossibles(d.adresse?.pays ?? "BE").includes(d.mode))
    return reponseJson({ erreur: "Ce mode de livraison n’est plus proposé. Choisissez-en un autre.", champs: { mode: "Choisissez un autre mode." } }, 422);

  let c;
  try {
    c = creerCommande(d, { paiement: boutiqueEnEssai() ? "demonstration" : "en_ligne" });
  } catch (e) {
    if (e instanceof CommandeImpossible) return reponseJson({ erreur: e.message, champs: e.champs }, 409);
    throw e;
  }

  if (d.nouvelles) {
    const avant = bd().select().from(t.abonnes).where(eq(t.abonnes.email, d.email)).get();
    const a = abonner({ email: d.email, prenom: d.prenom, origine: "commande" });
    if (!avant || avant.desinscritLe) mailBienvenueAbonne(a);
  }

  // Un code peut tout offrir : il n'y a alors rien à payer.
  if (c.totalCents === 0 || modeDemonstration()) {
    confirmerCommande(c.id);
    return reponseJson({ jeton: c.jeton, url: `/commande/${c.jeton}?merci=1` });
  }
  if (c.totalCents < MINIMUM_CENTS) {
    annulerEnAttente(c.id);
    return reponseJson({ erreur: "Le paiement en ligne commence à 0,50\u00a0€. Ajoutez un petit quelque chose à votre panier." }, 422);
  }
  try {
    return reponseJson({ jeton: c.jeton, url: await ouvrirPaiement(c) });
  } catch (e) {
    console.error("Ouverture du paiement\u00a0:", e);
    // Les pièces reviennent tout de suite en vitrine : la personne peut réessayer sans attendre.
    annulerEnAttente(c.id);
    return reponseJson({ erreur: "La page de paiement ne s’ouvre pas. Rien n’a été débité. Réessayez dans un instant." }, 502);
  }
}
