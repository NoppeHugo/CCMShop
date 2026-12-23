import type { Metadata } from "next";
import { retractationDe } from "@/actions/retractation";
import { lireReglages } from "@/metier/reglages";
import { Retractation } from "./Retractation";

export const metadata: Metadata = { title: "Me rétracter", description: "Changer d'avis dans les 14 jours\u00a0: le formulaire de rétractation en ligne." };

export default async function PageRetractation({ searchParams }: PageProps<"/retractation">) {
  const { commande } = await searchParams;
  const { entreprise: e } = lireReglages();
  return (
    <div className="contenu etroit page">
      <h1>Vous avez changé d&apos;avis&nbsp;?</h1>
      <div className="prose" style={{ marginBlock: "24px 40px" }}>
        <p>Vous avez 14 jours après la réception pour vous rétracter, sans devoir dire pourquoi. Remplissez ceci, et vous recevez aussitôt un accusé de réception par mail.</p>
      </div>
      <Retractation depart={typeof commande === "string" ? await retractationDe(commande) : null} retour={[e.nom, e.rue, `${e.codePostal} ${e.ville}`].filter(Boolean).join(", ")} />
    </div>
  );
}
