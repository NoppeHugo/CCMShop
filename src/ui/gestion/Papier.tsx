"use client";

import { useState } from "react";
import { annoncer } from "@/ui/Bulle";
import { Icone, type NomIcone } from "@/ui/icones";

/**
 * Sur l'iPhone, un PDF ouvert dans l'application installée n'a pas de bouton retour.
 * On passe alors par la feuille de partage : elle sait imprimer, envoyer et enregistrer.
 */
const iphoneInstalle = () => (/iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) && window.matchMedia("(display-mode: standalone)").matches;

type Proprietes = { href: string; nom: string; icone?: NomIcone; taille?: number; className?: string; children: React.ReactNode };

export function Papier({ href, nom, icone = "imprimante", taille = 22, className = "bouton petit clair", children }: Proprietes) {
  const [pret, setPret] = useState<File | null>(null);
  const [enCours, setEnCours] = useState(false);

  const partager = async (f: File) => {
    try {
      await navigator.share({ files: [f] });
      setPret(null);
    } catch (e) {
      // Trop de temps a passé depuis le geste : l'iPhone veut qu'on touche encore une fois.
      if ((e as Error).name === "NotAllowedError") setPret(f);
    }
  };
  const ouvrir = async (e: React.MouseEvent) => {
    if (!iphoneInstalle() || !navigator.canShare) return;
    e.preventDefault();
    if (pret) return partager(pret);
    setEnCours(true);
    try {
      const r = await fetch(href);
      if (!r.ok) throw new Error(await r.text());
      const contenu = await r.blob();
      await partager(new File([contenu], nom, { type: contenu.type }));
    } catch {
      annoncer({ texte: "Le document n'a pas pu s'ouvrir. Réessayez.", genre: "souci" });
    }
    setEnCours(false);
  };
  return (
    <a href={href} target="_blank" rel="noopener" className={className} aria-busy={enCours} onClick={ouvrir}>
      <Icone nom={icone} taille={taille} />
      {pret ? "Il est prêt\u00a0: ouvrir" : children}
    </a>
  );
}
