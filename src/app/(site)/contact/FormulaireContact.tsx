"use client";

import { ecrire } from "@/actions/clients";
import { Champ, Piege, useFormulaire } from "@/ui/Formulaire";

export function FormulaireContact({ sujet }: { sujet: string }) {
  const { etat, envoyer, enCours, champs } = useFormulaire(ecrire);
  if (etat?.ok)
    return (
      <p className="avis" role="status" style={{ fontSize: "1.15rem" }}>
        {etat.message}
      </p>
    );
  return (
    <form action={envoyer} className="rangee" noValidate>
      <div className="rangee deux">
        <Champ nom="nom" libelle="Votre nom" autoComplete="name" required erreur={champs.nom} defaultValue={etat?.saisie?.nom} />
        <Champ nom="email" libelle="Votre adresse mail" type="email" autoComplete="email" required erreur={champs.email} defaultValue={etat?.saisie?.email} />
      </div>
      <Champ nom="sujet" libelle="C’est à propos de" required defaultValue={etat?.saisie?.sujet ?? sujet} erreur={champs.sujet} />
      <Champ nom="message" libelle="Votre message" long required erreur={champs.message} defaultValue={etat?.saisie?.message} />
      <Piege />
      {etat && !etat.ok && (
        <p className="erreur" role="alert">
          {etat.message}
        </p>
      )}
      <button className="bouton" aria-busy={enCours} style={{ justifySelf: "start" }}>
        Envoyer
      </button>
    </form>
  );
}
