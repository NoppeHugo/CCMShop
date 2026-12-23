"use client";

import Link from "next/link";
import { pluriel } from "@/outils/format";
import s from "./BoutonPanier.module.css";
import { compterArticles, usePanier } from "./panier";

export function BoutonPanier({ className, icone }: { className?: string; icone: React.ReactNode }) {
  const panier = usePanier();
  const n = compterArticles(panier);
  return (
    <div className={s.zone}>
      {panier.offre && <span className={s.offre}>{panier.offre}</span>}
      <Link href="/panier" className={className} aria-label={n > 0 ? `Panier, ${pluriel(n, "article")}` : "Panier vide"}>
        {icone}
        <span className={s.mot}>Panier</span>
        {n > 0 && (
          // La clé relance l'animation à chaque ajout.
          <span key={n} className={s.nombre} aria-hidden="true">
            {n}
          </span>
        )}
      </Link>
    </div>
  );
}
