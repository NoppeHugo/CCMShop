"use client";

import { useEffect, useState } from "react";
import { envoyerNouvelle, essayerNouvelle } from "@/actions/gestion/nouvelles";
import { tirerCle } from "@/outils/cle";
import { enFrancais, pluriel, prix } from "@/outils/format";
import { DESTINATIONS, manquesDeLettre, type SaisieNouvelle } from "@/outils/nouvelle";
import { decrireConditions, decrireRemise, type Offre } from "@/outils/offre";
import { cheminPhoto } from "@/outils/photo";
import { annoncer } from "@/ui/Bulle";
import { useMonte } from "@/ui/usePanierCalcule";
import { garderBrouillon, lireBrouillon } from "./brouillon";
import { Choix, Options, Texte } from "./champs";
import { useAction } from "./useAction";
import s from "./EcrireNouvelle.module.css";

type BijouAMontrer = { id: number; nom: string; prixCents: number; photo: string | null };
type Reduction = Offre & { id: number; nom: string; code: string; unParClient: boolean; finLe: string | null; minimumCents: number };

type Proprietes = {
  /** Le sujet d'où l'on part : chacun garde son propre brouillon. */
  sujet: string;
  depart: SaisieNouvelle;
  bijoux: BijouAMontrer[];
  reductions: Reduction[];
  inscrits: number;
};

type Brouillon = { cle: string; v: SaisieNouvelle };
const MAX_BIJOUX = 6;

/** Une lettre à tous les inscrits. Ce qui est écrit reste dans le téléphone jusqu'à l'envoi. */
export function EcrireNouvelle(p: Proprietes) {
  const monte = useMonte();
  return <Lettre key={String(monte)} {...p} repris={monte ? lireBrouillon<Brouillon>(`nouvelle-${p.sujet}`) : null} />;
}

