import type { Metadata } from "next";
import { tarifPort } from "@/metier/panier";
import { lireReglages } from "@/metier/reglages";
import { modesPossibles } from "@/services/envois";
import { paiementPossible } from "@/services/paiement";
import { PageCommande, type PaysLivre } from "./PageCommande";

export const metadata: Metadata = { title: "Commander", robots: { index: false } };

export default async function Commander({ searchParams }: PageProps<"/commander">) {
  const { reprise } = await searchParams;
  const r = lireReglages();
  const pays: PaysLivre[] = r.livraison.zones
    .filter((z) => z.actif)
    .map((z) => ({
      code: z.pays,
      modes: modesPossibles(z.pays).map((mode) => ({ mode, cents: tarifPort(mode, z.pays, r)!.cents })),
    }));
  // Aucun pays livré : il reste le retrait à l'atelier.
  if (pays.length === 0) pays.push({ code: "BE", modes: modesPossibles("BE").map((mode) => ({ mode, cents: 0 })) });
  return (
    <div className="contenu page">
      <PageCommande pays={pays} retraitTexte={r.livraison.retraitTexte} vacances={r.boutique.vacances ? r.boutique.vacancesMessage : ""} ouverte={r.boutique.ouverte && paiementPossible()} abandon={Boolean(reprise)} />
    </div>
  );
}
