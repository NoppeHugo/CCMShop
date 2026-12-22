"use client";

import { useEffect, useRef, useState } from "react";
import { cheminPhoto } from "@/outils/photo";
import { annoncer } from "@/ui/Bulle";
import { Icone } from "@/ui/icones";
import { envoyerPhoto, type PhotoPrete } from "./envoiPhoto";
import s from "./Photos.module.css";

/** Ce que le téléphone sait donner. Demander ces trois formats fait convertir les photos HEIC par l'iPhone. */
export const FORMATS = "image/jpeg,image/png,image/webp";

type Envoi = { cle: number; url: string; source: File; erreur?: string };

/** Les photos d'un bijou : prises sur le moment ou choisies, envoyées aussitôt, rangées du bout du doigt. */
export function Photos({ photos, changer, maximum = 12, occupe }: { photos: PhotoPrete[]; changer: (f: (avant: PhotoPrete[]) => PhotoPrete[]) => void; maximum?: number; occupe?: (n: number) => void }) {
  const [envois, setEnvois] = useState<Envoi[]>([]);
  const [choisie, setChoisie] = useState<string | null>(null);
  const suivant = useRef(0);
  const enRoute = envois.filter((e) => !e.erreur).length;

  useEffect(() => occupe?.(enRoute), [enRoute, occupe]);

  const partir = async (e: Envoi) => {
    const r = await envoyerPhoto(e.source);
    if (r.ok) {
      changer((avant) => [...avant, r.photo]);
      setEnvois((liste) => liste.filter((x) => x.cle !== e.cle));
      URL.revokeObjectURL(e.url);
    } else setEnvois((liste) => liste.map((x) => (x.cle === e.cle ? { ...x, erreur: r.erreur } : x)));
  };
  const ajouter = async (fichiers: FileList | null) => {
    const place = maximum - photos.length - envois.length;
    const liste = [...(fichiers ?? [])];
    if (liste.length > place) annoncer({ texte: `${maximum} photos au maximum.`, genre: "souci" });
    const nouveaux = liste.slice(0, Math.max(0, place)).map((source): Envoi => ({ cle: suivant.current++, url: URL.createObjectURL(source), source }));
    setEnvois((avant) => [...avant, ...nouveaux]);
    // Une à la fois : un réseau de marché ne porte pas six photos de front.
    for (const e of nouveaux) await partir(e);
  };
  const reessayer = (e: Envoi) => {
    const neuf = { ...e, erreur: undefined };
    setEnvois((liste) => liste.map((x) => (x.cle === e.cle ? neuf : x)));
    void partir(neuf);
  };
  const deplacer = (vers: number) =>
    changer((avant) => {
      const p = avant.find((x) => x.fichier === choisie);
      if (!p) return avant;
      const reste = avant.filter((x) => x !== p);
      reste.splice(Math.max(0, Math.min(reste.length, vers)), 0, p);
      return reste;
    });
  const rang = photos.findIndex((p) => p.fichier === choisie);
  const plein = photos.length + envois.length >= maximum;

  return (
    <div className={s.photos}>
      <ul className={s.grille}>
        {photos.map((p, i) => (
          <li key={p.fichier}>
            <button type="button" className={s.photo} aria-pressed={choisie === p.fichier} aria-label={`Photo ${i + 1} sur ${photos.length}`} onClick={() => setChoisie(choisie === p.fichier ? null : p.fichier)}>
              <img src={cheminPhoto(p.fichier, 400)} alt="" />
              {i === 0 && <span className="pastille">En vitrine</span>}
            </button>
          </li>
        ))}
        {envois.map((e) => (
          <li key={`e${e.cle}`}>
            <div className={s.photo} data-envoi={e.erreur ? "rate" : "encours"}>
              <img src={e.url} alt="" />
              {e.erreur ? (
                <button type="button" className="bouton petit soleil" onClick={() => reessayer(e)}>
                  Réessayer
                </button>
              ) : (
                <span className="lecteur-seul" role="status">
                  La photo part
                </span>
              )}
            </div>
            {e.erreur && <p className="erreur">{e.erreur}</p>}
          </li>
        ))}
        {!plein && (
          <li className={s.ajouts}>
            <label className={`${s.ajout} ${s.appareil}`}>
              <Icone nom="photo" taille={34} />
              Prendre une photo
              <input type="file" accept={FORMATS} capture="environment" onChange={(e) => void ajouter(e.target.files).then(() => (e.target.value = ""))} />
            </label>
            <label className={s.ajout}>
              <Icone nom="plus" taille={34} />
              Choisir des photos
              <input type="file" accept={FORMATS} multiple onChange={(e) => void ajouter(e.target.files).then(() => (e.target.value = ""))} />
            </label>
          </li>
        )}
      </ul>
      {rang >= 0 ? (
        <div className={s.outils} role="toolbar" aria-label="Ranger la photo choisie">
          <button type="button" className="bouton petit clair" disabled={rang === 0} onClick={() => deplacer(0)}>
            En vitrine
          </button>
          <button type="button" className="bouton petit clair" disabled={rang === 0} onClick={() => deplacer(rang - 1)} aria-label="Avancer d'une place">
            <Icone nom="gauche" taille={22} />
          </button>
          <button type="button" className="bouton petit clair" disabled={rang === photos.length - 1} onClick={() => deplacer(rang + 1)} aria-label="Reculer d'une place">
            <Icone nom="droite" taille={22} />
          </button>
          <button
            type="button"
            className="bouton petit clair"
            onClick={() => {
              changer((avant) => avant.filter((p) => p.fichier !== choisie));
              setChoisie(null);
            }}
          >
            <Icone nom="poubelle" taille={22} />
            Enlever
          </button>
        </div>
      ) : (
        <p className="discret">{photos.length > 1 ? "Touchez une photo pour la déplacer ou l'enlever." : "Un fond uni, la lumière d'une fenêtre, et le collier bien en face. Une deuxième photo portée aide beaucoup."}</p>
      )}
    </div>
  );
}
