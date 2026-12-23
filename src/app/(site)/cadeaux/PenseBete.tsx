"use client";

import { useId } from "react";
import { noterRappel } from "@/actions/clients";
import { Champ, Piege, useFormulaire } from "@/ui/Formulaire";
import s from "./cadeaux.module.css";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export function PenseBete() {
  const { etat, envoyer, enCours, champs } = useFormulaire(noterRappel);
  const id = useId();
  return (
    <form action={envoyer} className={`etiquette ${s.formulaire}`} noValidate>
      {etat?.ok && (
        <p className="avis" role="status">
          {etat.message} Une autre date&nbsp;?
        </p>
      )}
      <div className="rangee deux">
        <Champ nom="pourQui" libelle="Pour qui&nbsp;?" placeholder="Mamie" required erreur={champs.pourQui} defaultValue={etat?.saisie?.pourQui} />
        <Champ nom="occasion" libelle="Quelle occasion&nbsp;?" placeholder="L’anniversaire" list={`${id}-occasions`} required erreur={champs.occasion} defaultValue={etat?.saisie?.occasion} />
        <datalist id={`${id}-occasions`}>
          {["L’anniversaire", "La fête", "La fête des mères", "La Saint-Valentin", "L’anniversaire de mariage"].map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
      </div>
      <fieldset className={s.date}>
        <legend className="legende">Quel jour&nbsp;?</legend>
        <select name="jour" className="saisie" aria-label="Jour" defaultValue={etat?.saisie?.jour ?? "1"} key={`j${etat?.saisie?.jour}`}>
          {Array.from({ length: 31 }, (_, i) => (
            <option key={i}>{i + 1}</option>
          ))}
        </select>
        <select name="mois" className="saisie" aria-label="Mois" defaultValue={etat?.saisie?.mois ?? "1"} key={`m${etat?.saisie?.mois}`}>
          {MOIS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
        {champs.jour && <p className="erreur">{champs.jour}</p>}
      </fieldset>
      <Champ nom="email" libelle="Votre adresse mail" type="email" autoComplete="email" required erreur={champs.email} defaultValue={etat?.saisie?.email} />
      <Piege />
      {etat && !etat.ok && (
        <p className="erreur" role="alert">
          {etat.message}
        </p>
      )}
      <button className="bouton" aria-busy={enCours}>
        Notez-le pour moi
      </button>
    </form>
  );
}
