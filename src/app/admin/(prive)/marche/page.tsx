import type { Metadata } from "next";
import { campagneAMontrer } from "@/metier/campagnes";
import { tousLesBijoux } from "@/metier/catalogue";
import { marcheDuJour } from "@/metier/relations";
import { ventesDuJour } from "@/metier/statistiques";
import { exigerAdmin } from "@/securite/session";
import { aMontrer } from "@/services/documents/cartes";
import { Caisse, type ArticleCaisse } from "@/ui/gestion/Caisse";

export const metadata: Metadata = { title: "Marché" };

const lireJour = () => {
  const { marcheCents: cents, nombre } = ventesDuJour();
  return { cents, nombre, lu: Date.now() };
};

export default async function PageMarche() {
  await exigerAdmin();
  const articles = tousLesBijoux()
    .filter((b) => b.prixCents > 0)
    .flatMap((b) => b.variantes.map((v): ArticleCaisse => ({ varianteId: v.id, nom: b.nom, couleur: v.nom ?? "", prixCents: b.prixCents, stock: v.stock, photo: b.photos[0]?.fichier ?? null })))
    // Ce qui est sur la table d'abord, puis par ordre alphabétique : on retrouve chaque chose à sa place.
    .toSorted((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || a.nom.localeCompare(b.nom, "fr") || a.couleur.localeCompare(b.couleur, "fr"));
  const campagne = campagneAMontrer();
  return (
    <div className="g-page">
      <Caisse articles={articles} jour={lireJour()} marche={marcheDuJour()?.nom ?? null} carte={campagne ? await aMontrer(campagne) : null} />
    </div>
  );
}
