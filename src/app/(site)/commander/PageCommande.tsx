"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import type { ModeLivraison, Panier, Pays } from "@/metier/panier";
import { separerNumero } from "@/outils/adresse";
import { NOMS_PAYS, prix } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import type { PointRelais } from "@/outils/types";
import { envoyer } from "@/ui/envoyer";
import { Icone } from "@/ui/icones";
import { changerPanier, lirePanier } from "@/ui/panier";
import { useMonte, usePanierCalcule } from "@/ui/usePanierCalcule";
import { Totaux } from "../panier/Totaux";
import s from "./commander.module.css";

export type PaysLivre = { code: Pays; modes: { mode: ModeLivraison; cents: number }[] };
type Options = { pays: PaysLivre[]; retraitTexte: string; vacances: string; ouverte: boolean; abandon: boolean };

const TEXTES = ["prenom", "nom", "email", "telephone", "destinataire", "rue", "numero", "boite", "codePostal", "ville", "note"] as const;
type Texte = (typeof TEXTES)[number];
type Saisie = Record<Texte, string> & { pays: Pays; mode: ModeLivraison; ailleurs: boolean; relais: PointRelais | null };

const CLE = "commande-v1";
const NOMS_MODES: Record<ModeLivraison, string> = { domicile: "À domicile", relais: "En point relais", retrait: "À l’atelier" };

/** Ce qui a déjà été tapé revient si la personne recharge la page ou revient du paiement. */
function lireSaisie(pays: PaysLivre[]): Saisie {
  let garde: Partial<Saisie> = {};
  try {
    garde = JSON.parse(sessionStorage.getItem(CLE) ?? "{}") as Partial<Saisie>;
  } catch {
    // Saisie illisible : on repart d'un formulaire vide.
  }
  const p = pays.find((x) => x.code === garde.pays) ?? pays[0]!;
  return {
    ...(Object.fromEntries(TEXTES.map((c) => [c, typeof garde[c] === "string" ? garde[c] : ""])) as Record<Texte, string>),
    pays: p.code,
    mode: p.modes.find((m) => m.mode === garde.mode)?.mode ?? p.modes[0]?.mode ?? "domicile",
    ailleurs: garde.ailleurs === true,
    relais: p.code === garde.pays && garde.relais?.id ? garde.relais : null,
  };
}

export function PageCommande(options: Options) {
  const monte = useMonte();
  if (!monte) return <h1>Commander</h1>;
  return <Formulaire {...options} />;
}

