"use client";

import { Icone } from "./icones";
import s from "./Quantite.module.css";

/** Un moins, un chiffre, un plus : de gros boutons, faciles à toucher. */
export function Quantite({ valeur, max, min = 1, changer, libelle }: { valeur: number; max: number; min?: number; changer: (n: number) => void; libelle: string }) {
  return (
    <div className={s.quantite} role="group" aria-label={`Quantité\u00a0: ${libelle}`}>
      <button type="button" onClick={() => changer(valeur - 1)} disabled={valeur <= min} aria-label="Un de moins">
        <Icone nom="moins" taille={22} />
      </button>
      <output aria-live="polite">{valeur}</output>
      <button type="button" onClick={() => changer(valeur + 1)} disabled={valeur >= max} aria-label="Un de plus">
        <Icone nom="plus" taille={22} />
      </button>
    </div>
  );
}
