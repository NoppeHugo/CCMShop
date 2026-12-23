import type { Metadata } from "next";
import { nomDomaine } from "@/outils/site";
import { exigerAdmin } from "@/securite/session";
import { FicheCarte } from "@/ui/gestion/FicheCarte";
import { Tete } from "@/ui/gestion/Tete";
import { departCarte } from "../outils";

export const metadata: Metadata = { title: "Nouvelle carte" };

const TITRES = { marche: "La carte du marché", colis: "La carte dans les colis" };

export default async function NouvelleCarte({ searchParams }: PageProps<"/admin/cartes/nouvelle">) {
  await exigerAdmin();
  const { modele } = await searchParams;
  const choisi = modele === "marche" || modele === "colis" ? modele : null;
  return (
    <div className="g-page large">
      <Tete titre={choisi ? TITRES[choisi] : "Nouvelle carte"} retour={{ href: "/admin/cartes", nom: "Cartes et codes" }} sous={choisi ? "Tout est déjà rempli. Changez ce que vous voulez, ou enregistrez telle quelle." : undefined} />
      <FicheCarte id={null} depart={departCarte(choisi)} domaine={nomDomaine()} />
    </div>
  );
}
