"use client";

import { useEffect, useId, useState } from "react";
import { garderBijou } from "@/actions/gestion/bijoux";
import type { SaisieBijou, StatutBijou } from "@/metier/bijoux";
import { Icone } from "@/ui/icones";
import { useMonte } from "@/ui/usePanierCalcule";
import { garderBrouillon, lireBrouillon } from "./brouillon";
import { Choix, Interrupteur, Texte } from "./champs";
import { Compteur } from "./Compteur";
import { Photos } from "./Photos";
import { useAction } from "./useAction";
import s from "./FicheBijou.module.css";

type Couleur = SaisieBijou["variantes"][number] & { cle: number };
export type Valeurs = Omit<SaisieBijou, "variantes" | "nouveauRayon"> & { nouveauRayon: string; variantes: Couleur[] };

type Proprietes = {
  id: number | null;
  statut: StatutBijou;
  /** Change à chaque enregistrement : un brouillon écrit sur une version plus ancienne est oublié. */
  version: string;
  depart: Valeurs;
  rayons: { id: number; nom: string }[];
  /** Ce qui a déjà été écrit ailleurs, proposé pendant la frappe. */
  deja: { matieres: string[]; dimensions: string[] };
};

/** La fiche d'un bijou. Ce qui est écrit reste dans le téléphone tant que rien n'est enregistré. */
export function FicheBijou(p: Proprietes) {
  const monte = useMonte();
  const garde = monte ? lireBrouillon<{ version: string; valeurs: Valeurs }>(cleBrouillon(p.id)) : null;
  return <Formulaire key={String(monte)} {...p} repris={garde?.version === p.version ? garde.valeurs : null} />;
}

const cleBrouillon = (id: number | null) => `bijou-${id ?? "nouveau"}`;
const NOUVEAU = "nouveau";

