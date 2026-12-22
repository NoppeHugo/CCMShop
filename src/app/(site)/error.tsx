"use client";

export default function Erreur({ retry }: { error: Error; retry: () => void }) {
  return (
    <div className="contenu etroit page" style={{ display: "grid", justifyItems: "start", gap: "22px" }}>
      <h1>Le fil a cassé</h1>
      <p style={{ fontSize: "1.15rem" }}>Quelque chose a coincé de notre côté. Rien n&apos;est perdu, votre panier non plus.</p>
      <button type="button" className="bouton" onClick={retry}>
        Réessayer
      </button>
    </div>
  );
}
