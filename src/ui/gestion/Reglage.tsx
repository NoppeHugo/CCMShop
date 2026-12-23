"use client";

import { createContext, use, useState } from "react";
import type { Retour } from "@/actions/gestion/commun";
import { Interrupteur, Texte } from "./champs";
import { useEnvoi } from "./useAction";

const Erreurs = createContext<Record<string, string>>({});

/** Une page de réglages : quelques blocs, et un seul bouton pour tout enregistrer. */
export function Reglage({ action, children, mot = "Enregistrer" }: { action: (f: FormData) => Promise<Retour>; children: React.ReactNode; mot?: string }) {
  const { envoyer, enCours, champs } = useEnvoi(action);
  return (
    <Erreurs value={champs}>
      <form onSubmit={envoyer} className="g-pile" noValidate>
        {children}
        <div className="g-barre">
          <button className="bouton" aria-busy={enCours} disabled={enCours}>
            {mot}
          </button>
        </div>
      </form>
    </Erreurs>
  );
}

type ProprietesChamp = { nom: string; libelle: string; defaut?: string; aide?: string; facultatif?: boolean; unite?: string; long?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name" | "defaultValue" | "value" | "onChange" | "id">;

export function Champ({ nom, defaut = "", ...reste }: ProprietesChamp) {
  const [valeur, setValeur] = useState(defaut);
  const erreurs = use(Erreurs);
  return <Texte name={nom} valeur={valeur} changer={setValeur} erreur={erreurs[nom]} autoComplete="off" {...reste} />;
}

/** Un interrupteur, et ce qui ne compte que s'il est allumé. Éteint, ce qu'on avait écrit n'est pas perdu. */
export function Bascule({ nom, mot, aide, defaut, inverse, children }: { nom: string; mot: string; aide?: string; defaut: boolean; inverse?: boolean; children?: React.ReactNode }) {
  const [oui, setOui] = useState(defaut);
  return (
    <>
      <Interrupteur name={nom} mot={mot} aide={aide} checked={oui} onChange={(e) => setOui(e.target.checked)} />
      {children && (
        <div className="g-pile serree" hidden={inverse ? oui : !oui}>
          {children}
        </div>
      )}
    </>
  );
}

/** Une erreur qui ne tient pas dans un champ de texte. */
export function Erreur({ nom }: { nom: string }) {
  const erreurs = use(Erreurs);
  return erreurs[nom] ? (
    <p className="erreur" tabIndex={-1} aria-invalid="true">
      {erreurs[nom]}
    </p>
  ) : null;
}

/** Plusieurs réponses à la fois, en pastilles à cocher. */
export function Pastilles({ nom, libelle, options, choisies }: { nom: string; libelle: string; options: { cle: string; nom: string }[]; choisies: string[] }) {
  return (
    <fieldset className="champ">
      <legend className="legende">{libelle}</legend>
      <div className="g-options">
        {options.map((o) => (
          <label key={o.cle}>
            <input type="checkbox" name={nom} value={o.cle} defaultChecked={choisies.includes(o.cle)} />
            <span>{o.nom}</span>
          </label>
        ))}
      </div>
      <Erreur nom={nom} />
    </fieldset>
  );
}

export function Menu({ nom, libelle, aide, defaut, children }: { nom: string; libelle: string; aide?: string; defaut: string; children: React.ReactNode }) {
  return (
    <div className="champ">
      <label htmlFor={`menu-${nom}`}>{libelle}</label>
      <select id={`menu-${nom}`} name={nom} defaultValue={defaut}>
        {children}
      </select>
      {aide && <p className="aide">{aide}</p>}
    </div>
  );
}
