"use client";

import Link from "next/link";
import { useState } from "react";
import { garderCarte } from "@/actions/gestion/cartes";
import type { SaisieCampagne } from "@/metier/campagnes";
import { lirePrix } from "@/outils/format";
import { Interrupteur, Options, Texte } from "./champs";
import { Compteur } from "./Compteur";
import { CarteVisite } from "./CarteVisite";
import { useAction } from "./useAction";
import s from "./FicheCarte.module.css";

const USAGES: { cle: SaisieCampagne["support"]; nom: string }[] = [
  { cle: "marche", nom: "Au marché" },
  { cle: "colis", nom: "Dans les colis" },
  { cle: "mail", nom: "Par mail" },
  { cle: "autre", nom: "Ailleurs" },
];
const GENRES: { cle: SaisieCampagne["genre"]; nom: string }[] = [
  { cle: "pourcentage", nom: "Un pourcentage" },
  { cle: "montant", nom: "Un montant" },
  { cle: "livraison", nom: "La livraison" },
];

/** Préparer une carte : ce qu'on écrit à gauche apparaît aussitôt sur la carte. */
export function FicheCarte({ id, depart, domaine, qr, distribuee }: { id: number | null; depart: SaisieCampagne; domaine: string; qr?: string; distribuee?: boolean }) {
  const [v, setV] = useState(depart);
  const { lancer, enCours, champs } = useAction(garderCarte);
  const poser = <C extends keyof SaisieCampagne>(champ: C, valeur: SaisieCampagne[C]) => setV((a) => ({ ...a, [champ]: valeur }));
  const carte = {
    genre: v.genre,
    valeur: v.genre === "pourcentage" ? v.pourcent : (lirePrix(v.montant) ?? 0),
    code: v.code.toUpperCase().replace(/\s/g, ""),
    titre: v.titre.trim(),
    message: v.message.trim(),
    unParClient: v.unParClient,
    finLe: v.fin || null,
    minimumCents: lirePrix(v.minimum) ?? 0,
  };

  return (
    <form className={s.fiche} onSubmit={(e) => e.preventDefault()} noValidate>
      <div className={s.apercu}>
        <CarteVisite carte={carte} domaine={domaine} qr={qr} />
      </div>
      <div className="g-pile">
        <section className="g-bloc">
          <Options libelle="Où la donnerez-vous&nbsp;?" options={USAGES} valeur={v.support} changer={(x) => poser("support", x)} />
          <Options libelle="Qu'est-ce qu'elle offre&nbsp;?" options={GENRES} valeur={v.genre} changer={(x) => poser("genre", x)} />
          {v.genre === "pourcentage" && (
            <div className={s.combien}>
              <Options libelle="Combien&nbsp;?" options={[10, 15, 20, 25].map((n) => ({ cle: n, nom: `${n} %` }))} valeur={v.pourcent} changer={(x) => poser("pourcent", x)} erreur={champs.pourcent} />
              <Compteur valeur={v.pourcent} changer={(n) => poser("pourcent", n)} libelle="Pourcentage offert" unite="%" max={100} />
            </div>
          )}
          {v.genre === "montant" && (
            <div className={s.court}>
              <Texte libelle="Combien&nbsp;?" valeur={v.montant} changer={(x) => poser("montant", x)} erreur={champs.montant} unite="€" inputMode="decimal" placeholder="5" autoComplete="off" />
            </div>
          )}
        </section>

        <section className="g-bloc">
          <div className="rangee deux">
            <Texte
              libelle="Le code à taper"
              valeur={v.code}
              changer={(x) => poser("code", x)}
              erreur={champs.code}
              aide={distribuee ? "Des cartes portent déjà ce code\u00a0: gardez-le." : "Pour ceux qui ne scannent pas."}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              maxLength={20}
              className={s.code}
            />
            <Texte libelle="Jusqu'au" facultatif type="date" valeur={v.fin} changer={(x) => poser("fin", x)} erreur={champs.fin} />
          </div>
          <Texte libelle="Un petit mot, en haut" facultatif valeur={v.titre} changer={(x) => poser("titre", x)} erreur={champs.titre} maxLength={40} placeholder="Merci de votre visite&nbsp;!" autoCapitalize="sentences" autoComplete="off" />
          <Texte libelle="Le texte" facultatif long valeur={v.message} changer={(x) => poser("message", x)} erreur={champs.message} maxLength={110} placeholder="Scannez, choisissez&nbsp;: c'est déjà déduit." autoCapitalize="sentences" />
        </section>

        <details className="g-plus">
          <summary>Les conditions</summary>
          <div className="g-pile serree">
            <Interrupteur mot="Une seule fois par personne" aide="On reconnaît les gens à leur adresse mail." checked={v.unParClient} onChange={(e) => poser("unParClient", e.target.checked)} />
            <div className="rangee deux">
              <Texte libelle="À partir d'un achat de" facultatif valeur={v.minimum} changer={(x) => poser("minimum", x)} erreur={champs.minimum} unite="€" inputMode="decimal" placeholder="30" autoComplete="off" />
              <Texte libelle="Valable à partir du" facultatif type="date" valeur={v.debut} changer={(x) => poser("debut", x)} erreur={champs.debut} />
            </div>
            <Interrupteur mot="S'arrêter après un certain nombre" aide="Par exemple, pour les cinquante premiers." checked={v.maxUtilisations !== null} onChange={(e) => poser("maxUtilisations", e.target.checked ? 50 : null)} />
            {v.maxUtilisations !== null && <Compteur valeur={v.maxUtilisations} changer={(n) => poser("maxUtilisations", n)} libelle="Nombre de commandes" max={100_000} erreur={Boolean(champs.maxUtilisations)} />}
          </div>
        </details>

        <section className="g-bloc">
          <Texte libelle="Son nom, pour vous y retrouver" valeur={v.nom} changer={(x) => poser("nom", x)} erreur={champs.nom} aide="Les clients ne le voient pas." maxLength={60} autoCapitalize="sentences" autoComplete="off" />
        </section>
      </div>

      <div className="g-barre">
        <Link href={id === null ? "/admin/cartes" : `/admin/cartes/${id}`} className="bouton clair">
          Annuler
        </Link>
        <button type="submit" className="bouton" aria-busy={enCours} disabled={enCours} onClick={() => lancer(id, v)}>
          {id === null ? "Préparer la carte" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
