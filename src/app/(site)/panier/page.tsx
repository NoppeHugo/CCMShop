import type { Metadata } from "next";
import { lireReglages } from "@/metier/reglages";
import { PagePanier } from "./PagePanier";

export const metadata: Metadata = { title: "Panier", robots: { index: false } };

export default function Panier() {
  const { cadeau } = lireReglages();
  return (
    <div className="contenu page">
      <PagePanier cadeau={cadeau.actif ? cadeau.prixCents : null} />
    </div>
  );
}
