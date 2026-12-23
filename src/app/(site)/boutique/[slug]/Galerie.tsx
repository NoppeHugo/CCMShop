"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { cheminPhoto, jeuPhotos } from "@/outils/photo";
import { Icone } from "@/ui/icones";
import type { Collier3D } from "@/ui/Vue3D";
import s from "./fiche.module.css";

// La 3D ne se télécharge que si on la demande.
const Vue3D = dynamic(() => import("@/ui/Vue3D").then((m) => m.Vue3D), { ssr: false });

type Photo = { fichier: string; largeur: number; hauteur: number };

/** Les photos défilent au doigt ; les vignettes font la même chose à la souris et au clavier. */
export function Galerie({ nom, photos, collier }: { nom: string; photos: Photo[]; collier: Collier3D | null }) {
  const bande = useRef<HTMLDivElement>(null);
  const [vue, setVue] = useState(0);
  const [tourne, setTourne] = useState(false);
  const aller = (i: number) => {
    const b = bande.current!;
    b.scrollTo({ left: b.clientWidth * i, behavior: tourne || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setTourne(false);
  };
  return (
    <div className={s.galerie}>
      <div className={s.cadre}>
        <div
          ref={bande}
          className={s.bande}
          onScroll={(e) => setVue(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          tabIndex={photos.length > 1 ? 0 : undefined}
          role="group"
          aria-label={`Photos de ${nom}`}
          inert={tourne}
        >
          {photos.length === 0 && <img src="/marque/pot.svg" alt="" className={s.pot} />}
          {photos.map((p, i) => (
            <img key={p.fichier} src={cheminPhoto(p.fichier, 800)} srcSet={jeuPhotos(p.fichier)} sizes="(max-width: 900px) 100vw, 620px" width={p.largeur} height={p.hauteur} alt={photos.length > 1 ? `${nom}, photo ${i + 1} sur ${photos.length}` : nom} loading={i === 0 ? "eager" : "lazy"} />
          ))}
        </div>
        {collier && tourne && (
          <div className={s.tourne}>
            <Vue3D nom={nom} collier={collier} />
          </div>
        )}
        {collier && !tourne && (
          <button type="button" className={`bouton petit soleil ${s.prendre}`} onClick={() => setTourne(true)}>
            <Icone nom="tourner" taille={22} />
            Le faire tourner
          </button>
        )}
      </div>
      {(photos.length > 1 || (collier && photos.length > 0)) && (
        <div className={s.vignettes}>
          {photos.map((p, i) => (
            <button key={p.fichier} type="button" onClick={() => aller(i)} aria-label={`Voir la photo ${i + 1}`} aria-current={(!tourne && i === vue) || undefined}>
              <img src={cheminPhoto(p.fichier, 400)} alt="" loading="lazy" />
            </button>
          ))}
          {collier && (
            <button type="button" className={s.trois} onClick={() => setTourne(true)} aria-label="Le voir en trois dimensions" aria-current={tourne || undefined}>
              3D
            </button>
          )}
        </div>
      )}
    </div>
  );
}
