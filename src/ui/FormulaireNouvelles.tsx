"use client";

import { sAbonner } from "@/actions/clients";
import { Piege, useFormulaire } from "./Formulaire";
import s from "./FormulaireNouvelles.module.css";

export function FormulaireNouvelles() {
  const { etat, envoyer, enCours, champs } = useFormulaire(sAbonner);
  if (etat?.ok)
    return (
      <p className="avis" role="status">
        {etat.message}
      </p>
    );
  return (
    <form action={envoyer} className={s.formulaire} noValidate>
      <label className="lecteur-seul" htmlFor="nouvelles-email">
        Votre adresse mail
      </label>
      <input id="nouvelles-email" className="saisie" type="email" name="email" autoComplete="email" placeholder="vous@exemple.be" required aria-invalid={Boolean(champs.email) || undefined} aria-describedby="nouvelles-erreur" />
      <button className="bouton petit" aria-busy={enCours}>
        Je m'inscris
      </button>
      <Piege />
      <p id="nouvelles-erreur" className={`erreur ${s.erreur}`} role="alert">
        {etat && !etat.ok ? (champs.email ?? etat.message) : ""}
      </p>
    </form>
  );
}
