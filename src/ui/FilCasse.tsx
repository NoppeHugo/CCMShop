"use client";

import { pageDepassee } from "./miseAJour";

/** Ce qu'on lit quand une page refuse de s'ouvrir. */
export function FilCasse({ error, retry, children }: { error: Error; retry: () => void; children?: React.ReactNode }) {
  return (
    <div className="contenu etroit page" style={{ display: "grid", justifyItems: "start", gap: "22px" }}>
      {children}
      <h1>Le fil a cassé</h1>
      <p style={{ fontSize: "1.15rem" }}>Quelque chose a coincé de notre côté. Rien n’est perdu, votre panier non plus.</p>
      <button type="button" className="bouton" onClick={() => (pageDepassee(error) ? location.reload() : retry())}>
        Réessayer
      </button>
    </div>
  );
}
