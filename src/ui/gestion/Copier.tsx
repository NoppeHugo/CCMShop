"use client";

import { annoncer } from "@/ui/Bulle";
import { Icone } from "@/ui/icones";

/** Copie un texte, et le dit. */
export const Copier = ({ texte, children, className = "bouton petit clair" }: { texte: string; children: React.ReactNode; className?: string }) => (
  <button
    type="button"
    className={className}
    onClick={async () => {
      try {
        // Sans HTTPS, le presse-papiers n'existe même pas.
        await navigator.clipboard.writeText(texte);
        annoncer("C’est copié.");
      } catch {
        annoncer({ texte: "Le téléphone n’a pas voulu copier. Gardez le doigt appuyé sur le texte.", genre: "souci" });
      }
    }}
  >
    <Icone nom="copie" taille={22} />
    {children}
  </button>
);
