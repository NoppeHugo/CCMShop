"use client";

import { useMemo, useState } from "react";
import { dessinerBocal, niveauBocal } from "@/atelier3d/bocal";
import { dessinerPiece } from "@/atelier3d/dessin";
import type { Fourniture } from "@/metier/composition";
import { COULEURS, nommerCouleur, PARFUMS as P, type CleCouleur } from "@/outils/couleur";
import { prix } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import s from "./atelier.module.css";

const COUVERCLES = [P.fraise, P.mirabelle, P.framboise, P.reineclaude, P.myrtille];
/** En dessous, tous les bocaux tiennent sous les yeux : pas besoin de trier. */
const ASSEZ_POUR_TRIER = 16;

const photoDe = (f: Fourniture) => (f.photo ? cheminPhoto(f.photo, 400) : null);

type ProprietesBocaux = {
  perles: Fourniture[];
  /** Nombre de chaque perle déjà sur le fil. */
  prises: Map<number, number>;
  empechement: (id: number) => string | null;
  prendre: (id: number) => void;
};

export function Bocaux({ perles, prises, empechement, prendre }: ProprietesBocaux) {
  const [famille, setFamille] = useState("");
  const [couleur, setCouleur] = useState<CleCouleur | "">("");
  const familles = useMemo(() => [...new Set(perles.map((p) => p.famille).filter(Boolean))], [perles]);
  const parCouleur = useMemo(() => new Map(perles.map((p) => [p.id, nommerCouleur(p.couleur1)])), [perles]);
  const dessins = useMemo(
    () => new Map(perles.map((p, i) => [p.id, dessinerBocal(p, { cle: `b${p.id}`, photo: photoDe(p), niveau: niveauBocal(p.stock), couvercle: COUVERCLES[i % COUVERCLES.length] })])),
    [perles],
  );
  const trier = perles.length > ASSEZ_POUR_TRIER;
  const couleurs = COULEURS.filter((c) => perles.some((p) => parCouleur.get(p.id) === c.cle));
  const montrees = perles.filter((p) => (!famille || p.famille === famille) && (!couleur || parCouleur.get(p.id) === couleur));

  return (
    <>
      {trier && familles.length > 1 && (
        <div className={s.familles} role="group" aria-label="Trier par famille">
          {["", ...familles].map((f) => (
            <button key={f} type="button" className="languette" aria-pressed={famille === f} onClick={() => setFamille(f)}>
              {f || "Tout"}
            </button>
          ))}
        </div>
      )}
      {trier && (
        <div className={s.couleurs} role="group" aria-label="Trier par couleur">
          {couleurs.map((c) => (
            <button key={c.cle} type="button" aria-pressed={couleur === c.cle} aria-label={c.nom} title={c.nom} onClick={() => setCouleur(couleur === c.cle ? "" : c.cle)}>
              <span style={{ "--teinte": c.montre } as React.CSSProperties} />
            </button>
          ))}
        </div>
      )}
      {montrees.length === 0 ? (
        <p className="avis soleil">
          Pas de perle comme ça.{" "}
          <button
            type="button"
            className="lien-simple"
            onClick={() => {
              setFamille("");
              setCouleur("");
            }}
          >
            Tout revoir
          </button>
        </p>
      ) : (
        <ul className={s.bocaux}>
          {montrees.map((p) => {
            const raison = empechement(p.id);
            const nombre = prises.get(p.id) ?? 0;
            return (
              <li key={p.id}>
                <button type="button" onClick={() => prendre(p.id)} data-empeche={raison !== null} title={raison ?? `${p.tailleMm}\u00a0mm`} aria-label={`${p.nom}, ${p.tailleMm} millimètres, ${prix(p.prixCents)}${nombre ? `, ${nombre} sur le fil` : ""}${raison ? `. ${raison}` : ""}`}>
                  <span className={s.bocal} dangerouslySetInnerHTML={{ __html: dessins.get(p.id)! }} />
                  {nombre > 0 && <span className={s.compte}>{nombre}</span>}
                  <span className={s.nom}>
                    <strong>{p.nom}</strong>
                    {p.stock > 0 ? prix(p.prixCents) : "Épuisé"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

type ProprietesPieces = {
  nom: string;
  pieces: Fourniture[];
  choisie: number | null;
  choisir: (id: number) => void;
  /** Le prix affiché : un fil se paie à la longueur du collier. */
  prixDe?: (f: Fourniture) => number;
  /** Quantité nécessaire pour ce collier, pour savoir s'il en reste assez. */
  faut?: number;
  aucun?: { mot: string; choisir: () => void };
};

/** Fils, fermoirs et pendentifs : un seul à la fois. */
export function Pieces({ nom, pieces, choisie, choisir, prixDe = (f) => f.prixCents, faut = 1, aucun }: ProprietesPieces) {
  const dessins = useMemo(() => new Map(pieces.map((p) => [p.id, dessinerPiece(p, { cle: `p${p.id}`, photo: photoDe(p), marge: 0.1 })])), [pieces]);
  return (
    <div className={s.pieces} role="radiogroup" aria-label={nom}>
      {aucun && (
        <label className={s.piece}>
          <input type="radio" name={nom} checked={choisie === null} onChange={aucun.choisir} />
          <span className={s.image}>
            <svg viewBox="-20 -20 40 40" aria-hidden="true">
              <circle r="12" fill="none" stroke={P.mure} strokeWidth="1.6" strokeDasharray="4 3.4" strokeLinecap="round" />
            </svg>
          </span>
          <strong>{aucun.mot}</strong>
        </label>
      )}
      {pieces.map((p) => (
        <label key={p.id} className={s.piece}>
          <input type="radio" name={nom} checked={choisie === p.id} disabled={p.stock < faut} onChange={() => choisir(p.id)} />
          <span className={s.image} dangerouslySetInnerHTML={{ __html: dessins.get(p.id)! }} />
          <strong>{p.nom}</strong>
          <span>{p.stock < faut ? "Épuisé" : prix(prixDe(p))}</span>
        </label>
      ))}
    </div>
  );
}

const REPERES: [number, string][] = [
  [42, "au ras du cou"],
  [47, "à la base du cou"],
  [55, "sous les clavicules"],
  [70, "sur la poitrine"],
  [Infinity, "en sautoir"],
];

/** Les longueurs, dessinées sur un buste : c'est plus parlant que des centimètres. */
export function Longueurs({ longueurs, choisie, choisir }: { longueurs: number[]; choisie: number; choisir: (cm: number) => void }) {
  const bas = (cm: number) => 26 + (cm - 36) * 2.05;
  return (
    <div className={s.longueurs}>
      <svg viewBox="30 -8 140 158" aria-hidden="true">
        <path d="M78 -6C80 22 78 30 62 37C38 46 18 50 8 74C2 92 2 120 2 156H198C198 120 198 92 192 74C182 50 162 46 138 37C122 30 120 22 122 -6Z" fill={P.papier} stroke={P.mure} strokeWidth="3" />
        {[...longueurs]
          .sort((a, b) => Number(a === choisie) - Number(b === choisie))
          .map((cm) => (
            <path key={cm} d={`M75 22C${75 - (cm - 36) * 0.35} ${bas(cm) * 0.72} 86 ${bas(cm)} 100 ${bas(cm)}S${125 + (cm - 36) * 0.35} ${bas(cm) * 0.72} 125 22`} fill="none" stroke={cm === choisie ? P.framboise : P.mure} strokeWidth={cm === choisie ? 5 : 1.6} strokeDasharray={cm === choisie ? undefined : "3 4"} strokeLinecap="round" />
          ))}
      </svg>
      <div role="radiogroup" aria-label="Longueur du collier">
        {longueurs.map((cm) => (
          <label key={cm} className="choix">
            <input type="radio" name="longueur" checked={cm === choisie} onChange={() => choisir(cm)} />
            <span>
              <strong>{cm}&nbsp;cm</strong>
              <br />
              <span className="discret">{REPERES.find(([max]) => cm <= max)![1]}</span>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
