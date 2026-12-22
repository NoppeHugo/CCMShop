"use client";

import { annoncer } from "@/ui/Bulle";
import { Icone } from "@/ui/icones";
import { ajouterAuPanier } from "@/ui/panier";

export function AjouterCreation({ jeton, nom, photo }: { jeton: string; nom: string; photo: string | null }) {
  return (
    <button
      type="button"
      className="bouton"
      onClick={() => {
        ajouterAuPanier({ genre: "creation", jeton, quantite: 1 });
        annoncer({ texte: `${nom} est dans votre panier.`, image: photo, lien: { href: "/panier", mot: "Voir le panier" } });
      }}
    >
      <Icone nom="panier" />
      L&apos;ajouter au panier
    </button>
  );
}
