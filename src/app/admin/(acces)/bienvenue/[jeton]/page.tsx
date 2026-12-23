import type { Metadata } from "next";
import Link from "next/link";
import { compteDuLien } from "@/securite/comptes";
import { Bienvenue } from "@/ui/gestion/Acces";

export const metadata: Metadata = { title: "Choisir un mot de passe", referrer: "no-referrer" };

export default async function PageBienvenue({ params }: PageProps<"/admin/bienvenue/[jeton]">) {
  const { jeton } = await params;
  const compte = compteDuLien(jeton);
  if (!compte)
    return (
      <>
        <h1>Ce lien ne marche plus</h1>
        <p>Il a déjà servi, ou il est trop vieux. Rien de grave&nbsp;: demandez-en un nouveau.</p>
        <Link href="/admin/oubli" className="bouton">
          Recevoir un nouveau lien
        </Link>
      </>
    );
  return (
    <>
      <h1>Bonjour {compte.nom}</h1>
      <p>Choisissez le mot de passe de votre arrière-boutique. Vous ne le taperez qu&apos;une fois par appareil.</p>
      <Bienvenue jeton={jeton} email={compte.email} />
    </>
  );
}
