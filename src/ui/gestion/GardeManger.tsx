"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { dessinerBocal, niveauBocal } from "@/atelier3d/bocal";
import type { Fourniture } from "@/metier/composition";
import { PARFUMS as P } from "@/outils/couleur";
import { pluriel, prix, slugifier } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import { Icone } from "@/ui/icones";
import { DessinPerle } from "./DessinPerle";
import s from "./GardeManger.module.css";

export type PieceRangee = Fourniture & { actif: boolean; exemple: boolean; bas: boolean };

const COUVERCLES = [P.fraise, P.mirabelle, P.framboise, P.reineclaude, P.myrtille];
/** Au-delà, on cherche plus vite qu'on ne regarde. */
const ASSEZ_POUR_CHERCHER = 12;

const reste = (p: PieceRangee) => (p.stock <= 0 ? "Épuisé" : p.type === "fil" ? `${(p.stock / 100).toLocaleString("fr-BE", { maximumFractionDigits: 1 })} m` : `${p.stock} en stock`);

/** Les étagères : chaque perle dans son bocal, qui se vide à mesure que le stock baisse. */
export function GardeManger({ pieces }: { pieces: PieceRangee[] }) {
  const [cherche, setCherche] = useState("");
  const montrees = useMemo(() => {
    if (!cherche.trim()) return pieces;
    const mots = slugifier(cherche).split("-");
    return pieces.filter((p) => mots.every((m) => slugifier(`${p.nom} ${p.famille}`).includes(m)));
  }, [pieces, cherche]);
  const bocaux = pieces[0]?.type === "perle";
  const etageres = useMemo(() => {
    const noms = [...new Set(montrees.map((p) => p.famille))].toSorted((a, b) => Number(!a) - Number(!b));
    return noms.map((nom) => ({ nom, pieces: montrees.filter((p) => p.famille === nom) }));
  }, [montrees]);

  return (
    <>
      {pieces.length > ASSEZ_POUR_CHERCHER && (
        <div className="g-recherche" style={{ marginBottom: 20 }}>
          <Icone nom="loupe" />
          <input className="saisie" type="search" value={cherche} onChange={(e) => setCherche(e.target.value)} placeholder="Chercher un nom" aria-label="Chercher dans les étagères" autoComplete="off" />
        </div>
      )}
      {montrees.length === 0 && <p className="avis">Rien à ce nom.</p>}
      {bocaux ? (
        <div className={s.etageres}>
          {etageres.map((e) => (
            <section key={e.nom} className={s.etagere} style={{ "--n": e.pieces.length } as React.CSSProperties} aria-label={e.nom || "Sans étagère"}>
              {(etageres.length > 1 || e.nom) && (
                <h2>
                  {e.nom || "Ailleurs"} <small className="discret">{pluriel(e.pieces.length, "perle", "perles")}</small>
                </h2>
              )}
              <ul>
                {e.pieces.map((p) => (
                  <li key={p.id}>
                    <Link href={`/admin/perles/${p.id}`} data-cote={!p.actif || undefined}>
                      <span
                        className={s.bocal}
                        dangerouslySetInnerHTML={{ __html: dessinerBocal(p, { cle: `gm${p.id}`, photo: p.photo ? cheminPhoto(p.photo, 400) : null, niveau: niveauBocal(p.stock), couvercle: COUVERCLES[p.id % COUVERCLES.length] }) }}
                      />
                      <span className={s.nom}>
                        <strong>{p.nom}</strong>
                        <span data-bas={p.bas || undefined}>{p.actif ? reste(p) : "De côté"}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <ul className="g-liste">
          {montrees.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/perles/${p.id}`} className="g-rang">
                <span className="g-vignette" style={{ background: "var(--papier)" }}>
                  <DessinPerle f={p} cle={`gm${p.id}`} />
                </span>
                <span>
                  <strong>{p.nom}</strong>
                  <span className="discret">{p.type === "fil" ? `${prix(p.prixCents)} le mètre` : prix(p.prixCents)}</span>
                </span>
                <span className="g-fin">
                  <span className={`pastille ${p.actif ? (p.bas ? "rouge" : "verte") : "blanche"}`}>{p.actif ? reste(p) : "De côté"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
