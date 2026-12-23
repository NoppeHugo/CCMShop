"use client";

import Link from "next/link";
import { useState } from "react";
import { prix } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import { Icone } from "@/ui/icones";
import { changerPanier, changerQuantite } from "@/ui/panier";
import { Quantite } from "@/ui/Quantite";
import { usePanierCalcule } from "@/ui/usePanierCalcule";
import s from "./panier.module.css";
import { Totaux } from "./Totaux";

export function PagePanier({ cadeau }: { cadeau: number | null }) {
  const { garde, monte, panier, aJour, erreur, relire } = usePanierCalcule();

  if (!monte || (garde.articles.length > 0 && !panier && !erreur))
    return (
      <>
        <h1>Panier</h1>
        <p className={s.attente}>On rassemble vos articles…</p>
      </>
    );

  if (garde.articles.length === 0)
    return (
      <div className={s.vide}>
        <img src="/marque/pot.svg" alt="" width={972} height={1032} />
        <div>
          <h1>Votre panier est vide</h1>
          {garde.offre && (
            <p className="avis soleil">
              {garde.offre} avec le code <strong>{garde.code}</strong>. Il vous attend ici.
            </p>
          )}
          <p>Tout est encore sur les étagères.</p>
          <Link href="/boutique" className="bouton">
            Voir les colliers
          </Link>
        </div>
      </div>
    );

  return (
    <>
      <h1>Panier</h1>
      {erreur && (
        <p className="avis alerte" role="alert">
          {erreur}{" "}
          <button type="button" className="lien-simple" onClick={relire}>
            Réessayer
          </button>
        </p>
      )}
      {panier && (
        <div className={s.colonnes}>
          <div>
            <ul className={s.lignes}>
              {panier.lignes.map((l) => (
                <li key={l.cle} data-souci={l.probleme ? true : undefined}>
                  <Link href={l.lien} className={s.photo}>
                    <img src={l.photo ? cheminPhoto(l.photo, 400) : "/marque/pot.svg"} alt="" />
                  </Link>
                  <div className={s.detail}>
                    <p>
                      <Link href={l.lien} className={s.nom}>
                        {l.nom}
                      </Link>
                      {l.detail && <span className="discret">{l.detail}</span>}
                    </p>
                    {l.probleme && <p className="erreur">{l.probleme}</p>}
                    <div className={s.actions}>
                      {l.max > 1 && <Quantite valeur={l.quantite} max={l.max} changer={(n) => changerQuantite(l.cle, n)} libelle={l.nom} />}
                      {l.genre === "creation" && (
                        <Link href={l.lien} className="lien-simple" aria-label={`Changer ${l.nom}`}>
                          Changer
                        </Link>
                      )}
                      <button type="button" className="lien-simple" onClick={() => changerQuantite(l.cle, 0)} aria-label={`Enlever ${l.nom}`}>
                        Enlever
                      </button>
                    </div>
                  </div>
                  <span className={`prix ${s.montant}`}>{prix(l.prixCents * l.quantite)}</span>
                </li>
              ))}
            </ul>

            <section className={s.cadeau} aria-labelledby="cadeau">
              <h2 id="cadeau">
                <Icone nom="cadeau" taille={34} />
                C&apos;est un cadeau&nbsp;?
              </h2>
              {cadeau !== null && (
                <label className="case">
                  <input type="checkbox" checked={garde.emballage} onChange={(e) => changerPanier({ emballage: e.target.checked })} />
                  <span>
                    <strong>L&apos;emballer</strong> {cadeau > 0 ? `(${prix(cadeau)})` : "(offert)"}
                  </span>
                </label>
              )}
              <div className="champ">
                <label htmlFor="mot">Un mot à glisser dans la boîte</label>
                <textarea id="mot" className="main" maxLength={300} rows={3} value={garde.messageCadeau} placeholder="Joyeux Noël Mamie&nbsp;!" onChange={(e) => changerPanier({ messageCadeau: e.target.value })} />
                <p className="aide">Sylvie le recopie à la main. La facture, elle, part par mail.</p>
              </div>
            </section>
          </div>

          <aside className={`etiquette ${s.resume}`} aria-label="Total">
            <Jauge manque={panier.total.manqueLivraisonCents} sousTotal={panier.total.sousTotalCents - panier.total.remiseCents} />
            <Code code={panier.code} garde={garde.code} />
            <Totaux panier={panier} livraison="Livraison en Belgique" occupe={!aJour} />
            {panier.achetable ? (
              <Link href="/commander" className="bouton">
                Passer la commande
              </Link>
            ) : (
              <p className="erreur">Enlevez ce qui n&apos;est plus disponible pour continuer.</p>
            )}
            <Link href="/boutique" className={s.continuer}>
              Continuer à regarder
            </Link>
          </aside>
        </div>
      )}
    </>
  );
}

const PERLES = 10;

/** Le fil se remplit jusqu'à la livraison offerte. */
function Jauge({ manque, sousTotal }: { manque: number | null; sousTotal: number }) {
  if (manque === null) return null;
  const pleines = manque === 0 ? PERLES : Math.min(PERLES - 1, Math.floor((sousTotal / (sousTotal + manque)) * PERLES));
  return (
    <div className={s.jauge}>
      <p>{manque === 0 ? <strong>La livraison est offerte&nbsp;!</strong> : <>Encore <strong>{prix(manque)}</strong> et la livraison est offerte.</>}</p>
      <div aria-hidden="true">
        {Array.from({ length: PERLES }, (_, i) => (
          <i key={i} data-pleine={i < pleines || undefined} />
        ))}
      </div>
    </div>
  );
}

type EtatCode = NonNullable<ReturnType<typeof usePanierCalcule>["panier"]>["code"];

function Code({ code, garde }: { code: EtatCode; garde: string }) {
  const [saisie, setSaisie] = useState("");
  if (code?.ok)
    return (
      <p className={s.codeBon}>
        <span className="pastille verte">
          <Icone nom="coche" taille={18} />
          {code.libelle}
        </span>
        <span>
          Code {code.code}.{" "}
          <button type="button" className="lien-simple" onClick={() => changerPanier({ code: "", offre: "" })}>
            Enlever
          </button>
        </span>
      </p>
    );
  return (
    <form
      className={s.code}
      onSubmit={(e) => {
        e.preventDefault();
        changerPanier({ code: saisie.trim().toUpperCase(), offre: "" });
      }}
    >
      <label htmlFor="code">Un code sur votre carte&nbsp;?</label>
      <input id="code" className="saisie" value={saisie} onChange={(e) => setSaisie(e.target.value)} autoCapitalize="characters" autoComplete="off" spellCheck={false} aria-describedby="code-erreur" />
      <button className="bouton clair petit" disabled={!saisie.trim()}>
        Ajouter
      </button>
      <p id="code-erreur" className="erreur" role="alert">
        {code && !code.ok && garde ? `${code.code}\u00a0: ${code.raison}` : ""}
      </p>
    </form>
  );
}
