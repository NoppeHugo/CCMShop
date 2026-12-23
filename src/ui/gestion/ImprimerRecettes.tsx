"use client";

import { Icone } from "@/ui/icones";

/** Ouvre toutes les fiches le temps de l'impression : le mode d'emploi peut vivre à côté des perles, en papier. */
export function ImprimerRecettes() {
  const imprimer = () => {
    const fermees = [...document.querySelectorAll<HTMLDetailsElement>("main details:not([open])")];
    fermees.forEach((d) => (d.open = true));
    window.addEventListener("afterprint", () => fermees.forEach((d) => (d.open = false)), { once: true });
    window.print();
  };
  return (
    <button type="button" className="bouton petit clair pas-imprimer" onClick={imprimer}>
      <Icone nom="imprimante" taille={22} />
      L&apos;imprimer
    </button>
  );
}
