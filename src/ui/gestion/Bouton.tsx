"use client";

import { useEffect, useRef, useState } from "react";
import type { Retour } from "@/actions/gestion/commun";
import { Icone, type NomIcone } from "@/ui/icones";
import { useAction } from "./useAction";

type Proprietes = {
  /** Une action serveur, déjà liée à ce qu'elle doit changer. */
  action: () => Promise<Retour>;
  children: React.ReactNode;
  icone?: NomIcone;
  className?: string;
  /** Une question avant d'agir. Le bouton se transforme en oui ou non, au même endroit. */
  question?: string;
  oui?: string;
};

/** Un bouton qui fait une chose, et une seule. */
export function Bouton({ action, children, icone, className = "bouton", question, oui = "Oui" }: Proprietes) {
  const { lancer, enCours } = useAction(action);
  const [demande, setDemande] = useState(false);
  const reponse = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!demande) return;
    reponse.current?.querySelector("button")?.focus({ preventScroll: true });
    // En bas de page, la barre d'enregistrement cacherait les réponses.
    reponse.current?.scrollIntoView({ block: "nearest" });
  }, [demande]);

  if (demande)
    return (
      <div className="g-question" ref={reponse} role="group" aria-label={question}>
        <p>{question}</p>
        <button
          type="button"
          className="bouton petit"
          aria-busy={enCours}
          onClick={() => {
            setDemande(false);
            lancer();
          }}
        >
          {oui}
        </button>
        <button type="button" className="bouton petit clair" onClick={() => setDemande(false)}>
          Non
        </button>
      </div>
    );
  return (
    <button type="button" className={className} aria-busy={enCours} disabled={enCours} onClick={() => (question ? setDemande(true) : lancer())}>
      {icone && <Icone nom={icone} />}
      {children}
    </button>
  );
}
