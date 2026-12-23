"use client";

import { useState } from "react";
import { ajouterInscrit } from "@/actions/gestion/nouvelles";
import { Texte } from "./champs";
import { useEnvoi } from "./useAction";

/** Au marché, quelqu'un laisse son adresse sur un bout de papier. */
export function AjouterInscrit() {
  const [email, setEmail] = useState("");
  const [prenom, setPrenom] = useState("");
  const { envoyer, enCours, champs } = useEnvoi(ajouterInscrit, { suite: () => (setEmail(""), setPrenom("")) });
  return (
    <form className="g-bloc pomme" onSubmit={envoyer} noValidate>
      <h2>Ajouter quelqu&apos;un</h2>
      <p>Seulement s&apos;il vous l&apos;a demandé&nbsp;: la loi interdit d&apos;écrire aux gens sans leur accord.</p>
      <div className="rangee deux">
        <Texte libelle="Son adresse mail" name="email" type="email" valeur={email} changer={setEmail} erreur={champs.email} inputMode="email" autoComplete="off" autoCapitalize="none" />
        <Texte libelle="Son prénom" facultatif name="prenom" valeur={prenom} changer={setPrenom} erreur={champs.prenom} autoComplete="off" autoCapitalize="words" />
      </div>
      <button className="bouton petit" aria-busy={enCours} disabled={enCours} style={{ justifySelf: "start" }}>
        L&apos;ajouter
      </button>
    </form>
  );
}
