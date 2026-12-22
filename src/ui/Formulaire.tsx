"use client";

import { useActionState, useId } from "react";
import type { Reponse } from "@/actions/clients";

/** Un formulaire du site : garde la saisie en cas d'erreur, dit merci quand c'est fait. */
export function useFormulaire(action: (avant: Reponse, f: FormData) => Promise<Reponse>) {
  const [etat, envoyer, enCours] = useActionState(action, null);
  const champs = etat && !etat.ok ? (etat.champs ?? {}) : {};
  return { etat, envoyer, enCours, champs };
}

type Proprietes = {
  nom: string;
  libelle: string;
  erreur?: string;
  aide?: string;
  long?: boolean;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name" | "id">;

export function Champ({ nom, libelle, erreur, aide, long, ...reste }: Proprietes) {
  const id = useId();
  const details = [erreur && `${id}-e`, aide && `${id}-a`].filter(Boolean).join(" ") || undefined;
  const commun = { id, name: nom, "aria-invalid": Boolean(erreur) || undefined, "aria-describedby": details };
  return (
    <div className="champ">
      <label htmlFor={id}>
        {libelle}
        {!reste.required && <span className="discret"> (facultatif)</span>}
      </label>
      {long ? <textarea {...commun} {...(reste as unknown as React.TextareaHTMLAttributes<HTMLTextAreaElement>)} /> : <input {...commun} {...reste} />}
      {aide && (
        <p className="aide" id={`${id}-a`}>
          {aide}
        </p>
      )}
      {erreur && (
        <p className="erreur" id={`${id}-e`}>
          {erreur}
        </p>
      )}
    </div>
  );
}

/** Le piège à robots : hors de l'écran et du clavier. */
export const Piege = () => (
  <div className="lecteur-seul" aria-hidden="true">
    <label>
      Laissez ce champ vide
      <input name="site" tabIndex={-1} autoComplete="off" />
    </label>
  </div>
);
