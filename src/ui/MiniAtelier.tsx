"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { dessinerBocal, niveauBocal } from "@/atelier3d/bocal";
import { dessinerPerle } from "@/atelier3d/dessin";
import type { Fourniture } from "@/metier/composition";
import { PARFUMS as P } from "@/outils/couleur";
import { cheminPhoto } from "@/outils/photo";
import { Icone } from "./icones";
import s from "./MiniAtelier.module.css";

const MAXIMUM = 15;
const COUVERCLES = [P.fraise, P.mirabelle, P.framboise, P.reineclaude];
/** Le fil tendu au-dessus de l'étagère : une courbe simple, large de 700. */
const hauteur = (x: number) => 14 + 74 * (1 - ((x - 350) / 350) ** 2);
const photoDe = (f: Fourniture) => (f.photo ? cheminPhoto(f.photo, 400) : null);

/** Un avant-goût de l'atelier : on touche un bocal, la perle saute sur le fil. */
export function MiniAtelier({ perles, depart }: { perles: Fourniture[]; depart: number[] }) {
  const [rang, setRang] = useState(depart);
  const parId = useMemo(() => new Map(perles.map((p) => [p.id, p])), [perles]);
  const definitions = useMemo(
    () => perles.map((p) => `<g id="m${p.id}">${dessinerPerle(p, { cle: `mc${p.id}`, photo: photoDe(p) })}</g>`).join(""),
    [perles],
  );
  const bocaux = useMemo(
    () => perles.map((p, i) => ({ p, svg: dessinerBocal(p, { cle: `b${p.id}`, photo: photoDe(p), niveau: niveauBocal(p.stock), couvercle: COUVERCLES[i % COUVERCLES.length] }) })),
    [perles],
  );

  const enfilees = rang.flatMap((id) => parId.get(id) ?? []);
  const echelle = Math.min(3.5, 560 / Math.max(1, enfilees.reduce((t, p) => t + p.longueurMm, 0)));
  const total = enfilees.reduce((t, p) => t + p.longueurMm * echelle, 0);
  const posees = enfilees.map((p, i) => {
    const avant = enfilees.slice(0, i).reduce((t, q) => t + q.longueurMm * echelle, 0);
    return { p, x: 350 - total / 2 + avant + (p.longueurMm * echelle) / 2 };
  });

  return (
    <div className={s.atelier}>
      <svg viewBox="0 0 700 132" className={s.fil} role="img" aria-label={`Votre fil\u00a0: ${enfilees.map((p) => p.nom).join(", ") || "vide"}`}>
        <defs dangerouslySetInnerHTML={{ __html: definitions }} />
        <path d={`M-40 ${hauteur(-40)}Q350 ${hauteur(350) * 2 - hauteur(-40)} 740 ${hauteur(740)}`} fill="none" stroke={P.mirabelle} strokeWidth="4" />
        {posees.map(({ p, x }, i) => (
          <g key={`${i}-${p.id}`} transform={`translate(${x.toFixed(1)} ${hauteur(x).toFixed(1)}) rotate(${((-Math.atan((2 * 74 * (x - 350)) / 350 ** 2) * 180) / Math.PI).toFixed(1)}) scale(${echelle.toFixed(2)})`}>
            <g className={s.perle}>
              <use href={`#m${p.id}`} />
            </g>
          </g>
        ))}
      </svg>
      <ul className={s.bocaux}>
        {bocaux.map(({ p, svg }) => (
          <li key={p.id}>
            <button type="button" onClick={() => setRang((r) => [...(r.length >= MAXIMUM ? r.slice(1) : r), p.id])} aria-label={`Enfiler ${p.nom}`}>
              <span className={s.bocal} dangerouslySetInnerHTML={{ __html: svg }} />
              <span className={s.nom}>{p.nom}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className={s.actions}>
        <Link href={rang.length > 0 ? `/composer?perles=${rang.join(",")}` : "/composer"} className="bouton soleil">
          Continuer dans l'atelier 3D
          <Icone nom="droite" />
        </Link>
        {rang.length > 0 && (
          <button type="button" className="lien-simple" onClick={() => setRang([])}>
            Vider le fil
          </button>
        )}
      </div>
    </div>
  );
}
