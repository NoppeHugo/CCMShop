"use client";

import { useState } from "react";
import { cheminPhoto } from "@/outils/photo";
import { annoncer } from "@/ui/Bulle";
import { Icone } from "@/ui/icones";
import { envoyerPhoto } from "./envoiPhoto";
import { FORMATS } from "./Photos";
import p from "./Photos.module.css";

/** Une seule photo dans un formulaire : prise sur le moment ou choisie, envoyée aussitôt. */
export function UnePhoto({ nom, defaut }: { nom: string; defaut: string }) {
  const [fichier, setFichier] = useState(defaut);
  const [enRoute, setEnRoute] = useState(false);
  const envoyer = async (champ: HTMLInputElement) => {
    const source = champ.files?.[0];
    champ.value = "";
    if (!source) return;
    setEnRoute(true);
    const r = await envoyerPhoto(source);
    setEnRoute(false);
    if (r.ok) setFichier(r.photo.fichier);
    else annoncer({ texte: r.erreur, genre: "souci" });
  };
  return (
    <div className={p.photos}>
      <input type="hidden" name={nom} value={fichier} />
      <div className={p.une} aria-busy={enRoute}>
        {fichier && (
          <div className={p.photo} data-envoi={enRoute ? "encours" : undefined}>
            <img src={cheminPhoto(fichier, 400)} alt="" />
          </div>
        )}
        <div className={p.ajouts}>
          <label className={`${p.ajout} ${p.appareil}`}>
            <Icone nom="photo" taille={34} />
            {enRoute ? "Elle part…" : "Prendre une photo"}
            <input type="file" accept={FORMATS} capture="environment" disabled={enRoute} onChange={(e) => void envoyer(e.target)} />
          </label>
          <label className={p.ajout}>
            <Icone nom="plus" taille={34} />
            {fichier ? "En choisir une autre" : "Choisir une photo"}
            <input type="file" accept={FORMATS} disabled={enRoute} onChange={(e) => void envoyer(e.target)} />
          </label>
        </div>
      </div>
      {fichier && (
        <button type="button" className="lien-simple" style={{ justifySelf: "start" }} onClick={() => setFichier("")}>
          Enlever la photo
        </button>
      )}
    </div>
  );
}
