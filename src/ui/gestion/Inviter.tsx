"use client";

import { useState } from "react";
import { inviterQuelquun } from "@/actions/gestion/acces";
import { Texte } from "./champs";
import { Copier } from "./Copier";
import { useEnvoi } from "./useAction";

/** Donner un accès : un mail part, ou un lien à envoyer soi-même si les mails ne sont pas branchés. */
export function Inviter() {
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [lien, setLien] = useState("");
  const { envoyer, enCours, champs } = useEnvoi(inviterQuelquun, {
    suite: (r) => {
      setLien(r.lien ?? "");
      setNom("");
      setEmail("");
    },
  });
  return (
    <form className="g-bloc pomme" onSubmit={envoyer} noValidate>
      <h2>Inviter quelqu&apos;un</h2>
      <div className="rangee deux">
        <Texte libelle="Son prénom" name="nom" valeur={nom} changer={setNom} erreur={champs.nom} autoComplete="off" autoCapitalize="words" />
        <Texte libelle="Son adresse mail" name="email" type="email" valeur={email} changer={setEmail} erreur={champs.email} inputMode="email" autoComplete="off" autoCapitalize="none" />
      </div>
      <button className="bouton petit" aria-busy={enCours} style={{ justifySelf: "start" }}>
        L&apos;inviter
      </button>
      {lien && (
        <div className="avis soleil">
          <p>Envoyez-lui ce lien. Il marche une fois, pendant une semaine.</p>
          <p style={{ overflowWrap: "anywhere", margin: "8px 0 12px" }}>{lien}</p>
          <Copier texte={lien}>Copier le lien</Copier>
        </div>
      )}
    </form>
  );
}
