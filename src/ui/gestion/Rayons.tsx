"use client";

import { useRef, useState } from "react";
import { changerNomRayon, changerOrdreRayons, creerRayon, effacerRayon } from "@/actions/gestion/bijoux";
import s from "@/app/admin/(prive)/bijoux/bijoux.module.css";
import { Icone } from "@/ui/icones";
import { Bouton } from "./Bouton";
import { useAction, useEnvoi } from "./useAction";

type Rayon = { id: number; nom: string };

export function Rayons({ rayons }: { rayons: Rayon[] }) {
  const { lancer: ranger, enCours } = useAction(changerOrdreRayons);
  const { lancer: renommer } = useAction(changerNomRayon);
  const formulaire = useRef<HTMLFormElement>(null);
  const { envoyer, enCours: ajoute, champs } = useEnvoi(creerRayon, { suite: () => formulaire.current?.reset() });
  const [aEffacer, setAEffacer] = useState<number | null>(null);

  const deplacer = (i: number, vers: number) => {
    const ids = rayons.map((r) => r.id);
    ids.splice(vers, 0, ids.splice(i, 1)[0]!);
    ranger(ids);
  };

  return (
    <div className="g-pile">
      {rayons.length > 0 && (
        <ul className={`g-liste ${s.rayons}`}>
          {rayons.map((r, i) => (
            <li key={r.id}>
              <input
                className="saisie"
                defaultValue={r.nom}
                aria-label={`Nom du rayon ${r.nom}`}
                maxLength={40}
                onBlur={(e) => e.target.value.trim() !== r.nom && renommer(r.id, e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              />
              <span className={s.gestes}>
                <button type="button" disabled={i === 0 || enCours} onClick={() => deplacer(i, i - 1)} aria-label={`Monter ${r.nom}`}>
                  <Icone nom="haut" />
                </button>
                <button type="button" disabled={i === rayons.length - 1 || enCours} onClick={() => deplacer(i, i + 1)} aria-label={`Descendre ${r.nom}`}>
                  <Icone nom="bas" />
                </button>
                <button type="button" onClick={() => setAEffacer(aEffacer === r.id ? null : r.id)} aria-label={`Enlever ${r.nom}`} aria-expanded={aEffacer === r.id}>
                  <Icone nom="poubelle" taille={22} />
                </button>
              </span>
              {aEffacer === r.id && (
                <Bouton action={() => effacerRayon(r.id)} className="bouton petit">
                  Enlever ce rayon
                </Bouton>
              )}
            </li>
          ))}
        </ul>
      )}
      <form ref={formulaire} onSubmit={envoyer} className="g-bloc pomme" noValidate>
        <div className="champ">
          <label htmlFor="nouveau-rayon">Un nouveau rayon</label>
          <input id="nouveau-rayon" name="nom" placeholder="Bracelets" maxLength={40} autoComplete="off" aria-invalid={Boolean(champs.nom) || undefined} />
          {champs.nom && <p className="erreur">{champs.nom}</p>}
        </div>
        <button className="bouton petit" aria-busy={ajoute} style={{ justifySelf: "start" }}>
          <Icone nom="plus" taille={22} />
          L&apos;ajouter
        </button>
      </form>
    </div>
  );
}
