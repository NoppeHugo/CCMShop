"use client";

import { useState } from "react";
import { decrireConditions, decrireRemise, MESSAGE_CARTE, type Offre } from "@/outils/offre";
import { Icone } from "@/ui/icones";
import s from "./CarteVisite.module.css";

export type Carte = Offre & { code: string; titre: string; message: string; unParClient: boolean; finLe: string | null; minimumCents: number };

/**
 * La carte telle qu'elle sortira de l'imprimante, à retourner d'un doigt.
 * Mêmes cotes que le PDF (85 × 55 mm) : un millimètre y vaut `--mm`.
 */
export function CarteVisite({ carte, domaine, qr }: { carte: Carte; domaine: string; qr?: string }) {
  const [recto, setRecto] = useState(false);
  const message = carte.message || MESSAGE_CARTE;
  const conditions = decrireConditions(carte);
  const serre = message.length > 62 || (carte.titre !== "" && carte.genre === "livraison");
  return (
    <div className={s.table}>
      <div className={s.carte} data-recto={recto || undefined}>
        <div className={s.verso} aria-hidden={recto || undefined}>
          <div className={s.mots} data-serre={serre || undefined}>
            {carte.titre && <p className={`main ${s.titre}`}>{carte.titre}</p>}
            <p className={s.remise}>{decrireRemise(carte)}</p>
            <p className={s.message}>{message}</p>
          </div>
          <p className={s.code}>Code {carte.code || "…"}</p>
          {conditions && <p className={s.conditions}>{conditions}</p>}
          <div className={s.qr}>
            {qr ? (
              <span dangerouslySetInnerHTML={{ __html: qr }} />
            ) : (
              <span className={s.attente}>
                <Icone nom="qr" taille={40} />
                Son QR code viendra ici
              </span>
            )}
            <strong>{domaine}</strong>
          </div>
        </div>
        <div className={s.recto} aria-hidden={!recto || undefined}>
          <p>
            Colliers
            <br />
            faits maison,
            <br />
            comme la
            <br />
            confiture.
          </p>
        </div>
      </div>
      <button type="button" className="lien-simple" onClick={() => setRecto(!recto)}>
        <Icone nom="repeter" taille={20} />
        La retourner
      </button>
    </div>
  );
}

/** Le même verso, en tout petit, pour s'y retrouver dans une liste. */
export const MiniCarte = ({ offre, eteinte }: { offre: Offre; eteinte?: boolean }) => (
  <span className={s.mini} data-eteinte={eteinte || undefined} aria-hidden="true">
    <span>{offre.genre === "livraison" ? "Port" : decrireRemise(offre).replace(/\soffert.*/, "")}</span>
  </span>
);