function Formulaire({ pays, retraitTexte, vacances, ouverte, abandon }: Options) {
  const [f, setF] = useState(() => lireSaisie(pays));
  const [conditions, setConditions] = useState(false);
  const [nouvelles, setNouvelles] = useState(false);
  const [souci, setSouci] = useState<{ erreur: string; champs: Record<string, string> } | null>(null);
  const [essais, setEssais] = useState(0);
  const [envoi, setEnvoi] = useState(false);
  const formulaire = useRef<HTMLFormElement>(null);
  const { garde, panier, aJour, erreur, relire } = usePanierCalcule({ mode: f.mode, pays: f.pays });

  /** Le rouge s'en va dès qu'on corrige, sans attendre le prochain envoi. */
  const oublierErreurs = (noms: string[]) => {
    if (!souci || !noms.some((n) => souci.champs[n] ?? souci.champs[`adresse.${n}`])) return;
    const reste = Object.fromEntries(Object.entries(souci.champs).filter(([c]) => !noms.includes(c.replace("adresse.", ""))));
    setSouci(Object.keys(reste).length > 0 ? { ...souci, champs: reste } : null);
  };

  const changer = (valeurs: Partial<Saisie>) => {
    // Une autre ville ou un autre pays : le point relais d'avant n'est plus le bon.
    const demenage = (valeurs.codePostal ?? f.codePostal) !== f.codePostal || (valeurs.pays ?? f.pays) !== f.pays;
    const suite = { ...f, ...(demenage ? { relais: null } : {}), ...valeurs };
    setF(suite);
    oublierErreurs(Object.keys(valeurs));
    try {
      sessionStorage.setItem(CLE, JSON.stringify(suite));
    } catch {
      // Pas de mémoire disponible : la saisie tient tant que la page est ouverte.
    }
  };

  useEffect(() => {
    if (essais > 0) formulaire.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [essais]);

  useEffect(() => {
    // « Retour » depuis Stripe peut réafficher cette page telle qu'on l'a quittée : on la recharge.
    const revenir = (e: PageTransitionEvent) => e.persisted && window.location.reload();
    window.addEventListener("pageshow", revenir);
    return () => window.removeEventListener("pageshow", revenir);
  }, []);

  if (garde.articles.length === 0)
    return (
      <div className={s.vide}>
        <h1>Commander</h1>
        <p>Votre panier est vide pour le moment.</p>
        <Link href="/boutique" className="bouton">
          Voir les colliers
        </Link>
      </div>
    );

  const ici = pays.find((p) => p.code === f.pays) ?? pays[0]!;
  const champs = souci?.champs ?? {};
  const champ = (nom: Texte, libelle: string, reste: Partial<ProprietesChamp> = {}) => (
    <Champ libelle={libelle} valeur={f[nom]} changer={(v) => changer({ [nom]: v })} erreur={champs[nom] ?? champs[`adresse.${nom}`]} {...reste} />
  );

  const commander = async (e: React.FormEvent) => {
    e.preventDefault();
    if (envoi) return;
    setEnvoi(true);
    setSouci(null);
    const p = lirePanier();
    const r = await envoyer<{ jeton: string; url: string }>("/api/commander", {
      articles: p.articles,
      prenom: f.prenom,
      nom: f.nom,
      email: f.email,
      telephone: f.telephone,
      mode: f.mode,
      adresse:
        f.mode === "retrait"
          ? null
          : { destinataire: f.mode === "domicile" && f.ailleurs ? f.destinataire : undefined, rue: f.rue, numero: f.numero, boite: f.boite || undefined, codePostal: f.codePostal, ville: f.ville, pays: f.pays },
      relais: f.mode === "relais" ? f.relais : null,
      code: p.code || undefined,
      emballage: p.emballage,
      messageCadeau: p.messageCadeau,
      note: f.note,
      conditions,
      nouvelles,
    });
    if (r.ok) {
      changerPanier({ enAttente: r.donnees.jeton });
      // On quitte le site vers la page de paiement : le bouton reste enfoncé jusque-là.
      window.location.assign(r.donnees.url);
      return;
    }
    setSouci({ erreur: r.erreur, champs: r.champs ?? {} });
    setEssais((n) => n + 1);
    setEnvoi(false);
    if (r.statut === 409) relire();
  };

  return (
    <>
      <h1>Commander</h1>
      {abandon && !souci && <p className={`avis soleil ${s.avis}`}>Le paiement n’a pas été fait. Rien n’a été débité, et votre panier est intact.</p>}
      {vacances && <p className={`avis soleil ${s.avis}`}>{vacances}</p>}
      <form ref={formulaire} className={s.colonnes} onSubmit={commander} noValidate>
        <div className={s.parties}>
          <fieldset>
            <legend className="titre">Vous</legend>
            <div className="rangee deux">
              {champ("prenom", "Prénom", { autoComplete: "given-name" })}
              {champ("nom", "Nom", { autoComplete: "family-name" })}
            </div>
            <div className="rangee deux">
              {champ("email", "Adresse mail", { type: "email", autoComplete: "email", aide: "Pour la confirmation et la facture." })}
              {champ("telephone", "Téléphone", { type: "tel", autoComplete: "tel", facultatif: true, aide: "Si le livreur vous cherche." })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="titre">La livraison</legend>
            {pays.length > 1 && (
              <div className={`champ ${s.pays}`}>
                <label htmlFor="pays">Pays</label>
                <select
                  id="pays"
                  value={f.pays}
                  autoComplete="country"
                  onChange={(e) => {
                    const code = e.target.value as Pays;
                    const modes = pays.find((p) => p.code === code)!.modes;
                    changer({ pays: code, mode: modes.some((m) => m.mode === f.mode) ? f.mode : (modes[0]?.mode ?? "domicile") });
                  }}
                >
                  {pays.map((p) => (
                    <option key={p.code} value={p.code}>
                      {NOMS_PAYS[p.code]}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className={s.modes} role="radiogroup" aria-label="Mode de livraison">
              {ici.modes.map(({ mode, cents }) => (
                <label key={mode} className="choix">
                  <input type="radio" name="mode" checked={f.mode === mode} onChange={() => changer({ mode })} />
                  <span>
                    <strong>{NOMS_MODES[mode]}</strong>
                    {mode === "retrait" && <span className={s.precision}>{retraitTexte}</span>}
                  </span>
                  <span className="prix">{cents === 0 || (f.mode === mode && aJour && panier?.total.livraisonCents === 0) ? "Offert" : prix(cents)}</span>
                </label>
              ))}
            </div>
            {champs.mode && <p className="erreur">{champs.mode}</p>}

            {f.mode !== "retrait" && (
              <>
                {f.mode === "domicile" && (
                  <label className="case">
                    <input type="checkbox" checked={f.ailleurs} onChange={(e) => changer({ ailleurs: e.target.checked })} />
                    <span>
                      <strong>C’est un cadeau, envoyez-le directement chez la personne.</strong> Aucun prix n’est dans le colis.
                    </span>
                  </label>
                )}
                {f.mode === "domicile" && f.ailleurs && champ("destinataire", "Son nom, pour la boîte aux lettres", { autoComplete: "off" })}
                <div className="rangee rue">
                  {champ("rue", f.mode === "relais" ? "Votre rue" : "Rue", {
                    autoComplete: "address-line1",
                    quitter: () => {
                      // Le téléphone remplit souvent « Rue Haute 8 » d'un bloc : on range le numéro à sa place.
                      if (f.numero) return;
                      const { rue, numero } = separerNumero(f.rue);
                      if (numero) changer({ rue, numero });
                    },
                  })}
                  {champ("numero", "Numéro", { autoComplete: "off" })}
                  {champ("boite", "Boîte", { autoComplete: "off", facultatif: true })}
                </div>
                <div className="rangee ville">
                  {champ("codePostal", "Code postal", { autoComplete: "postal-code", inputMode: "numeric" })}
                  {champ("ville", "Ville", { autoComplete: "address-level2" })}
                </div>
              </>
            )}
            {f.mode === "relais" && <ChoixRelais pays={f.pays} codePostal={f.codePostal} ville={f.ville} choisi={f.relais} choisir={(relais) => changer({ relais })} erreur={champs.relais} />}
          </fieldset>

          <fieldset>
            <legend className="titre">Un mot pour Sylvie</legend>
            <div className="champ">
              <label htmlFor="note">
                Une précision, une demande <span className="discret">(facultatif)</span>
              </label>
              <textarea id="note" value={f.note} maxLength={500} rows={2} onChange={(e) => changer({ note: e.target.value })} />
            </div>
          </fieldset>
        </div>

        <aside className={`etiquette ${s.resume}`} aria-label="Votre commande">
          {panier ? (
            <>
              <Articles panier={panier} />
              <Totaux panier={panier} livraison={f.mode === "retrait" ? "Retrait à l’atelier" : `Livraison ${f.mode === "relais" ? "en point relais" : "à domicile"}`} occupe={!aJour} />
              {panier.code && !panier.code.ok && (
                <p className="erreur">
                  {panier.code.raison}{" "}
                  <button type="button" className="lien-simple" onClick={() => changerPanier({ code: "", offre: "" })}>
                    Continuer sans ce code
                  </button>
                </p>
              )}
              {!panier.achetable && (
                <p className="erreur">
                  Un article n’est plus disponible. <Link href="/panier">Voir le panier</Link>
                </p>
              )}
            </>
          ) : (
            <p>{erreur || "On rassemble vos articles…"}</p>
          )}

          <label className="case">
            <input type="checkbox" checked={conditions} onChange={(e) => {
                setConditions(e.target.checked);
                oublierErreurs(["conditions"]);
              }} aria-invalid={Boolean(champs.conditions) || undefined} />
            <span>
              J’accepte les <Link href="/conditions" target="_blank">conditions de vente</Link>.
            </span>
          </label>
          {champs.conditions && <p className="erreur">{champs.conditions}</p>}
          <label className="case">
            <input type="checkbox" checked={nouvelles} onChange={(e) => setNouvelles(e.target.checked)} />
            <span>Écrivez-moi quand il y a de nouveaux colliers.</span>
          </label>

          {souci && (
            <p className="erreur" role="alert">
              {souci.erreur}
            </p>
          )}
          <button className="bouton" aria-busy={envoi} disabled={!ouverte || !panier?.achetable}>
            Commander et payer {panier && aJour ? prix(panier.total.totalCents) : ""}
          </button>
          <p className={s.sur}>
            {ouverte ? (
              <>
                <Icone nom="cle" taille={20} />
                Bancontact ou carte, sur la page sécurisée de Stripe.
              </>
            ) : (
              "La boutique n’encaisse pas encore. Revenez très vite."
            )}
          </p>
        </aside>
      </form>
    </>
  );
}

function Articles({ panier }: { panier: Panier }) {
  return (
    <ul className={s.articles}>
      {panier.lignes.map((l) => (
        <li key={l.cle}>
          <img src={l.photo ? cheminPhoto(l.photo, 400) : "/marque/pot.svg"} alt="" />
          <span>
            <strong>{l.nom}</strong>
            {l.detail && <span className="discret"> {l.detail}</span>}
            {l.quantite > 1 && <>&nbsp;×&nbsp;{l.quantite}</>}
          </span>
        </li>
      ))}
    </ul>
  );
}

type ProprietesChamp = {
  libelle: string;
  valeur: string;
  changer: (v: string) => void;
  erreur?: string;
  aide?: string;
  facultatif?: boolean;
  quitter?: () => void;
} & Pick<React.InputHTMLAttributes<HTMLInputElement>, "type" | "autoComplete" | "inputMode">;

function Champ({ libelle, valeur, changer, erreur, aide, facultatif, quitter, ...reste }: ProprietesChamp) {
  const id = useId();
  return (
    <div className="champ">
      <label htmlFor={id}>
        {libelle}
        {facultatif && <span className="discret"> (facultatif)</span>}
      </label>
      <input id={id} value={valeur} onChange={(e) => changer(e.target.value)} onBlur={quitter} aria-invalid={Boolean(erreur) || undefined} aria-describedby={erreur ? `${id}-e` : aide ? `${id}-a` : undefined} {...reste} />
      {erreur ? (
        <p className="erreur" id={`${id}-e`}>
          {erreur}
        </p>
      ) : (
        aide && (
          <p className="aide" id={`${id}-a`}>
            {aide}
          </p>
        )
      )}
    </div>
  );
}

function ChoixRelais({ pays, codePostal, ville, choisi, choisir, erreur }: { pays: Pays; codePostal: string; ville: string; choisi: PointRelais | null; choisir: (r: PointRelais | null) => void; erreur?: string }) {
  const complet = (pays === "FR" ? /^\d{5}$/ : /^\d{4}/).test(codePostal.trim());
  const cle = complet ? new URLSearchParams({ pays, codePostal: codePostal.trim(), ville: ville.trim() }).toString() : "";
  const [lu, setLu] = useState<{ cle: string; liste: PointRelais[]; erreur: string } | null>(null);
  /** Celui qu'on avait choisi n'est plus proposé : mieux vaut redemander que d'envoyer le colis ailleurs. */
  const comparer = useEffectEvent((liste: PointRelais[]) => {
    if (choisi && !liste.some((r) => r.id === choisi.id)) choisir(null);
  });

  useEffect(() => {
    if (!cle) return;
    const arret = new AbortController();
    const minuterie = window.setTimeout(async () => {
      const r = await envoyer<{ relais: PointRelais[] }>(`/api/relais?${cle}`, undefined, arret.signal);
      if (arret.signal.aborted) return;
      setLu({ cle, liste: r.ok ? r.donnees.relais : [], erreur: r.ok ? "" : r.erreur });
      if (r.ok) comparer(r.donnees.relais);
    }, 450);
    return () => {
      window.clearTimeout(minuterie);
      arret.abort();
    };
  }, [cle]);

  if (!complet) return <p className="avis soleil">Tapez votre code postal&nbsp;: les points relais les plus proches s’affichent ici.</p>;
  if (lu?.cle !== cle) return <p className="discret">On cherche les points relais autour de chez vous…</p>;
  return (
    <div className={s.relais} role="radiogroup" aria-label="Point relais" aria-invalid={Boolean(erreur) || undefined} tabIndex={erreur ? -1 : undefined}>
      {erreur && <p className="erreur">{erreur}</p>}
      {lu.erreur && <p className="erreur">{lu.erreur}</p>}
      {!lu.erreur && lu.liste.length === 0 && <p>Aucun point relais près d’ici. Choisissez la livraison à domicile.</p>}
      {lu.liste.map((r) => (
        <label key={r.id} className="choix">
          <input type="radio" name="relais" checked={choisi?.id === r.id} onChange={() => choisir(r)} />
          <span>
            <strong>{r.nom}</strong>
            <span className={s.precision}>
              {r.rue} {r.numero}, {r.codePostal} {r.ville}
            </span>
          </span>
        </label>
      ))}
    </div>
  );
}
