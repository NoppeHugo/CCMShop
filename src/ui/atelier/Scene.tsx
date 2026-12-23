"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { dessinerCollier, enAdresse } from "@/atelier3d/dessin";
import type { Regard, Vitrine, Vue } from "@/atelier3d/vitrine";
import type { Fourniture } from "@/metier/composition";
import { cheminPhoto } from "@/outils/photo";
import type { Composition } from "@/outils/types";
import { Icone } from "@/ui/icones";
import s from "./atelier.module.css";

const PEAUX = [
  { nom: "Peau porcelaine", couleur: "#F3D9C6" },
  { nom: "Peau claire", couleur: "#E8BE9B" },
  { nom: "Peau dorée", couleur: "#D29B6C" },
  { nom: "Peau mate", couleur: "#AD7245" },
  { nom: "Peau brune", couleur: "#7E4A2C" },
  { nom: "Peau ébène", couleur: "#4C2C1E" },
];

export type PriseDeVue = (cote: number) => HTMLCanvasElement | null;

type Proprietes = {
  composition: Composition;
  cles: number[];
  parId: Map<number, Fourniture>;
  choisie?: number | null;
  choisir?: (i: number | null) => void;
  vue: Vue;
  changerVue: (v: Vue) => void;
  /** Ce qu'on choisit en ce moment, à regarder de près. */
  regard?: Regard;
  fond: string;
  /** Donne à la page de quoi garder une photo de la scène. */
  photographe?: React.RefObject<PriseDeVue | null>;
  /** Un collier qu'on regarde seulement : son nom, et l'image à montrer pendant que la 3D arrive. */
  nom?: string;
  image?: string | null;
  children?: React.ReactNode;
};

/** Le collier en trois dimensions. Tant que la 3D charge, ou si l'appareil n'en veut pas, un dessin la remplace. */
export function Scene({ composition, cles, parId, choisie = null, choisir, vue, changerVue, regard = "tout", fond, photographe, nom, image, children }: Proprietes) {
  const toile = useRef<HTMLCanvasElement>(null);
  const vitrine = useRef<Vitrine | null>(null);
  const clic = useRef(choisir);
  const [etat, setEtat] = useState<"charge" | "3d" | "2d">("charge");
  const [peau, setPeau] = useState<string | null>(null);

  // La 3D plaque la photo sur la perle : il lui faut l'adresse de l'image, pas son nom.
  const pieces = useMemo(() => new Map([...parId].map(([id, f]) => [id, { ...f, photo: f.photo ? cheminPhoto(f.photo, 400) : null }])), [parId]);

  useEffect(() => {
    clic.current = choisir;
  }, [choisir]);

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
        if (clic.current) v.surClic = (i) => clic.current?.(i);
        v.dimensionner();
        mesure = new ResizeObserver(() => v.dimensionner());
        mesure.observe(canvas);
        if (photographe) photographe.current = (cote) => v.photographier(cote, getComputedStyle(canvas.parentElement!).backgroundColor);
        setEtat("3d");
      })
      .catch(() => !quitte && setEtat("2d"));
    return () => {
      quitte = true;
      mesure?.disconnect();
      if (photographe) photographe.current = null;
      vitrine.current?.detruire();
      vitrine.current = null;
    };
  }, [photographe]);

  const aRegarder = nom !== undefined;
  useEffect(() => {
    if (etat !== "3d") return;
    const anime = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    vitrine.current?.montrer(composition, pieces, cles, anime);
    if (aRegarder && anime) vitrine.current?.presenter();
  }, [etat, composition, pieces, cles, aRegarder]);

  useEffect(() => {
    if (etat === "3d") vitrine.current?.vue(vue);
  }, [etat, vue]);

  useEffect(() => {
    if (etat === "3d") vitrine.current?.regarder(regard);
  }, [etat, regard]);

  useEffect(() => {
    if (etat === "3d") vitrine.current?.surligner(choisie);
  }, [etat, choisie, composition]);

  const dessin = useMemo(() => {
    if (etat === "3d") return "";
    if (image) return image;
    const photos = new Map([...pieces].flatMap(([id, p]) => (p.photo ? [[id, p.photo] as const] : [])));
    return enAdresse(dessinerCollier(composition, pieces, { format: 1.25, photos }));
  }, [etat, composition, pieces, image]);

  const touches = (e: React.KeyboardEvent) => {
    const v = vitrine.current;
    const gestes: Record<string, () => void> = {
      ArrowLeft: () => v?.pivoter(-0.2),
      ArrowRight: () => v?.pivoter(0.2),
      "+": () => v?.approcher(0.85),
      "-": () => v?.approcher(1.18),
      "0": () => v?.recentrer(),
    };
    const geste = gestes[e.key];
    if (!geste) return;
    e.preventDefault();
    geste();
  };

  const prendrePeau = (couleur: string) => {
    setPeau(couleur);
    vitrine.current?.peau(couleur);
  };
  const suivante = PEAUX[(PEAUX.findIndex((p) => p.couleur === peau) + 1) % PEAUX.length]!;

  const nombre = composition.perles.length;
  return (
    <div className={s.scene} style={{ backgroundColor: fond }}>
      <canvas
        ref={toile}
        className={s.toile}
        hidden={etat === "2d"}
        tabIndex={0}
        role="img"
        aria-label={`${nom ? `${nom}, en trois dimensions` : `Votre collier de ${composition.longueurCm} centimètres, ${nombre === 0 ? "encore sans perle" : nombre === 1 ? "avec une perle" : `avec ${nombre} perles`}`}. Les flèches le font tourner, plus et moins l’approchent.`}
        onKeyDown={touches}
      />
      {etat !== "3d" && <img src={dessin} alt="" className={s.dessin} data-charge={etat === "charge"} />}
      {children}
      {etat === "3d" && (
        <>
          <div className={s.vues} role="group" aria-label="Façon de voir le collier">
            <button type="button" aria-pressed={vue === "plat"} onClick={() => changerVue("plat")}>
              Sur la table
            </button>
            <button type="button" aria-pressed={vue === "porte"} onClick={() => changerVue("porte")}>
              Porté
            </button>
          </div>
          <div className={s.reglages}>
            <button type="button" className={s.rond} onClick={() => vitrine.current?.recentrer()} aria-label="Remettre le collier de face">
              <Icone nom="cadre" taille={22} />
            </button>
            <button type="button" className={`${s.rond} ${s.loupe}`} onClick={() => vitrine.current?.approcher(0.8)} aria-label="Voir de plus près">
              <Icone nom="plus" taille={22} />
            </button>
            <button type="button" className={`${s.rond} ${s.loupe}`} onClick={() => vitrine.current?.approcher(1.25)} aria-label="Voir de plus loin">
              <Icone nom="moins" taille={22} />
            </button>
            {vue === "porte" && (
              <button type="button" className={`${s.rond} ${s.peauSuivante}`} onClick={() => prendrePeau(suivante.couleur)} aria-label="Changer la couleur de la peau">
                <span style={{ background: suivante.couleur }} />
              </button>
            )}
          </div>
          {vue === "porte" && (
            <div className={s.peaux} role="group" aria-label="Sur quelle peau">
              {PEAUX.map((p) => (
                <button
                  key={p.couleur}
                  type="button"
                  aria-pressed={peau === p.couleur}
                  aria-label={p.nom}
                  title={p.nom}
                  style={{ background: p.couleur }}
                  onClick={() => prendrePeau(p.couleur)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