function Formulaire({ id, statut, version, depart, rayons, deja, repris }: Proprietes & { repris: Valeurs | null }) {
  const [initial, setInitial] = useState(repris ?? depart);
  const [v, setV] = useState(initial);
  const [enReprise, setEnReprise] = useState(Boolean(repris));
  const [autreRayon, setAutreRayon] = useState(Boolean(v.nouveauRayon));
  const [enRoute, setEnRoute] = useState(0);
  const [suivante, setSuivante] = useState(1 + Math.max(...v.variantes.map((x) => x.cle)));
  const { lancer, enCours, champs } = useAction(garderBijou, { suite: () => garderBrouillon(cleBrouillon(id), null) });
  const listes = useId();

  const poser = <C extends keyof Valeurs>(champ: C, valeur: Valeurs[C]) => setV((a) => ({ ...a, [champ]: valeur }));
  const changerCouleur = (cle: number, change: Partial<Couleur>) => setV((a) => ({ ...a, variantes: a.variantes.map((x) => (x.cle === cle ? { ...x, ...change } : x)) }));

  useEffect(() => {
    if (v !== initial) garderBrouillon(cleBrouillon(id), { version, valeurs: v });
  }, [v, initial, id, version]);

  const premiere = v.variantes[0]!;
  const enTout = v.variantes.reduce((n, x) => n + x.stock, 0);
  const plusieurs = v.variantes.length > 1 || premiere.nom !== "";
  const neuve = (): Couleur => ({ cle: suivante, id: null, nom: "", stock: 1, avant: null });
  const ajouterCouleur = () => {
    setSuivante(suivante + 1);
    poser("variantes", [...v.variantes, neuve()]);
  };
  const separer = (oui: boolean) => {
    if (oui) ajouterCouleur();
    // On rassemble : la première garde sa place, et tout le stock.
    else poser("variantes", [{ ...premiere, nom: "", stock: enTout }]);
  };

  const enregistrer = (futur?: StatutBijou) => lancer(id, { ...v, nouveauRayon: autreRayon ? v.nouveauRayon : "", variantes: v.variantes.map(({ id, nom, stock, avant }) => ({ id, nom, stock, avant })) }, futur);
  const occupe = enCours || enRoute > 0;

  return (
    <form className="g-pile" onSubmit={(e) => e.preventDefault()} noValidate>
      {enReprise && (
        <p className="avis soleil">
          Vous aviez commencé quelque chose&nbsp;: le revoici.{" "}
          <button
            type="button"
            className="lien-simple"
            onClick={() => {
              garderBrouillon(cleBrouillon(id), null);
              setInitial(depart);
              setV(depart);
              setEnReprise(false);
            }}
          >
            L&apos;oublier
          </button>
        </p>
      )}

      <section className="g-bloc pomme" aria-label="Photos">
        <Photos photos={v.photos} changer={(f) => setV((a) => ({ ...a, photos: f(a.photos) }))} occupe={setEnRoute} />
      </section>

      <section className="g-bloc">
        <Texte libelle="Son nom" valeur={v.nom} changer={(x) => poser("nom", x)} erreur={champs.nom} maxLength={80} placeholder="Coquelicot" autoComplete="off" autoCapitalize="sentences" />
        <div className={s.prix}>
          <Texte libelle="Son prix" valeur={v.prix} changer={(x) => poser("prix", x)} erreur={champs.prix} unite="€" inputMode="decimal" placeholder="34,50" autoComplete="off" />
        </div>

        <Interrupteur
          mot="Pièce unique"
          aide="Une fois vendue, elle ne revient pas."
          checked={v.pieceUnique}
          onChange={(e) => {
            const unique = e.target.checked;
            setV((a) => ({ ...a, pieceUnique: unique, variantes: unique ? [{ ...a.variantes[0]!, nom: "", stock: enTout > 0 ? 1 : 0 }] : a.variantes }));
          }}
        />
        {v.pieceUnique ? (
          <Interrupteur mot="Elle est encore là" checked={premiere.stock > 0} onChange={(e) => changerCouleur(premiere.cle, { stock: e.target.checked ? 1 : 0 })} />
        ) : (
          <>
            <Interrupteur mot="Il existe en plusieurs couleurs" aide="Chaque couleur a son propre stock." checked={plusieurs} onChange={(e) => separer(e.target.checked)} />
            {plusieurs ? (
              <fieldset>
                <legend className="legende">Les couleurs, et combien il y en a</legend>
                <ul className={s.couleurs}>
                  {v.variantes.map((x, i) => {
                    const souci = champs[`variantes.${i}.nom`];
                    return (
                      <li key={x.cle}>
                        <span className={s.rang} aria-hidden="true">
                          {i + 1}
                        </span>
                        <input
                          className="saisie"
                          value={x.nom}
                          onChange={(e) => changerCouleur(x.cle, { nom: e.target.value })}
                          placeholder={["Rouge", "Bleu nuit", "Vert pomme", "Nacre"][i % 4]}
                          aria-label={`Couleur ${i + 1}`}
                          aria-invalid={Boolean(souci) || undefined}
                          maxLength={40}
                          autoComplete="off"
                          autoCapitalize="sentences"
                        />
                        <Compteur valeur={x.stock} changer={(n) => changerCouleur(x.cle, { stock: n })} libelle={`Stock ${x.nom || `couleur ${i + 1}`}`} />
                        <button
                          type="button"
                          className={s.oter}
                          aria-label={`Enlever ${x.nom || `la couleur ${i + 1}`}`}
                          disabled={v.variantes.length === 1}
                          onClick={() =>
                            poser(
                              "variantes",
                              v.variantes.filter((y) => y.cle !== x.cle),
                            )
                          }
                        >
                          <Icone nom="poubelle" taille={22} />
                        </button>
                        {souci && <p className="erreur">{souci}</p>}
                      </li>
                    );
                  })}
                </ul>
                <button type="button" className="bouton petit clair" onClick={ajouterCouleur}>
                  <Icone nom="plus" taille={22} />
                  Une couleur de plus
                </button>
              </fieldset>
            ) : (
              <div className={s.stock}>
                <strong>Combien en avez-vous&nbsp;?</strong>
                <Compteur valeur={premiere.stock} changer={(n) => changerCouleur(premiere.cle, { stock: n })} libelle="Combien en avez-vous&nbsp;?" />
              </div>
            )}
          </>
        )}
      </section>

      <section className="g-bloc">
        <Texte
          libelle="Quelques mots sur lui"
          facultatif
          long
          valeur={v.description}
          changer={(x) => poser("description", x)}
          erreur={champs.description}
          maxLength={3000}
          aide="Deux phrases suffisent&nbsp;: ses couleurs, d'où vient l'idée, avec quoi le porter."
        />
      </section>

      <details className="g-plus" open={autreRayon}>
        <summary>
          <span>
            Plus de détails
            <span className={`discret ${s.resume}`}>Rayon, matières, longueur, poids</span>
          </span>
        </summary>
        <div className="g-pile serree">
          <Choix libelle="Rayon" valeur={autreRayon ? NOUVEAU : String(v.categorieId ?? "")} changer={(x) => (setAutreRayon(x === NOUVEAU), poser("categorieId", Number(x) || null))}>
            <option value="">Sans rayon</option>
            {rayons.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nom}
              </option>
            ))}
            <option value={NOUVEAU}>Un nouveau rayon…</option>
          </Choix>
          {autreRayon && <Texte libelle="Nom du nouveau rayon" valeur={v.nouveauRayon} changer={(x) => poser("nouveauRayon", x)} erreur={champs.nouveauRayon} maxLength={40} placeholder="Boucles d'oreilles" autoComplete="off" />}
          <Texte libelle="Matières" facultatif valeur={v.matieres} changer={(x) => poser("matieres", x)} erreur={champs.matieres} maxLength={300} placeholder="Perles de verre, coton ciré, fermoir doré" list={`${listes}m`} autoComplete="off" />
          <Texte libelle="Longueur ou taille" facultatif valeur={v.dimensions} changer={(x) => poser("dimensions", x)} erreur={champs.dimensions} maxLength={200} placeholder="45&nbsp;cm, fermoir compris" list={`${listes}d`} autoComplete="off" />
          <Texte libelle="Pour en prendre soin" facultatif long valeur={v.entretien} changer={(x) => poser("entretien", x)} erreur={champs.entretien} maxLength={600} placeholder="L'enlever avant la douche." style={{ minHeight: "4em" }} />
          <Texte libelle="Poids, bien emballé" valeur={String(v.poidsGrammes || "")} changer={(x) => poser("poidsGrammes", Number(x.replace(/\D/g, "")))} erreur={champs.poidsGrammes} unite="g" inputMode="numeric" aide="Pour choisir la bonne étiquette de colis." autoComplete="off" />
          {!v.pieceUnique && (
            <div className={s.stock}>
              <span>
                <strong>Me prévenir quand il en reste</strong>
                <span className="discret">Zéro&nbsp;: seulement quand il n&apos;y en a plus.</span>
              </span>
              <Compteur valeur={v.seuilAlerte} changer={(n) => poser("seuilAlerte", n)} libelle="Me prévenir quand il en reste" max={99} />
            </div>
          )}
          <Interrupteur mot="Le mettre en avant" aide="Il apparaît sur la page d'accueil." checked={v.vedette} onChange={(e) => poser("vedette", e.target.checked)} />
          <datalist id={`${listes}m`}>
            {deja.matieres.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          <datalist id={`${listes}d`}>
            {deja.dimensions.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </div>
      </details>

      <div className="g-barre">
        {statut === "brouillon" && (
          <button type="button" className="bouton clair" disabled={occupe} onClick={() => enregistrer("brouillon")} aria-label="Garder pour plus tard">
            Plus tard
          </button>
        )}
        <button type="button" className="bouton" disabled={occupe} aria-busy={enCours} onClick={() => enregistrer(statut === "brouillon" ? "en_ligne" : undefined)}>
          {enRoute > 0 ? "La photo part…" : statut === "brouillon" ? "Mettre en ligne" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