function Lettre({ sujet, depart, bijoux, reductions, inscrits, repris }: Proprietes & { repris: Brouillon | null }) {
  const nomBrouillon = `nouvelle-${sujet}`;
  const [v, setV] = useState(repris?.v ?? depart);
  // Tirée une fois pour toutes : si la réponse se perd en route, un deuxième envoi ne part pas.
  const [cle] = useState(() => repris?.cle ?? tirerCle());
  const [demande, setDemande] = useState(false);
  const essai = useAction(essayerNouvelle);
  const envoi = useAction(envoyerNouvelle, { suite: () => garderBrouillon(nomBrouillon, null) });
  const champs = { ...essai.champs, ...envoi.champs };
  const poser = (change: Partial<SaisieNouvelle>) => setV((a) => ({ ...a, ...change }));

  useEffect(() => {
    if (v !== depart && v !== repris?.v) garderBrouillon(nomBrouillon, { cle, v } satisfies Brouillon);
  }, [cle, depart, nomBrouillon, repris, v]);

  // On regarde s'il manque quelque chose avant de demander « Envoyer à 40 personnes ? ».
  const demander = () => {
    const manques = manquesDeLettre(v);
    essai.signaler({});
    envoi.signaler(manques);
    if (Object.keys(manques).length > 0) return annoncer({ texte: "Il reste des champs à corriger, en rouge.", genre: "souci" });
    setDemande(true);
  };

  const choisis = v.bijoux.flatMap((id) => bijoux.find((b) => b.id === id) ?? []);
  const reduction = reductions.find((r) => r.id === v.campagneId) ?? null;
  const basculer = (id: number) => {
    if (v.bijoux.includes(id)) return poser({ bijoux: v.bijoux.filter((x) => x !== id) });
    if (v.bijoux.length >= MAX_BIJOUX) return annoncer(`${MAX_BIJOUX} bijoux au maximum\u00a0: au-delà, plus personne ne regarde.`);
    poser({ bijoux: [...v.bijoux, id] });
  };

  return (
    <form className={s.fiche} onSubmit={(e) => e.preventDefault()} noValidate>
      <div className="g-pile">
        {repris && (
          <p className="avis soleil">
            Vous aviez commencé ce mail&nbsp;: le revoici.{" "}
            <button type="button" className="lien-simple" onClick={() => (garderBrouillon(nomBrouillon, null), setV(depart))}>
              Repartir de zéro
            </button>
          </p>
        )}
        <section className="g-bloc">
          <Texte libelle="Le titre" valeur={v.sujet} changer={(x) => poser({ sujet: x })} erreur={champs.sujet} maxLength={90} aide="C’est la première chose qu’ils lisent, avant même d’ouvrir." autoCapitalize="sentences" autoComplete="off" />
          <Texte libelle="Votre lettre" long rows={11} valeur={v.texte} changer={(x) => poser({ texte: x })} erreur={champs.texte} aide="«&nbsp;Bonjour,&nbsp;» devient «&nbsp;Bonjour Anne,&nbsp;» quand on connaît le prénom." className={s.texte} autoCapitalize="sentences" />
        </section>

        {bijoux.length > 0 && (
          <details className="g-plus" open={sujet === "bijoux"}>
            <summary>{choisis.length > 0 ? `${pluriel(choisis.length, "bijou montré", "bijoux montrés")}` : "Montrer des bijoux"}</summary>
            <ul className={s.bijoux}>
              {bijoux.map((b) => (
                <li key={b.id}>
                  <label>
                    <input type="checkbox" checked={v.bijoux.includes(b.id)} onChange={() => basculer(b.id)} />
                    <span className={s.photo}>{b.photo ? <img src={cheminPhoto(b.photo, 400)} alt="" loading="lazy" /> : <img src="/marque/pot.svg" alt="" loading="lazy" />}</span>
                    <span className={s.nom}>{b.nom}</span>
                  </label>
                </li>
              ))}
            </ul>
          </details>
        )}

        <section className="g-bloc">
          {reductions.length > 0 && (
            <Choix libelle="Joindre une réduction" valeur={String(v.campagneId ?? "")} changer={(x) => poser({ campagneId: x ? Number(x) : null })}>
              <option value="">Aucune</option>
              {reductions.map((r) => (
                <option key={r.id} value={r.id}>
                  {decrireRemise(r)}, avec {r.code}
                </option>
              ))}
            </Choix>
          )}
          {reduction ? (
            <p className="discret">Le bouton du mail pose la réduction tout seul dans leur panier.</p>
          ) : (
            <Options
              libelle="Le bouton du mail"
              options={[...Object.entries(DESTINATIONS).map(([k, d]) => ({ cle: k as SaisieNouvelle["bouton"], nom: d.mot })), { cle: "aucun", nom: "Pas de bouton" }]}
              valeur={v.bouton}
              changer={(bouton) => poser({ bouton })}
            />
          )}
        </section>
      </div>

      <section className={s.apercu} aria-label="Aperçu du mail">
        <p className="legende">Ce qu’ils vont recevoir</p>
        <Apercu v={v} bijoux={choisis} reduction={reduction} />
      </section>

      <div className="g-barre">
        {demande ? (
          <div className="g-question" role="group" aria-label="Confirmer l’envoi">
            <p>Envoyer maintenant à {pluriel(inscrits, "personne")}&nbsp;? On ne peut pas le rattraper.</p>
            <button type="button" className="bouton petit" autoFocus onClick={() => (setDemande(false), envoi.lancer(cle, v))}>
              Oui, envoyer
            </button>
            <button type="button" className="bouton petit clair" onClick={() => setDemande(false)}>
              Pas encore
            </button>
          </div>
        ) : (
          <>
            <button type="button" className="bouton clair" aria-busy={essai.enCours} disabled={essai.enCours} onClick={() => (envoi.signaler({}), essai.lancer(v))}>
              Essai pour moi
            </button>
            <button type="button" className="bouton" aria-busy={envoi.enCours} disabled={envoi.enCours || inscrits === 0} onClick={demander}>
              {inscrits === 0 ? "Personne n’est inscrit" : "Envoyer à tous"}
            </button>
          </>
        )}
      </div>
    </form>
  );
}

/** Le mail tel qu'il arrive : la nappe, le pot, l'étiquette. */
function Apercu({ v, bijoux, reduction }: { v: SaisieNouvelle; bijoux: BijouAMontrer[]; reduction: Reduction | null }) {
  const paragraphes = enFrancais(v.texte).split(/\n\s*\n/).filter((p) => p.trim());
  const bouton = reduction ? "J’en profite" : v.bouton === "aucun" ? null : DESTINATIONS[v.bouton].mot;
  return (
    <div className={s.mail}>
      <div className={s.nappe} aria-hidden="true" />
      <img src="/marque/pot-decoupe.svg" alt="" width={972} height={1032} className={s.pot} />
      <div className={s.etiquette}>
        <p className={s.titre}>{enFrancais(v.sujet) || "Le titre"}</p>
        {paragraphes.length > 0 ? paragraphes.map((p, i) => <p key={i}>{p.trim()}</p>) : <p className="discret">Votre lettre s’écrit ici.</p>}
        {bijoux.length > 0 && (
          <ul>
            {bijoux.map((b) => (
              <li key={b.id}>
                {b.photo ? <img src={cheminPhoto(b.photo, 400)} alt="" /> : <span />}
                <strong>{b.nom}</strong>
                <span className="prix">{prix(b.prixCents)}</span>
              </li>
            ))}
          </ul>
        )}
        {reduction && (
          <div className={s.code}>
            <strong>{decrireRemise(reduction)}</strong>
            <code>{reduction.code}</code>
            <small>{decrireConditions(reduction)}</small>
          </div>
        )}
        {bouton && <span className={s.bouton}>{bouton}</span>}
      </div>
    </div>
  );
}
