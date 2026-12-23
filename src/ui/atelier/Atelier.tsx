"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { fondPour } from "@/atelier3d/dessin";
import {
  ajouter,
  basculerMiroir,
  changerLongueur,
  choisirPendentif,
  commencer,
  contexte,
  deplacer,
  dupliquer,
  empechement,
  enComposition,
  enlever,
  melanger,
  remplacer,
  repeter,
  surprise,
  type Edition,
} from "@/atelier3d/edition";
import type { Regard, Vue } from "@/atelier3d/vitrine";
import { CHUTE_CM, compter, prixComposition, problemeComposition, type Atelier as Reserve } from "@/metier/composition";
import { PARFUMS as P } from "@/outils/couleur";
import { pluriel, prix, prixExact } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import type { Composition } from "@/outils/types";
import { annoncer } from "@/ui/Bulle";
import { envoyer } from "@/ui/envoyer";
import { Icone, type NomIcone } from "@/ui/icones";
import { ajouterAuPanier, changerQuantite } from "@/ui/panier";
import { partagerLien } from "@/ui/Partager";
import { useMonte } from "@/ui/usePanierCalcule";
import s from "./atelier.module.css";
import { Bocaux, Longueurs, Pieces } from "./Etageres";
import { Fil, Metre } from "./Rang";
import { Scene, type PriseDeVue } from "./Scene";

export type Modele = { jeton: string; nom: string; prixCents: number; apercu: string | null; composition: Composition };

export type ProprietesAtelier = {
  reserve: Reserve;
  modeles: Modele[];
  /** Le collier d'où l'on part, s'il y en a un. */
  depart: Partial<Composition> | null;
  /** D'où vient ce départ : on ne ressort un brouillon que s'il vient du même endroit. */
  source: string;
  nom?: string;
  /** Jeton du collier du panier qu'on est venu changer : le nouveau prendra sa place. */
  remplace?: string;
  /** Côté gestion, le collier s'enregistre au lieu d'aller au panier. */
  gestion?: {
    mot: string;
    enregistrer: (c: Composition, nom: string) => Promise<{ ok: boolean; message: string }>;
    /** C'est la vue 3D d'un bijou de la boutique : il a déjà son nom et son prix. Sa photo sert de modèle. */
    bijou?: { photo: string | null };
  };
};

const TIROIRS = [
  { cle: "perles", mot: "Perles" },
  { cle: "pendentif", mot: "Pendentif" },
  { cle: "fil", mot: "Fil" },
  { cle: "fermoir", mot: "Fermoir" },
  { cle: "longueur", mot: "Longueur" },
  { cle: "idees", mot: "Des idées" },
] as const;
type Tiroir = (typeof TIROIRS)[number]["cle"];
/** Un fermoir fait un centimètre : la caméra va le voir de près. */
const REGARDS: Partial<Record<Tiroir, Regard>> = { pendentif: "devant", fermoir: "fermoir" };

/* ---------- Brouillon ---------- */

/** Sylvie peut composer pour la boutique et essayer l'atelier comme une cliente : deux brouillons. */
const CLES = { client: "atelier-v1", gestion: "atelier-gestion-v1" };
type Brouillon = { source: string; nom: string; miroir: boolean; composition: Composition };

function lireBrouillon(cle: string, source: string): Brouillon | null {
  try {
    const b = JSON.parse(localStorage.getItem(cle) ?? "null") as Brouillon | null;
    return b?.source === source && Array.isArray(b.composition?.perles) ? b : null;
  } catch {
    return null;
  }
}

/* ---------- Annuler, rétablir ---------- */

type Histoire = { passe: Edition[]; present: Edition; futur: Edition[] };
type Geste = { genre: "faire"; edition: Edition } | { genre: "annuler" } | { genre: "retablir" };

function histoire(h: Histoire, g: Geste): Histoire {
  if (g.genre === "faire") return { passe: [...h.passe.slice(-79), h.present], present: g.edition, futur: [] };
  if (g.genre === "annuler") {
    const avant = h.passe.at(-1);
    return avant ? { passe: h.passe.slice(0, -1), present: avant, futur: [h.present, ...h.futur] } : h;
  }
  const [apres, ...reste] = h.futur;
  return apres ? { passe: [...h.passe, h.present], present: apres, futur: reste } : h;
}

/** Tout se joue dans le navigateur : rien n'est dessiné avant qu'il ait pris la main. */
export function Atelier(p: ProprietesAtelier) {
  return useMonte() ? <Table {...p} /> : <div className={s.attente} aria-hidden="true" />;
}

