"use client";

import Link from "next/link";
import { Tete } from "@/ui/gestion/Tete";

export default function Erreur() {
  return (
    <div className="g-page">
      <Tete titre="Cette page a coincé" />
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
