"use client";

import { useEffect, useState } from "react";
import s from "./Bulle.module.css";

export type Annonce = { texte: string; image?: string | null; lien?: { href: string; mot: string }; genre?: "bien" | "souci" };

let afficher: ((a: Annonce) => void) | null = null;

/** Montre un petit mot en bas de l'écran, lu aussi par les lecteurs d'écran. */
export const annoncer = (a: Annonce | string) => afficher?.(typeof a === "string" ? { texte: a } : a);

type Montree = Annonce & { cle: number };

/** Le mot qui était à l'écran quand la page s'est rechargée d'elle-même. */
function reprendre(): Annonce | null {
  try {
    const gardee = JSON.parse(sessionStorage.getItem("bulle") ?? "null") as Montree | null;
    sessionStorage.removeItem("bulle");
    return gardee && Date.now() - gardee.cle < 10_000 ? gardee : null;
  } catch {
    return null;
  }
}

export function Bulle() {
  const [annonce, setAnnonce] = useState<Montree | null>(null);

  useEffect(() => {
    let minuterie = 0;
    let visible: Montree | null = null;
    const montrer = (a: Montree | null) => setAnnonce((visible = a));
    afficher = (a) => {
      window.clearTimeout(minuterie);
      montrer({ ...a, cle: Date.now() });
      // Une longue explication reste le temps de la lire.
      minuterie = window.setTimeout(() => montrer(null), Math.max(a.lien ? 7000 : 4500, a.texte.length * 75));
    };
    // Un lecteur d'écran n'annonce que ce qui change dans une zone déjà là : on laisse la page se poser.
    const reprise = reprendre();
    if (reprise) minuterie = window.setTimeout(() => afficher?.(reprise), 300);

    // On passe à autre chose : la bulle ne doit pas cacher ce qu'on vient d'ouvrir.
    const ecarter = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.("[role=status]")) montrer(null);
    };
    // Quand la boutique vient d'être mise à jour, la page se recharge en pleine réponse : le mot doit lui survivre.
    const garder = () => {
      try {
        if (visible && !visible.lien) sessionStorage.setItem("bulle", JSON.stringify(visible));
      } catch {
        // Ce navigateur ne garde rien : tant pis pour le mot.
      }
    };
    document.addEventListener("pointerdown", ecarter);
    window.addEventListener("pagehide", garder);
    return () => {
      document.removeEventListener("pointerdown", ecarter);
      window.removeEventListener("pagehide", garder);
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
