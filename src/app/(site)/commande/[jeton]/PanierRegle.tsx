"use client";

import { useEffect } from "react";
import { lirePanier, viderPanier } from "@/ui/panier";

/** Vide le panier une fois la commande payée. En rechargeant la page plus tard, un nouveau panier n'est pas touché. */
export function PanierRegle({ jeton }: { jeton: string }) {
  useEffect(() => {
    if (lirePanier().enAttente !== jeton) return;
    viderPanier();
    try {
      sessionStorage.removeItem("commande-v1");
    } catch {
      // Rien à effacer.
    }
  }, [jeton]);
  return null;
}