function Table({ reserve, modeles, depart, source, nom: nomDepart = "", remplace, gestion }: ProprietesAtelier) {
  const ctx = useMemo(() => contexte(reserve), [reserve]);
  const cleBrouillon = gestion ? CLES.gestion : CLES.client;
  const [brouillon] = useState(() => lireBrouillon(cleBrouillon, source));
  const [repris, setRepris] = useState(Boolean(gestion && brouillon));
  const [{ passe, present: e, futur }, jouer] = useReducer(histoire, null, (): Histoire => {
    const debut = commencer(brouillon?.composition ?? depart, ctx);
    return { passe: [], present: brouillon ? { ...debut, miroir: brouillon.miroir } : debut, futur: [] };
  });
  const [choisie, setChoisie] = useState<number | null>(null);
  const [tiroir, setTiroir] = useState<Tiroir>("perles");
  const [vue, setVue] = useState<Vue>("plat");
  const [nom, setNom] = useState(brouillon?.nom ?? nomDepart);
  const [envoi, setEnvoi] = useState(false);
  const [souci, setSouci] = useState("");
  const photographe = useRef<PriseDeVue | null>(null);
  const garde = useRef<{ cle: string; jeton: string; apercu: string | null } | null>(null);

  const { parId } = ctx;
  const composition = useMemo(() => enComposition(e), [e]);
  const cles = useMemo(() => e.rang.map((p) => p.cle), [e]);
  const prises = useMemo(() => compter(composition.perles), [composition]);
  const total = prixComposition(composition, reserve, parId);
  const probleme = problemeComposition(composition, reserve, parId);
  const fond = e.rang.length > 0 ? fondPour(e.rang.flatMap((p) => parId.get(p.id)?.couleur1 ?? [])) : P.reineclaude;
  const ici = choisie !== null && choisie < e.rang.length ? choisie : null;
  const perleChoisie = ici === null ? undefined : parId.get(e.rang[ici]!.id);
  const vide = e.rang.length === 0 && e.pendentifId === null;

  // Côté gestion, regarder un collier sans y toucher ne laisse pas de brouillon.
  const aGarder = !gestion || passe.length > 0 || nom !== nomDepart;
  useEffect(() => {
    if (!aGarder) return;
    try {
      localStorage.setItem(cleBrouillon, JSON.stringify({ source, nom, miroir: e.miroir, composition } satisfies Brouillon));
    } catch {
      // Pas de mémoire disponible : le collier tient tant que la page est ouverte.
    }
  }, [aGarder, cleBrouillon, composition, e.miroir, nom, source]);

  const faire = (edition: Edition | null, refus = "") => {
    if (!edition) return refus ? annoncer(refus) : undefined;
    setSouci("");
    jouer({ genre: "faire", edition });
  };
  const faireEtDire = (r: { edition: Edition; enlevees: number } | null, refus = "") => {
    faire(r?.edition ?? null, refus);
    if (r && r.enlevees > 0) annoncer(`Ça ne tenait plus\u00a0: on a retiré ${pluriel(r.enlevees, "perle")}. «\u00a0Annuler\u00a0» les remet.`);
  };

  const prendre = (id: number) => {
    const raison = empechement(e, ctx, id, ici);
    if (raison) return annoncer(raison);
    faire(ici === null ? ajouter(e, ctx, id) : remplacer(e, ctx, ici, id));
  };
  const bouger = (sens: -1 | 1) => {
    if (ici === null) return;
    const suite = deplacer(e, ici, sens);
    if (!suite) return annoncer(e.miroir ? "En miroir, celle du milieu reste au milieu." : "Elle est déjà au bout.");
    faire(suite);
    setChoisie(ici + sens);
  };
  const doubler = () => {
    if (ici === null) return;
    const suite = dupliquer(e, ctx, ici);
    faire(suite, "Pas assez de place ou de perles pour la doubler.");
    // En miroir, une copie arrive aussi avant celle qu'on a choisie quand elle est à droite.
    if (suite) setChoisie(e.miroir && ici > e.rang.length - 1 - ici ? ici + 2 : ici + 1);
  };
  const retirer = () => {
    if (ici === null) return;
    faire(enlever(e, ici));
    setChoisie(null);
  };

  const auClavier = (ev: React.KeyboardEvent) => {
    if ((ev.target as HTMLElement).closest("input, textarea")) return;
    const commande = ev.ctrlKey || ev.metaKey;
    if (commande && ev.key.toLowerCase() === "z") {
      ev.preventDefault();
      jouer({ genre: ev.shiftKey ? "retablir" : "annuler" });
    } else if ((ev.key === "Delete" || ev.key === "Backspace") && ici !== null) {
      ev.preventDefault();
      retirer();
    } else if (ev.key === "Escape") setChoisie(null);
  };

  /** Enregistre la recette, sauf si c'est déjà fait et que rien n'a changé. */
  const garder = async () => {
    const cle = JSON.stringify([composition, nom.trim()]);
    if (garde.current?.cle === cle) return garde.current;
    const r = await envoyer<{ jeton: string; apercu: string | null }>("/api/creations", { composition, nom });
    if (!r.ok) {
      setSouci(r.erreur);
      return null;
    }
    garde.current = { cle, ...r.donnees };
    return garde.current;
  };
  const lancer = async (travail: () => Promise<void>) => {
    if (envoi) return;
    if (probleme) return setSouci(probleme);
    setSouci("");
    setEnvoi(true);
    await travail();
    setEnvoi(false);
  };

  const mettreAuPanier = async () => {
    const g = await garder();
    if (!g) return;
    if (remplace && remplace !== g.jeton) changerQuantite(`c${remplace}`, 0);
    ajouterAuPanier({ genre: "creation", jeton: g.jeton, quantite: 1 });
    annoncer({ texte: `${nom.trim() || "Votre collier"} est dans le panier.`, image: g.apercu && cheminPhoto(g.apercu, 400), lien: { href: "/panier", mot: "Voir le panier" } });
  };
  const partager = async () => {
    const g = await garder();
    if (g) await partagerLien({ titre: nom.trim() || "J’ai composé un collier", texte: "Regarde le collier que j’ai composé.", chemin: `/creation/${g.jeton}` });
  };
  const enregistrerModele = async () => {
    const r = await gestion!.enregistrer(composition, nom);
    if (!r.ok) return setSouci(r.message);
    annoncer({ texte: r.message, genre: "bien" });
    try {
      localStorage.removeItem(cleBrouillon);
    } catch {
      // Rien à oublier.
    }
  };
  const oublierBrouillon = () => {
    faire(commencer(depart, ctx));
    setNom(nomDepart);
    setChoisie(null);
    setRepris(false);
  };
  const photographier = async () => {
    const image = photographe.current?.(1400);
    const blob = image && (await new Promise<Blob | null>((fini) => image.toBlob(fini, "image/png")));
    if (!blob) return annoncer("La photo n’a pas marché. Réessayez.");
    const fichier = new File([blob], "mon-collier.png", { type: "image/png" });
    if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [fichier] })) return void navigator.share({ files: [fichier] }).catch(() => {});
    const lien = document.createElement("a");
    lien.href = URL.createObjectURL(blob);
    lien.download = fichier.name;
    lien.click();
    window.setTimeout(() => URL.revokeObjectURL(lien.href), 5000);
  };

  const parType = (type: string) => reserve.fournitures.filter((f) => f.type === type);
  const tiroirs = TIROIRS.filter((t) => (t.cle !== "pendentif" || parType("pendentif").length > 0) && (t.cle !== "idees" || modeles.length > 0));
  const ouvrir = (t: Tiroir) => {
    setTiroir(t);
    if (t !== "perles") setChoisie(null);
    // Porté, le fermoir est dans la nuque. La longueur, elle, se juge au cou.
    if (t === "fermoir") setVue("plat");
    if (t === "longueur") setVue("porte");
  };
  const changerTiroirAuClavier = (ev: React.KeyboardEvent) => {
    const pas = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
    if (!pas) return;
    ev.preventDefault();
    const suivant = tiroirs[(tiroirs.findIndex((t) => t.cle === tiroir) + pas + tiroirs.length) % tiroirs.length]!.cle;
    ouvrir(suivant);
    document.getElementById(`onglet-${suivant}`)?.focus();
  };

  return (
    <div className={s.atelier} onKeyDown={auClavier}>
      <section className={s.table} aria-label="Votre collier">
        <Scene composition={composition} cles={cles} parId={parId} choisie={ici} choisir={setChoisie} vue={vue} changerVue={setVue} regard={REGARDS[tiroir]} fond={fond} photographe={photographe}>
          {gestion?.bijou?.photo && <Temoin photo={gestion.bijou.photo} />}
          {vide && !gestion?.bijou && (
            <div className={s.depart}>
              <button type="button" className="bouton petit" onClick={() => faire(surprise(e, ctx))}>
                <Icone nom="des" />
                Surprise&nbsp;!
              </button>
              {modeles.length > 0 && (
                <button type="button" className="bouton petit clair" onClick={() => ouvrir("idees")}>
                  Partir d’une idée
                </button>
              )}
            </div>
          )}
        </Scene>
        <Fil
          edition={e}
          parId={parId}
          choisie={ici}
          choisir={(i) => {
            setChoisie(i);
            if (i !== null) setTiroir("perles");
          }}
        />
        <Metre edition={e} parId={parId} />
        {perleChoisie ? (
          <div className={s.outils} role="toolbar" aria-label={`Changer la perle ${perleChoisie.nom}`} data-choisie>
            <p>
              <strong>{perleChoisie.nom}</strong>
              Un bocal la remplace.
            </p>
            <Outil icone="gauche" mot="À gauche" onClick={() => bouger(-1)} />
            <Outil icone="droite" mot="À droite" onClick={() => bouger(1)} />
            <Outil icone="copie" mot="Doubler" onClick={doubler} />
            <Outil icone="poubelle" mot="Enlever" onClick={retirer} />
            <Outil icone="coche" mot="Fini" onClick={() => setChoisie(null)} />
          </div>
        ) : (
          <div className={s.outils} role="toolbar" aria-label="Outils">
            <Outil icone="retour" mot="Annuler" disabled={passe.length === 0} onClick={() => jouer({ genre: "annuler" })} />
            <Outil icone="avant" mot="Refaire" disabled={futur.length === 0} onClick={() => jouer({ genre: "retablir" })} />
            <Outil icone="miroir" mot="Miroir" aria-pressed={e.miroir} onClick={() => faireEtDire(basculerMiroir(e, ctx), "Pas assez de perles pareilles pour faire le miroir.")} />
            <Outil icone="repeter" mot="Répéter" disabled={e.rang.length === 0} onClick={() => faire(repeter(e, ctx), "Il n’y a plus de quoi refaire le motif en entier.")} />
            <Outil icone="melanger" mot="Mélanger" disabled={e.rang.length < 2} onClick={() => faire(melanger(e), "Il faut au moins deux perles différentes.")} />
            <Outil icone="des" mot="Surprise" onClick={() => faire(surprise(e, ctx))} />
            <Outil icone="poubelle" mot="Vider" disabled={vide} onClick={() => faire({ ...e, rang: [], pendentifId: null })} />
          </div>
        )}
      </section>

      <div className={s.meuble}>
        {repris && (
          <p className="avis soleil" style={{ marginBottom: 12 }}>
            Vous aviez commencé&nbsp;: revoici votre travail.{" "}
            <button type="button" className="lien-simple" onClick={oublierBrouillon}>
              Reprendre celui d’avant
            </button>
          </p>
        )}
        <div className={s.tiroirs} role="tablist" aria-label="Ce que vous choisissez" onKeyDown={changerTiroirAuClavier}>
          {tiroirs.map((t) => (
            <button key={t.cle} type="button" role="tab" id={`onglet-${t.cle}`} aria-controls="tiroir" aria-selected={tiroir === t.cle} tabIndex={tiroir === t.cle ? 0 : -1} onClick={() => ouvrir(t.cle)}>
              {t.mot}
            </button>
          ))}
        </div>
        <div className={s.tiroir} id="tiroir" role="tabpanel" aria-labelledby={`onglet-${tiroir}`}>
          {tiroir === "perles" && <Bocaux perles={parType("perle")} prises={prises} empechement={(id) => empechement(e, ctx, id, ici)} prendre={prendre} />}
          {tiroir === "pendentif" && (
            <Pieces nom="Pendentif" pieces={parType("pendentif")} choisie={e.pendentifId} choisir={(id) => faireEtDire(choisirPendentif(e, ctx, id))} aucun={{ mot: "Sans", choisir: () => faireEtDire(choisirPendentif(e, ctx, null)) }} />
          )}
          {tiroir === "fil" && (
            <Pieces nom="Fil" pieces={parType("fil")} choisie={e.filId} faut={e.longueurCm + CHUTE_CM} prixDe={(f) => Math.round((f.prixCents * e.longueurCm) / 100)} choisir={(filId) => faire({ ...e, filId })} />
          )}
          {tiroir === "fermoir" && <Pieces nom="Fermoir" pieces={parType("fermoir")} choisie={e.fermoirId} choisir={(fermoirId) => faire({ ...e, fermoirId })} />}
          {tiroir === "longueur" && (
            <Longueurs
              longueurs={reserve.longueurs}
              choisie={e.longueurCm}
              choisir={(cm) => {
                faireEtDire(changerLongueur(e, ctx, cm));
                setVue("porte");
              }}
            />
          )}
          {tiroir === "idees" && (
            <ul className={s.idees}>
              {modeles.map((m) => (
                <li key={m.jeton}>
                  <button
                    type="button"
                    onClick={() => {
                      faire(commencer(m.composition, ctx));
                      ouvrir("perles");
                      annoncer("Voilà. Touchez une perle du collier pour la changer.");
                    }}
                  >
                    {m.apercu && <img src={cheminPhoto(m.apercu, 400)} alt="" />}
                    <strong>{m.nom}</strong>
                    <span className="prix">{prix(m.prixCents)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={s.fin}>
          {!gestion?.bijou && (
            <>
              <div className="champ">
                <label htmlFor="nom-collier">
                  {gestion ? "Son nom" : "Donnez-lui un petit nom"} {!gestion && <span className="discret">(facultatif)</span>}
                </label>
                <input id="nom-collier" className={`main ${s.petitNom}`} value={nom} maxLength={60} autoComplete="off" onChange={(ev) => setNom(ev.target.value)} />
              </div>
              <Details e={e} reserve={reserve} parId={parId} total={total} />
            </>
          )}
          <div className={s.partages}>
            {!gestion && (
              <button type="button" className="lien-simple" onClick={() => lancer(partager)}>
                <Icone nom="partage" taille={22} />
                L’envoyer à quelqu’un
              </button>
            )}
            <button type="button" className="lien-simple" onClick={photographier}>
              <Icone nom="photo" taille={22} />
              Garder une photo
            </button>
          </div>
        </div>

        <div className={s.caisse} data-seul={gestion?.bijou ? true : undefined}>
          {souci && (
            <p className="erreur" role="alert">
              {souci}
            </p>
          )}
          {!gestion?.bijou && (
            <span className={`prix ${s.total}`} aria-live="polite">
              {prix(total)}
            </span>
          )}
          <button type="button" className="bouton" aria-busy={envoi} onClick={() => lancer(gestion ? enregistrerModele : mettreAuPanier)}>
            {gestion ? (
              gestion.mot
            ) : (
              <>
                <Icone nom="panier" />
                {remplace ? "Changer dans le panier" : "Au panier"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/** La photo du vrai collier, dans un coin de la table. On la touche pour la voir en grand. */
function Temoin({ photo }: { photo: string }) {
  const [grand, setGrand] = useState(false);
  return (
    <button type="button" className={s.temoin} aria-pressed={grand} onClick={() => setGrand(!grand)} aria-label={grand ? "Ranger la photo dans le coin" : "Voir la photo en grand"}>
      <img src={cheminPhoto(photo, grand ? 800 : 400)} alt="Le vrai collier" />
    </button>
  );
}

function Outil({ icone, mot, ...reste }: { icone: NomIcone; mot: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={s.outil} {...reste}>
      <Icone nom={icone} taille={22} />
      {mot}
    </button>
  );
}

/** D'où vient le prix, ligne par ligne. */
function Details({ e, reserve, parId, total }: { e: Edition; reserve: Reserve; parId: Map<number, Reserve["fournitures"][number]>; total: number }) {
  const cents = (id: number | null) => (id ? (parId.get(id)?.prixCents ?? 0) : 0);
  const perles = e.rang.reduce((t, p) => t + cents(p.id), 0);
  const fil = Math.round((cents(e.filId) * e.longueurCm) / 100);
  const lignes: [string, number][] = [
    ["Le montage, à la main", reserve.mainOeuvreCents],
    [pluriel(e.rang.length, "perle"), perles],
    ...(e.pendentifId ? ([["Le pendentif", cents(e.pendentifId)]] as [string, number][]) : []),
    [`${e.longueurCm}\u00a0cm de fil`, fil],
    ["Le fermoir", cents(e.fermoirId)],
  ];
  const arrondi = total - lignes.reduce((t, [, c]) => t + c, 0);
  return (
    <details className={s.details}>
      <summary>Ce que ça coûte</summary>
      <dl>
        {[...lignes, ...(arrondi ? ([["Arrondi", arrondi]] as [string, number][]) : [])].map(([mot, c]) => (
          <div key={mot}>
            <dt>{mot}</dt>
            <dd>{prixExact(c)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
