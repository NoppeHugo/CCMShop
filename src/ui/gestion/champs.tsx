"use client";

import { useId } from "react";

type Base = { libelle: string; aide?: string; erreur?: string; facultatif?: boolean };

/** Un champ relié à son étiquette, à son aide et à son erreur. */
function Habillage({ id, libelle, aide, erreur, facultatif, children }: Base & { id: string; children: React.ReactNode }) {
  return (
    <div className="champ">
      <label htmlFor={id}>
        {libelle}
        {facultatif && <span className="discret"> (facultatif)</span>}
      </label>
      {children}
      {aide && !erreur && (
        <p className="aide" id={`${id}-a`}>
          {aide}
        </p>
      )}
      {erreur && (
        <p className="erreur" id={`${id}-a`}>
          {erreur}
        </p>
      )}
    </div>
  );
}

type Saisie = Base & { valeur: string; changer: (v: string) => void; unite?: string; long?: boolean; rows?: number } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "id">;

/** Un champ dont la page tient la valeur. */
export function Texte({ libelle, aide, erreur, facultatif, valeur, changer, unite, long, ...reste }: Saisie) {
  const id = useId();
  const commun = { id, value: valeur, "aria-invalid": Boolean(erreur) || undefined, "aria-describedby": aide || erreur ? `${id}-a` : undefined };
  const champ = long ? (
    <textarea {...commun} {...(reste as unknown as React.TextareaHTMLAttributes<HTMLTextAreaElement>)} onChange={(e) => changer(e.target.value)} />
  ) : (
    <input {...commun} {...reste} onChange={(e) => changer(e.target.value)} />
  );
  return (
    <Habillage id={id} libelle={libelle} aide={aide} erreur={erreur} facultatif={facultatif}>
      {unite ? (
        <span className="g-unite">
          {champ}
          <span>{unite}</span>
        </span>
      ) : (
        champ
      )}
    </Habillage>
  );
}

export function Choix({ libelle, aide, erreur, facultatif, valeur, changer, children }: Base & { valeur: string; changer: (v: string) => void; children: React.ReactNode }) {
  const id = useId();
  return (
    <Habillage id={id} libelle={libelle} aide={aide} erreur={erreur} facultatif={facultatif}>
      <select id={id} value={valeur} onChange={(e) => changer(e.target.value)}>
        {children}
      </select>
    </Habillage>
  );
}

/** Une seule réponse parmi quelques-unes, toutes visibles : plus rapide à lire qu'un menu. */
export function Options<T extends string | number>({ libelle, aide, erreur, options, valeur, changer }: Base & { options: { cle: T; nom: React.ReactNode }[]; valeur: T | null; changer: (v: T) => void }) {
  const id = useId();
  return (
    <fieldset className="champ" role="radiogroup" aria-invalid={Boolean(erreur) || undefined} aria-describedby={aide || erreur ? `${id}-a` : undefined} tabIndex={erreur ? -1 : undefined}>
      <legend className="legende">{libelle}</legend>
      <div className="g-options">
        {options.map((o) => (
          <label key={o.cle}>
            <input type="radio" name={id} checked={valeur === o.cle} onChange={() => changer(o.cle)} />
            <span>{o.nom}</span>
          </label>
        ))}
      </div>
      {(erreur || aide) && (
        <p className={erreur ? "erreur" : "aide"} id={`${id}-a`}>
          {erreur || aide}
        </p>
      )}
    </fieldset>
  );
}

/** Oui ou non, avec une perle qui glisse. */
export const Interrupteur = ({ mot, aide, ...reste }: { mot: string; aide?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) => (
  <label className="g-interrupteur">
    <strong>{mot}</strong>
    {aide && <span className="discret">{aide}</span>}
    <input type="checkbox" role="switch" {...reste} />
  </label>
);
