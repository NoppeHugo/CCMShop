import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { deQuoiMonter } from "@/metier/composition";
import { lireAtelier, modelesDisponibles } from "@/metier/creations";
import { exigerAdmin } from "@/securite/session";
import { AtelierIdee } from "@/ui/gestion/AtelierGestion";
import { Tete } from "@/ui/gestion/Tete";

export const metadata: Metadata = { title: "Une nouvelle idée" };

export default async function NouvelleIdee() {
  await exigerAdmin();
  const reserve = lireAtelier();
  if (!deQuoiMonter(reserve)) redirect("/admin/modeles");
  return (
    <div className="g-page large">
      <Tete titre="Une nouvelle idée" retour={{ href: "/admin/modeles", nom: "Idées de départ" }} />
      <AtelierIdee id={null} reserve={reserve} depart={null} modeles={modelesDisponibles()} />
    </div>
  );
}
