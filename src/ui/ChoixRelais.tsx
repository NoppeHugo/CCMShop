"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { Pays } from "@/metier/panier";
import type { PointRelais } from "@/outils/types";
import s from "./ChoixRelais.module.css";
import { envoyer } from "./envoyer";

type Proprietes = {
  pays: Pays;
  codePostal: string;
  ville: string;
  choisi: PointRelais | null;
  choisir: (r: PointRelais | null) => void;
  erreur?: string;
  /** Que faire quand il n'y en a pas, ou que la liste ne répond pas. */
  sinon?: string;
};

/** Les points relais autour d'un code postal. */
export function ChoixRelais({ pays, codePostal, ville, choisi, choisir, erreur, sinon = "" }: Proprietes) {
  const complet = (pays === "FR" ? /^\d{5}$/ : /^\d{4}/).test(codePostal.trim());
  const cle = complet ? new URLSearchParams({ pays, codePostal: codePostal.trim(), ville: ville.trim() }).toString() : "";
  const [lu, setLu] = useState<{ cle: string; liste: PointRelais[]; erreur: string; perdu: string } | null>(null);
  /** Celui qu'on avait choisi a fermé ou est plein : mieux vaut redemander que d'envoyer le colis ailleurs. */
  const lacher = useEffectEvent((liste: PointRelais[]) => {
    if (!choisi || liste.some((r) => r.id === choisi.id)) return "";
    choisir(null);
    return choisi.nom;
  });

  useEffect(() => {
    if (!cle) return;
    const arret = new AbortController();
    const minuterie = window.setTimeout(async () => {
      const r = await envoyer<{ relais: PointRelais[] }>(`/api/relais?${cle}`, undefined, arret.signal);
      if (arret.signal.aborted) return;
      setLu(r.ok ? { cle, liste: r.donnees.relais, erreur: "", perdu: lacher(r.donnees.relais) } : { cle, liste: [], erreur: r.erreur, perdu: "" });
    }, 450);
    return () => {
      window.clearTimeout(minuterie);
      arret.abort();
    };
  }, [cle]);

  if (!complet) return <p className="avis soleil">Avec le code postal, les points relais les plus proches s’affichent ici.</p>;
  if (lu?.cle !== cle) return <p className="discret">On cherche les points relais les plus proches…</p>;
  return (
    <div className={s.relais} role="radiogroup" aria-label="Point relais" aria-invalid={Boolean(erreur) || undefined} tabIndex={erreur ? -1 : undefined}>
      {erreur && <p className="erreur">{erreur}</p>}
      {lu.erreur && (
        <p className="erreur">
          {lu.erreur} {sinon}
        </p>
      )}
      {!lu.erreur && lu.liste.length === 0 && <p>Aucun point relais près d’ici. {sinon}</p>}
      {lu.perdu && !choisi && lu.liste.length > 0 && <p className="avis soleil">{lu.perdu} n’est plus proposé. Choisissez-en un autre.</p>}
      {lu.liste.map((r) => (
        <label key={r.id} className="choix">
          <input type="radio" name="relais" checked={choisi?.id === r.id} onChange={() => choisir(r)} />
          <span>
            <strong>{r.nom}</strong>
            <span className="precision">
              {r.rue} {r.numero}, {r.codePostal} {r.ville}
            </span>
          </span>
        </label>
      ))}
    </div>
  );
}
