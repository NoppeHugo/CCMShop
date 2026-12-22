"use client";

import { annoncer } from "./Bulle";
import { Icone } from "./icones";

/** Ouvre le partage du téléphone. Sur ordinateur, copie le lien. */
export function Partager({ titre, texte, chemin, mot = "Envoyer à quelqu'un", className = "lien-simple" }: { titre: string; texte?: string; chemin: string; mot?: string; className?: string }) {
  const partager = async () => {
    const url = new URL(chemin, window.location.origin).href;
    if (navigator.share) {
      try {
        return await navigator.share({ title: titre, text: texte, url });
      } catch (e) {
        // La personne a refermé la fenêtre : il n'y a rien à dire.
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      annoncer("Le lien est copié. Il n'y a plus qu'à le coller dans un message.");
    } catch {
      window.prompt("Copiez ce lien :", url);
    }
  };
  return (
    <button type="button" className={className} onClick={partager} style={{ display: "inline-flex", alignItems: "center", gap: "0.5em" }}>
      <Icone nom="partage" taille={22} />
      {mot}
    </button>
  );
}
