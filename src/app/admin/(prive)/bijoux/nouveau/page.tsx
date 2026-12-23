import type { Metadata } from "next";
import { exigerAdmin } from "@/securite/session";
import { FicheBijou } from "@/ui/gestion/FicheBijou";
import { Tete } from "@/ui/gestion/Tete";
import { departFiche } from "../outils";

export const metadata: Metadata = { title: "Nouveau bijou" };

export default async function NouveauBijou() {
  await exigerAdmin();
  return (
    <div className="g-page">
      <Tete titre="Nouveau bijou" retour={{ href: "/admin/bijoux", nom: "Bijoux" }} />
      <FicheBijou id={null} statut="brouillon" version="neuf" {...departFiche(null)} />
    </div>
  );
}
