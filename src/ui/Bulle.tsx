"use client";

import { useEffect, useState } from "react";
import s from "./Bulle.module.css";

export type Annonce = { texte: string; image?: string | null; lien?: { href: string; mot: string }; genre?: "bien" | "souci" };

let afficher: ((a: Annonce) => void) | null = null;

/** Montre un petit mot en bas de l'écran, lu aussi par les lecteurs d'écran. */
export const annoncer = (a: Annonce | string) => afficher?.(typeof a === "string" ? { texte: a } : a);

export function Bulle() {
  const [annonce, setAnnonce] = useState<(Annonce & { cle: number }) | null>(null);

  useEffect(() => {
    let minuterie = 0;
    afficher = (a) => {
      window.clearTimeout(minuterie);
      setAnnonce({ ...a, cle: Date.now() });
      minuterie = window.setTimeout(() => setAnnonce(null), a.lien ? 7000 : 4500);
    };
    // On passe à autre chose : la bulle ne doit pas cacher ce qu'on vient d'ouvrir.
    const ecarter = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.("[role=status]")) setAnnonce(null);
    };
    document.addEventListener("pointerdown", ecarter);
    return () => {
      document.removeEventListener("pointerdown", ecarter);
      window.clearTimeout(minuterie);
      afficher = null;
    };
  }, []);

  return (
    <div className={`${s.zone} pas-imprimer`} role="status" aria-live="polite">
      {annonce && (
        <div key={annonce.cle} className={s.bulle} data-genre={annonce.genre}>
          {annonce.image && <img src={annonce.image} alt="" width={52} height={52} />}
          <p>{annonce.texte}</p>
          {annonce.lien && (
            // Une vraie navigation : la bulle vit en dehors des pages.
            <a href={annonce.lien.href}>{annonce.lien.mot}</a>
          )}
        </div>
      )}
    </div>
  );
}
