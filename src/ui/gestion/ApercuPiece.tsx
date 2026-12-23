"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { dessinerPiece, enAdresse, fondPour, type Apparence } from "@/atelier3d/dessin";
import type { Vitrine } from "@/atelier3d/vitrine";
import type { Fourniture } from "@/metier/composition";
import s from "./FichePerle.module.css";

const base = { famille: "", motif: "uni", couleur2: "#FFFFFF", couleur3: "#FFFFFF", prixCents: 0, stock: 99, photo: null } as const;
/** De quoi montrer une pièce seule : un coton et un fermoir tout simples. */
const FIL: Fourniture = { ...base, id: 2, type: "fil", nom: "", forme: "cordon", finition: "mat", couleur1: "#2B0F1E", tailleMm: 1.5, longueurMm: 0 };
const FERMOIR: Fourniture = { ...base, id: 3, type: "fermoir", nom: "", forme: "mousqueton", finition: "metal", couleur1: "#E2B23C", tailleMm: 12, longueurMm: 5 };

/** La pièce en train d'être encodée, en trois dimensions, telle que les clients la verront. */
export function ApercuPiece({ piece, photo }: { piece: Apparence; photo: string | null }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const vitrine = useRef<Vitrine | null>(null);
  const [etat, setEtat] = useState<"charge" | "3d" | "2d">("charge");
  const vue = useDeferredValue(piece);
  const image = useDeferredValue(photo);

  useEffect(() => {
    const canvas = toile.current;
    if (!canvas) return;
    let quitte = false;
    let mesure: ResizeObserver | null = null;
    void import("@/atelier3d/vitrine")
      .then(({ Vitrine }) => {
        if (quitte) return;
        const v = new Vitrine(canvas);
        vitrine.current = v;
        v.dimensionner();
        mesure = new ResizeObserver(() => v.dimensionner());
        mesure.observe(canvas);
        setEtat("3d");
      })
      .catch(() => !quitte && setEtat("2d"));
    return () => {
      quitte = true;
      mesure?.disconnect();
      vitrine.current?.detruire();
      vitrine.current = null;
    };
  }, []);

  useEffect(() => {
    const v = vitrine.current;
    if (etat !== "3d" || !v) return;
    const f: Fourniture = { ...base, ...vue, id: 1, nom: "", photo: vue.motif === "photo" ? image : null };
    const [taille, longueur] = [Math.max(1, f.tailleMm), Math.max(1, f.longueurMm)];
    const perle = f.type === "perle";
    const combien = perle ? Math.min(41, Math.max(5, Math.ceil(70 / longueur) | 1)) : 0;
    const pieces = new Map([
      [1, f],
      [2, FIL],
      [3, FERMOIR],
    ]);
    v.montrer(
      { v: 1, longueurCm: 45, filId: f.type === "fil" ? 1 : 2, fermoirId: f.type === "fermoir" ? 1 : 3, perles: Array<number>(combien).fill(1), pendentifId: f.type === "pendentif" ? 1 : null },
      pieces,
      undefined,
      false,
    );
    const largeur = perle ? Math.max(2.6, longueur * 0.42, taille * 0.34) : f.type === "pendentif" ? Math.max(4, taille * 0.2) : f.type === "fil" ? 6 : 4.4;
    v.detailler({ quoi: f.type === "fermoir" ? "fermoir" : "devant", largeurCm: largeur });
  }, [etat, vue, image]);

  const dessin = useMemo(() => (etat === "3d" ? "" : enAdresse(dessinerPiece(vue, { cle: "ap", photo: image }))), [etat, vue, image]);
  return (
    <div className={s.apercu} style={{ backgroundColor: fondPour([vue.couleur1]) }}>
      <canvas ref={toile} hidden={etat === "2d"} role="img" aria-label="La pièce, comme les clients la verront. Glissez pour la faire tourner." />
      {etat !== "3d" && <img src={dessin} alt="" data-charge={etat === "charge"} />}
    </div>
  );
}
