import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { utilisateurConnecte } from "@/securite/session";
import { Connexion } from "@/ui/gestion/Acces";
import { Oubli } from "@/ui/gestion/Veilleur";

export const metadata: Metadata = { title: "Entrer" };

export default async function PageConnexion() {
  if (await utilisateurConnecte()) redirect("/admin");
  return (
    <>
      <h1>L&apos;arrière-boutique</h1>
      <Connexion />
      <Oubli />
    </>
  );
}
