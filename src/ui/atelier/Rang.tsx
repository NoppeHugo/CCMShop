"use client";

import { useEffect, useMemo, useRef } from "react";
import { repartir } from "@/atelier3d/courbes";
import { dessinerPerle } from "@/atelier3d/dessin";
import { enComposition, type Edition } from "@/atelier3d/edition";
import { longueurDisponible, longueurOccupee, type Fourniture } from "@/metier/composition";
import { cheminPhoto } from "@/outils/photo";
import s from "./atelier.module.css";

/** Pixels par millimètre sur le fil agrandi. */
const ECHELLE = 2.5;

/** Le collier déroulé, agrandi, pour toucher chaque perle. Il défile de gauche à droite. */
export function Fil({ edition, parId, choisie, choisir }: { edition: Edition; parId: Map<number, Fourniture>; choisie: number | null; choisir: (i: number | null) => void }) {
  const { rang, pendentifId, miroir } = edition;
  const defile = useRef<HTMLDivElement>(null);
  const avant = useRef(rang.length);
  const boutons = useRef(new Map<number, HTMLButtonElement>());

  const presentes = [...new Set([...rang.map((p) => p.id), ...(pendentifId ? [pendentifId] : [])])].sort((a, b) => a - b).join(",");
  const definitions = useMemo(
    () =>
      presentes
        .split(",")
        .flatMap((id) => parId.get(Number(id)) ?? [])
        .map((f) => `<g id="r${f.id}">${dessinerPerle(f, { cle: `rd${f.id}`, photo: f.photo ? cheminPhoto(f.photo, 400) : null })}</g>`)
        .join(""),
    [presentes, parId],
  );

  useEffect(() => {
    const boite = defile.current;
    const grandit = rang.length > avant.current;
    avant.current = rang.length;
    if (!boite) return;
    const choisi = choisie === null ? null : boutons.current.get(choisie);
    // On suit la perle choisie ; sinon l'endroit où la nouvelle vient d'arriver.
    if (choisi) boite.scrollTo({ left: choisi.offsetLeft + choisi.offsetWidth / 2 - boite.clientWidth / 2, behavior: "smooth" });
    else if (grandit) boite.scrollTo({ left: miroir ? (boite.scrollWidth - boite.clientWidth) / 2 : boite.scrollWidth, behavior: "smooth" });
  }, [rang, choisie, miroir]);

  const milieu = Math.ceil(rang.length / 2);
  const pendentif = pendentifId ? parId.get(pendentifId) : undefined;
  const auClavier = (e: React.KeyboardEvent, i: number) => {
    const vers = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: rang.length - 1 }[e.key];
    if (vers === undefined || !rang[vers]) return;
    e.preventDefault();
    choisir(vers);
    boutons.current.get(vers)?.focus();
  };

  const accroche = pendentif && (
    <li key="pendentif" className={s.accroche} aria-label={`Pendentif\u00a0: ${pendentif.nom}`}>
      <Dessin f={pendentif} haut={54} />
    </li>
  );

  return (
    <div className={s.fil} ref={defile} style={{ "--couleur-fil": parId.get(edition.filId)?.couleur1 } as React.CSSProperties}>
      <svg width="0" height="0" aria-hidden="true" className={s.definitions}>
        <defs dangerouslySetInnerHTML={{ __html: definitions }} />
      </svg>
      {rang.length === 0 && !pendentif ? (
        <p className={`main ${s.vide}`}>Touchez un bocal&nbsp;!</p>
      ) : (
        <ol aria-label="Votre collier, perle par perle">
          {rang.map((p, i) => {
            const f = parId.get(p.id);
            if (!f) return null;
            return [
              i === milieu && accroche,
              <li key={p.cle}>
                <button
                  type="button"
                  ref={(el) => {
                    if (el) boutons.current.set(i, el);
                    else boutons.current.delete(i);
                  }}
                  tabIndex={i === (choisie ?? 0) ? 0 : -1}
                  aria-pressed={choisie === i}
                  data-reflet={miroir && choisie !== null && choisie !== i && i === rang.length - 1 - choisie}
                  aria-label={`${f.nom}, perle ${i + 1} sur ${rang.length}`}
                  onClick={() => choisir(choisie === i ? null : i)}
                  onKeyDown={(e) => auClavier(e, i)}
                >
                  <Dessin f={f} />
                </button>
              </li>,
            ];
          })}
          {milieu >= rang.length && accroche}
        </ol>
      )}
    </div>
  );
}

function Dessin({ f, haut }: { f: Fourniture; haut?: number }) {
  const [l, h] = [Math.max(f.longueurMm, f.type === "pendentif" ? f.tailleMm : 0) + 1.6, f.tailleMm + 1.6];
  const k = haut ? haut / h : ECHELLE;
  return (
    <svg width={l * k} height={h * k} viewBox={`${-l / 2} ${-h / 2} ${l} ${h}`} aria-hidden="true">
      <use href={`#r${f.id}`} />
    </svg>
  );
}

/** Le mètre ruban : la place prise par les perles, à l'échelle, et ce qu'il reste de fil. */
export function Metre({ edition, parId }: { edition: Edition; parId: Map<number, Fourniture> }) {
  const c = enComposition(edition);
  const longueur = edition.longueurCm * 10;
  const pieces = edition.rang.flatMap((p) => parId.get(p.id) ?? []);
  const pendentif = edition.pendentifId ? parId.get(edition.pendentifId) : undefined;
  if (pendentif) pieces.splice(Math.ceil(pieces.length / 2), 0, pendentif);
  const centres = repartir(
    pieces.map((p) => p.longueurMm),
    longueur,
  );
  const reste = Math.max(0, longueurDisponible(c) - longueurOccupee(c, parId)) / 10;
  const dizaines = Array.from({ length: Math.ceil(edition.longueurCm / 10) - 1 }, (_, i) => (i + 1) * 10);
  return (
    <div className={s.metre}>
      <div className={s.ruban} style={{ "--cm": edition.longueurCm } as React.CSSProperties} aria-hidden="true">
        {pieces.map((p, i) => (
          <i key={i} style={{ left: `${((centres[i]! - p.longueurMm / 2) / longueur) * 100}%`, width: `${(p.longueurMm / longueur) * 100}%`, background: p.couleur1 }} />
        ))}
        {dizaines.map((d) => (
          <b key={d} style={{ left: `${(d / edition.longueurCm) * 100}%` }}>
            {d}
          </b>
        ))}
      </div>
      <p>{reste < 0.35 ? "Le fil est plein" : `Encore ${reste < 10 ? reste.toLocaleString("fr-BE", { maximumFractionDigits: 1 }) : Math.round(reste)}\u00a0cm`}</p>
    </div>
  );
}
