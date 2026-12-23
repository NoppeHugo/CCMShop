"use client";

import { useState } from "react";
import { pluriel, prix, prixExact } from "@/outils/format";
import s from "./VentesParMois.module.css";

type Mois = { mois: string; siteCents: number; marcheCents: number; totalCents: number; nombre: number };

const ecrire = (mois: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-BE", { timeZone: "UTC", ...options }).format(new Date(`${mois}-15T12:00:00Z`));

/** Deux ou trois lignes de repère, sur des montants ronds. */
function reperes(maxCents: number) {
  const max = Math.max(maxCents, 2000) / 100;
  const puissance = 10 ** Math.floor(Math.log10(max / 2));
  const pas = [1, 2, 2.5, 5, 10].map((n) => n * puissance).find((p) => max / p <= 3)!;
  const nombre = Math.ceil(max / pas);
  return { haut: nombre * pas * 100, lignes: Array.from({ length: nombre }, (_, i) => (i + 1) * pas * 100) };
}

/** Douze mois sur la planche. On en touche un, il se raconte au-dessus. */
export function VentesParMois({ mois }: { mois: Mois[] }) {
  const [choisi, setChoisi] = useState(mois.length - 1);
  const [vise, setVise] = useState<number | null>(null);
  const m = mois[vise ?? choisi]!;
  const { haut, lignes } = reperes(Math.max(...mois.map((x) => x.totalCents)));
  const hauteur = (cents: number) => `${(Math.max(0, cents) / haut) * 100}%`;

  return (
    <section className={`g-bloc ${s.bloc}`} aria-labelledby="par-mois">
      <h2 id="par-mois" className="lecteur-seul">
        Les ventes, mois par mois
      </h2>
      <div className={s.lecture} aria-live="polite">
        <p className={s.mois}>{ecrire(m.mois, { month: "long", year: "numeric" })}</p>
        <p className={s.total}>{prix(m.totalCents)}</p>
        <ul className={s.legende}>
          <li data-canal="site">
            <strong>{prix(m.siteCents)}</strong> sur le site
          </li>
          <li data-canal="marche">
            <strong>{prix(m.marcheCents)}</strong> au marché
          </li>
          <li>{pluriel(m.nombre, "vente")}</li>
        </ul>
      </div>
      <div className={s.graphique} onPointerLeave={() => setVise(null)}>
        <div className={s.reperes} aria-hidden="true">
          {lignes.map((l) => (
            <span key={l} style={{ bottom: hauteur(l) }}>
              {prix(l)}
            </span>
          ))}
        </div>
        <div className={s.colonnes} role="radiogroup" aria-label="Choisir un mois">
          {mois.map((x, i) => (
            <label key={x.mois} className={s.colonne} onPointerEnter={(e) => e.pointerType === "mouse" && setVise(i)}>
              <input type="radio" name="mois" checked={i === choisi} onChange={() => (setChoisi(i), setVise(null))} />
              <span className="lecteur-seul">{`${ecrire(x.mois, { month: "long", year: "numeric" })}\u00a0: ${prix(x.totalCents)}`}</span>
              <span className={s.pile} aria-hidden="true">
                {x.marcheCents > 0 && <i data-canal="marche" style={{ height: hauteur(x.marcheCents) }} />}
                {x.siteCents > 0 && <i data-canal="site" style={{ height: hauteur(x.siteCents) }} />}
              </span>
              <span className={s.lettre} aria-hidden="true">
                {ecrire(x.mois, { month: "narrow" })}
              </span>
            </label>
          ))}
        </div>
      </div>
      <details className={s.tableau}>
        <summary>Voir en tableau</summary>
        <div>
          <table>
            <thead>
              <tr>
                <th scope="col">Mois</th>
                <th scope="col">Site</th>
                <th scope="col">Marché</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {mois.toReversed().map((x) => (
                <tr key={x.mois}>
                  <th scope="row">{ecrire(x.mois, { month: "short", year: "numeric" })}</th>
                  <td>{prixExact(x.siteCents)}</td>
                  <td>{prixExact(x.marcheCents)}</td>
                  <td>{prixExact(x.totalCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
