"use client";

import { useRef, useState } from "react";
import { cheminPhoto, jeuPhotos } from "@/outils/photo";
import s from "./fiche.module.css";

type Photo = { fichier: string; largeur: number; hauteur: number };

/** Les photos défilent au doigt ; les vignettes font la même chose à la souris et au clavier. */
export function Galerie({ nom, photos }: { nom: string; photos: Photo[] }) {
  const bande = useRef<HTMLDivElement>(null);
  const [vue, setVue] = useState(0);
  if (photos.length === 0)
    return (
      <div className={s.galerie}>
        <div className={s.bande}>
          <img src="/marque/pot.svg" alt="" className={s.pot} />
        </div>
      </div>
    );
  const aller = (i: number) => {
    const b = bande.current!;
    b.scrollTo({ left: b.clientWidth * i, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <div className={s.galerie}>
      <div ref={bande} className={s.bande} onScroll={(e) => setVue(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} tabIndex={photos.length > 1 ? 0 : undefined} role="group" aria-label={`Photos de ${nom}`}>
        {photos.map((p, i) => (
          <img key={p.fichier} src={cheminPhoto(p.fichier, 800)} srcSet={jeuPhotos(p.fichier)} sizes="(max-width: 900px) 100vw, 620px" width={p.largeur} height={p.hauteur} alt={photos.length > 1 ? `${nom}, photo ${i + 1} sur ${photos.length}` : nom} loading={i === 0 ? "eager" : "lazy"} />
        ))}
      </div>
      {photos.length > 1 && (
        <div className={s.vignettes}>
          {photos.map((p, i) => (
            <button key={p.fichier} type="button" onClick={() => aller(i)} aria-label={`Voir la photo ${i + 1}`} aria-current={i === vue || undefined}>
              <img src={cheminPhoto(p.fichier, 400)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
