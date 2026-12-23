"use client";

import Link from "next/link";

export default function Erreur() {
  return (
    <div className="g-page">
      <h1 className="g-titre">Cette page a coincé</h1>
      <section className="g-bloc soleil">
        <p>Rien n’est perdu. Rechargez-la&nbsp;; si elle coince encore, prévenez Hugo.</p>
        <div className="g-boutons">
          <button type="button" className="bouton" onClick={() => location.reload()}>
            Recharger la page
          </button>
          <Link href="/admin" className="bouton clair">
            Aujourd’hui
          </Link>
        </div>
      </section>
    </div>
  );
}
