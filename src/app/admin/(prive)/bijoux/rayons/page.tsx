import type { Metadata } from "next";
import { listerCategories } from "@/metier/catalogue";
import { exigerAdmin } from "@/securite/session";
import { Rayons } from "@/ui/gestion/Rayons";
import { Tete } from "@/ui/gestion/Tete";

export const metadata: Metadata = { title: "Rayons" };

export default async function PageRayons() {
  await exigerAdmin();
  return (
    <div className="g-page">
      <Tete titre="Les rayons" retour={{ href: "/admin/bijoux", nom: "Bijoux" }} sous="Ils aident les clients à s'y retrouver dans la boutique. L'ordre d'ici est celui du site." />
      <Rayons rayons={listerCategories().map(({ id, nom }) => ({ id, nom }))} />
    </div>
  );
}
