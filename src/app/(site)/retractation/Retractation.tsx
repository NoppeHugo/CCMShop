"use client";

import { useActionState } from "react";
import { seRetracter, type EtatRetractation } from "@/actions/retractation";
import { Champ } from "@/ui/Formulaire";
import s from "./retractation.module.css";

export function Retractation({ depart, retour }: { depart: EtatRetractation; retour: string }) {
  const [etat, envoyer, enCours] = useActionState(seRetracter, depart);

  if (etat?.etape === "faite")
    return (
      <div className={s.partie} role="status">
        <h2 tabIndex={-1} ref={(titre) => titre?.focus()}>
          C’est enregistré
        </h2>
        <p>
          Votre rétractation pour la commande n°&nbsp;{etat.numero} est reçue ce {etat.quand}. L’accusé de réception est parti vers <strong>{etat.email}</strong>.
        </p>
        {etat.parti ? (
          <p>
            Renvoyez les bijoux dans les 14 jours, bien protégés, à&nbsp;: {retour}. Sylvie vous rembourse dès qu’ils sont là{etat.tout && ", livraison de départ comprise"}.
          </p>
        ) : (
          <p>Le colis n’est pas encore parti&nbsp;: vous n’avez rien à renvoyer. Sylvie vous rembourse dans les 14 jours.</p>
        )}
      </div>
    );

  if (etat?.etape === "choix")
    return (
      <form action={envoyer} className={s.partie}>
        <h2>Commande n°&nbsp;{etat.numero}</h2>
        <fieldset className={s.lignes}>
          <legend className="legende">Ce que vous renvoyez</legend>
          {etat.lignes.map((l) => (
            <label key={l.id} className="case">
              <input type="checkbox" name="ligne" value={l.id} defaultChecked={!l.refus} disabled={Boolean(l.refus)} />
              <span>
                <strong>{l.nom}</strong>
                {l.quantite > 1 && <>&nbsp;×&nbsp;{l.quantite}</>}
                {l.refus && <span className="discret"> {l.refus}</span>}
              </span>
            </label>
          ))}
        </fieldset>
        <Champ nom="motif" libelle="Pourquoi&nbsp;? Ça aide Sylvie" long />
        <p className="discret">
          Au nom de {etat.nom}, {etat.email}.
        </p>
        {etat.erreur && (
          <p className="erreur" role="alert">
            {etat.erreur}
          </p>
        )}
        <button className="bouton" aria-busy={enCours}>
          Confirmer la rétractation
        </button>
      </form>
    );

  return (
    <form action={envoyer} className={s.partie}>
      <div className="rangee deux">
        <Champ nom="numero" libelle="Numéro de commande" inputMode="numeric" required defaultValue={etat?.numero} />
        <Champ nom="email" libelle="Adresse mail de la commande" type="email" autoComplete="email" required defaultValue={etat?.email} />
      </div>
      {etat?.erreur && (
        <p className="erreur" role="alert">
          {etat.erreur}
        </p>
      )}
      <button className="bouton" aria-busy={enCours}>
        Trouver ma commande
      </button>
    </form>
  );
}
