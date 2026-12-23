"use client";

import { useState } from "react";
import { Icone } from "@/ui/icones";
import s from "./Compteur.module.css";

type Proprietes = {
  valeur: number;
  /** `pas` quand on a touché + ou −, `saisie` quand on a écrit le nombre après avoir compté. */
  changer: (valeur: number, comment: "pas" | "saisie") => void;
  libelle: string;
  max?: number;
  unite?: string;
  /** Un fil se compte en mètres, avec une décimale. */
  decimales?: boolean;
  /** Il n'en reste plus assez. */
  bas?: boolean;
  erreur?: boolean;
};

const ecrire = (n: number) => n.toLocaleString("fr-BE", { maximumFractionDigits: 1, useGrouping: false });

/** Un moins, un nombre qu'on peut aussi écrire, un plus. Fait pour un pouce, debout, au marché. */
export function Compteur({ valeur, changer, libelle, max = 9999, unite, decimales, bas, erreur }: Proprietes) {
  const [texte, setTexte] = useState<string | null>(null);

  const finir = () => {
    if (texte === null) return;
    const lu = Number(texte.trim().replace(",", "."));
    setTexte(null);
    if (!texte.trim() || !Number.isFinite(lu) || lu < 0) return;
    const propre = Math.min(max, decimales ? Math.round(lu * 10) / 10 : Math.round(lu));
    if (propre !== valeur) changer(propre, "saisie");
  };
  const pas = (sens: 1 | -1) => changer(Math.max(0, Math.min(max, Math.round((valeur + sens) * 10) / 10)), "pas");

  return (
    <div className={s.compteur} role="group" aria-label={libelle} data-bas={bas || undefined}>
      <button type="button" onClick={() => pas(-1)} disabled={valeur <= 0} aria-label={`Un ${unite === "m" ? "mètre" : ""} de moins`.replace("  ", " ")}>
        <Icone nom="moins" taille={26} />
      </button>
      <span className={s.nombre}>
        <input
          type="text"
          inputMode={decimales ? "decimal" : "numeric"}
          autoComplete="off"
          enterKeyHint="done"
          aria-label={`${libelle}\u00a0: nombre${unite === "m" ? " de mètres" : ""}`}
          aria-invalid={erreur || undefined}
          value={texte ?? ecrire(valeur)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setTexte(e.target.value)}
          onBlur={finir}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            e.currentTarget.blur();
          }}
        />
        {unite && <span aria-hidden="true">{unite}</span>}
      </span>
      <button type="button" onClick={() => pas(1)} disabled={valeur >= max} aria-label={`Un ${unite === "m" ? "mètre" : ""} de plus`.replace("  ", " ")}>
        <Icone nom="plus" taille={26} />
      </button>
    </div>
  );
}
