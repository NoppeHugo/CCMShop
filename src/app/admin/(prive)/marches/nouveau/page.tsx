import type { Metadata } from "next";
import { marcheParId } from "@/metier/relations";
import { exigerAdmin } from "@/securite/session";
import { FicheMarche } from "@/ui/gestion/FicheMarche";
import { Tete } from "@/ui/gestion/Tete";

export const metadata: Metadata = { title: "Une nouvelle date" };

export default async function NouveauMarche({ searchParams }: PageProps<"/admin/marches/nouveau">) {
  await exigerAdmin();
  // « Le même que l'an dernier » : tout est repris, sauf la date.
  const ancien = marcheParId(Number((await searchParams).depuis));
  return (
    <div className="g-page">
      <Tete titre="Une nouvelle date" retour={{ href: "/admin/marches", nom: "Dates des marchés" }} />
      <FicheMarche id={null} depart={{ nom: ancien?.nom ?? "", lieu: ancien?.lieu ?? "", debut: "", fin: "", horaires: ancien?.horaires ?? "", visible: true }} />
    </div>
  );
}
