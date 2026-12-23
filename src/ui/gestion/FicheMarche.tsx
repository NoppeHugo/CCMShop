"use client";

import Link from "next/link";
import { useState } from "react";
import { effacerMarche, garderMarche } from "@/actions/gestion/marches";
import { Bouton } from "./Bouton";
import { Interrupteur, Texte } from "./champs";
import { useAction } from "./useAction";

export type ValeursMarche = { nom: string; lieu: string; debut: string; fin: string; horaires: string; visible: boolean };

export function FicheMarche({ id, depart, passe }: { id: number | null; depart: ValeursMarche; passe?: boolean }) {
  const [v, setV] = useState(depart);
  const { lancer, enCours, champs } = useAction(garderMarche);
  const poser = (change: Partial<ValeursMarche>) => setV((a) => ({ ...a, ...change }));
  return (
    <form className="g-pile" onSubmit={(e) => (e.preventDefault(), lancer(id, v))} noValidate>
      <section className="g-bloc">
        <Texte libelle="Quel marché&nbsp;?" valeur={v.nom} changer={(nom) => poser({ nom })} erreur={champs.nom} placeholder="Marché de Noël de Mouscron" autoCapitalize="sentences" autoComplete="off" />
        <Texte libelle="Où&nbsp;?" valeur={v.lieu} changer={(lieu) => poser({ lieu })} erreur={champs.lieu} placeholder="Grand-Place, 7700 Mouscron" aide="Avec la commune&nbsp;: les gens cliquent dessus pour voir la carte." autoCapitalize="sentences" autoComplete="off" />
        <div className="rangee deux">
          {/* La fin suit le début tant qu'on ne l'a pas repoussée. */}
          <Texte libelle="Premier jour" type="date" valeur={v.debut} changer={(debut) => poser({ debut, fin: !v.fin || v.fin < debut || v.fin === v.debut ? debut : v.fin })} erreur={champs.debut} />
          <Texte libelle="Dernier jour" type="date" min={v.debut} valeur={v.fin} changer={(fin) => poser({ fin })} erreur={champs.fin} />
        </div>
        <Texte libelle="Les heures" facultatif valeur={v.horaires} changer={(horaires) => poser({ horaires })} erreur={champs.horaires} placeholder="de 10&nbsp;h à 20&nbsp;h" autoComplete="off" />
      </section>
      <section className="g-bloc">
        <Interrupteur mot="Le montrer aux clients" aide="Sur la page Marchés, et sur l’accueil quand il approche." checked={v.visible} onChange={(e) => poser({ visible: e.target.checked })} />
      </section>
      {id !== null && (
        <div className="g-boutons">
          {!passe && (
            <Link href={`/admin/nouvelles/ecrire?depart=marche&id=${id}`} className="bouton petit clair">
              Écrire aux inscrits
            </Link>
          )}
          <Bouton action={effacerMarche.bind(null, id)} className="lien-simple" question="Effacer cette date&nbsp;?" oui="Effacer">
            Effacer
          </Bouton>
        </div>
      )}
      <div className="g-barre">
        <Link href="/admin/marches" className="bouton clair">
          Annuler
        </Link>
        <button className="bouton" aria-busy={enCours} disabled={enCours}>
          Enregistrer
        </button>
      </div>
    </form>
  );
}
