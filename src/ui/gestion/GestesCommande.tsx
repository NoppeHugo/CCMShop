"use client";

import { useId } from "react";
import { classerRetractation, expedier, noterPourMoi, rendreArgent } from "@/actions/gestion/commandes";
import { Icone } from "@/ui/icones";
import { Bouton } from "./Bouton";
import { useEnvoi } from "./useAction";

/** Dire que le colis est parti, avec ou sans numéro de suivi. */
export function Expedier({ id, prenom, simple }: { id: number; prenom: string; simple?: boolean }) {
  const { envoyer, enCours, champs } = useEnvoi((f) => expedier(id, f));
  const base = useId();
  return (
    <form onSubmit={envoyer} className="g-pile serree" noValidate>
      {!simple && (
        <>
          <div className="rangee deux">
            <div className="champ">
              <label htmlFor={`${base}t`}>Avec qui&nbsp;?</label>
              <input id={`${base}t`} name="transporteur" list={`${base}l`} placeholder="bpost" autoComplete="off" />
              <datalist id={`${base}l`}>
                {["bpost", "Mondial Relay", "Colissimo", "DPD", "GLS", "En main propre"].map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </div>
            <div className="champ">
              <label htmlFor={`${base}n`}>
                Numéro de suivi <span className="discret">(facultatif)</span>
              </label>
              <input id={`${base}n`} name="numeroSuivi" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
            </div>
          </div>
          <div className="champ">
            <label htmlFor={`${base}s`}>
              Lien de suivi <span className="discret">(facultatif)</span>
            </label>
            <input id={`${base}s`} name="lienSuivi" type="url" inputMode="url" placeholder="https://" autoComplete="off" aria-invalid={Boolean(champs.lienSuivi) || undefined} />
            {champs.lienSuivi && <p className="erreur">{champs.lienSuivi}</p>}
          </div>
        </>
      )}
      <button className="bouton" aria-busy={enCours}>
        <Icone nom="camion" />
        C&apos;est parti, prévenir {prenom}
      </button>
    </form>
  );
}

type Remboursement = {
  id: number;
  /** Montant proposé, écrit comme on l'écrit : « 34,50 ». */
  propose: string;
  maximum: string;
  /** Les lignes qui reviennent, quand il s'agit d'une rétractation. */
  lignes?: number[];
  retractation?: number;
  enDemonstration: boolean;
};

export function RendreArgent({ id, propose, maximum, lignes, retractation, enDemonstration }: Remboursement) {
  const { envoyer, enCours, champs } = useEnvoi((f) => rendreArgent(id, f));
  const base = useId();
  return (
    <form onSubmit={envoyer} className="g-pile serree" noValidate>
      {lignes && <input type="hidden" name="lignes" value={lignes.join(",")} />}
      {retractation && <input type="hidden" name="retractation" value={retractation} />}
      <div className="rangee deux">
        <div className="champ">
          <label htmlFor={`${base}m`}>Combien rendre&nbsp;?</label>
          <span className="g-unite">
            <input id={`${base}m`} name="montant" inputMode="decimal" defaultValue={propose} autoComplete="off" aria-invalid={Boolean(champs.montant) || undefined} />
            <span>€</span>
          </span>
          {champs.montant ? <p className="erreur">{champs.montant}</p> : <p className="aide">Au maximum {maximum}.</p>}
        </div>
        <div className="champ">
          <label htmlFor={`${base}p`}>
            Pourquoi <span className="discret">(sur la note de crédit)</span>
          </label>
          <input id={`${base}p`} name="motif" defaultValue={retractation ? "Rétractation" : ""} maxLength={200} />
        </div>
      </div>
      <label className="case">
        <input type="checkbox" name="retour" value="1" defaultChecked={Boolean(retractation)} />
        <span>{retractation ? "Les bijoux sont revenus en bon état\u00a0: les remettre en stock" : "Remettre les bijoux en stock"}</span>
      </label>
      <button className="bouton soleil" aria-busy={enCours} disabled={enCours}>
        <Icone nom="retour" />
        Rendre l&apos;argent
      </button>
      <p className="discret">{enDemonstration ? "Commande d'essai\u00a0: rien ne bouge sur un vrai compte." : "L'argent repart tout seul sur la carte ou le compte du client, en quelques jours."}</p>
    </form>
  );
}

export const ClasserRetractation = ({ id }: { id: number }) => (
  <Bouton action={() => classerRetractation(id)} className="lien-simple" question="On s'est arrangé autrement, sans rendre d'argent&nbsp;?" oui="Oui, classer">
    C&apos;est réglé autrement
  </Bouton>
);

export function NotePourMoi({ id, note }: { id: number; note: string }) {
  const { envoyer, enCours } = useEnvoi((f) => noterPourMoi(id, f));
  const base = useId();
  return (
    <form onSubmit={envoyer} className="g-pile serree">
      <div className="champ">
        <label htmlFor={base}>Une note pour vous</label>
        <textarea id={base} name="note" defaultValue={note} maxLength={2000} style={{ minHeight: "4em" }} placeholder="Le client ne la voit pas." />
      </div>
      <button className="bouton petit clair" aria-busy={enCours} style={{ justifySelf: "start" }}>
        Garder la note
      </button>
    </form>
  );
}
