"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { garderPerle } from "@/actions/gestion/perles";
import type { Apparence } from "@/atelier3d/dessin";
import type { Motif, TypeFourniture } from "@/metier/composition";
import type { SaisieFourniture } from "@/metier/fournitures";
import { COULEURS } from "@/outils/couleur";
import { pluriel } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import { annoncer } from "@/ui/Bulle";
import { Icone } from "@/ui/icones";
import { useMonte } from "@/ui/usePanierCalcule";
import { ApercuPiece } from "./ApercuPiece";
import { garderBrouillon, lireBrouillon } from "./brouillon";
import { Interrupteur, Texte } from "./champs";
import { Compteur } from "./Compteur";
import { DessinPerle } from "./DessinPerle";
import { envoyerPhoto } from "./envoiPhoto";
import { FORMATS } from "./Photos";
import { FINITIONS, FORMES_DE, longueurUsuelle, METAUX, MOTIFS, nomPropose, TYPES } from "./pieces";
import { Recadrage } from "./Recadrage";
import { useAction } from "./useAction";
import photos from "./Photos.module.css";
import s from "./FichePerle.module.css";

/** Ce qu'on écrit : les mesures et le prix restent du texte tant qu'on tape. */
export type ValeursPiece = Omit<SaisieFourniture, "type" | "tailleMm" | "longueurMm"> & {
  taille: string;
  /** Vide : la longueur qui va de soi pour cette forme. */
  longueur: string;
};

type Proprietes = {
  id: number | null;
  type: TypeFourniture;
  version: string;
  depart: ValeursPiece;
  familles: string[];
};

const TAILLES: Record<TypeFourniture, string[]> = { perle: ["4", "6", "8", "10", "12", "14", "16"], fil: ["0,5", "0,8", "1", "1,5", "2", "3"], fermoir: [], pendentif: ["18", "22", "26", "30", "36"] };
const mm = (v: string) => Number(v.trim().replace(",", "."));
const cleBrouillon = (id: number | null, type: string) => `piece-${id ?? type}`;

/** La fiche d'une perle, d'un fil, d'un fermoir ou d'un pendentif, avec son aperçu en trois dimensions. */
export function FichePerle(p: Proprietes) {
  const monte = useMonte();
  const garde = monte ? lireBrouillon<{ version: string; valeurs: ValeursPiece }>(cleBrouillon(p.id, p.type)) : null;
  return <Formulaire key={String(monte)} {...p} repris={garde?.version === p.version ? garde.valeurs : null} />;
}

type Envoi = { url: string; image: Blob; etat: "part" | "rate"; erreur?: string };

function Formulaire({ id, type, version, depart, familles, repris }: Proprietes & { repris: ValeursPiece | null }) {
  const [initial, setInitial] = useState(repris ?? depart);
  const [v, setV] = useState(initial);
  const [source, setSource] = useState<Blob | null>(null);
  const [envoi, setEnvoi] = useState<Envoi | null>(null);
  const [vues, setVues] = useState<string[]>([]);
  /** Les perles encodées à la suite, sans quitter la page. */
  const [faites, setFaites] = useState<(Apparence & { cle: number; photo: string | null })[]>([]);
  const haut = useRef<HTMLFormElement>(null);
  const ids = useId();
  const genre = TYPES.find((t) => t.cle === type)!;

  const poser = <C extends keyof ValeursPiece>(champ: C, valeur: ValeursPiece[C]) => setV((a) => ({ ...a, [champ]: valeur }));
  useEffect(() => {
    if (v !== initial) garderBrouillon(cleBrouillon(id, type), { version, valeurs: v });
  }, [v, initial, id, type, version]);

  const tailleMm = mm(v.taille) || 0;
  const usuelle = longueurUsuelle(type, v.forme, tailleMm || 8);
  const piece: Apparence = useMemo(
    () => ({ type, forme: v.forme, finition: v.finition, motif: v.motif, couleur1: v.couleur1, couleur2: v.couleur2, couleur3: v.couleur3, tailleMm: Math.min(80, tailleMm || 8), longueurMm: Math.min(80, v.longueur ? mm(v.longueur) || usuelle : usuelle) }),
    [type, v.forme, v.finition, v.motif, v.couleur1, v.couleur2, v.couleur3, v.longueur, tailleMm, usuelle],
  );
  const image = envoi?.url ?? (v.photo ? cheminPhoto(v.photo, 800) : null);
  const vignette = { ...piece, photo: v.photo };
  const propose = nomPropose(piece, tailleMm || 8);

  const { lancer, enCours, champs } = useAction(garderPerle, {
    suite: () => {
      garderBrouillon(cleBrouillon(id, type), null);
      if (id !== null) return;
      // La suivante lui ressemble souvent : on garde la forme, la taille, le prix. Le reste est à refaire.
      annoncer({ texte: `${v.nom.trim() || propose} est sur l'étagère.`, genre: "bien" });
      setFaites((avant) => [...avant, { ...vignette, cle: avant.length }]);
      const suivante: ValeursPiece = { ...v, nom: "", photo: null, motif: v.motif === "photo" ? "uni" : v.motif, stock: depart.stock };
      setInitial(suivante);
      setV(suivante);
      setEnvoi(null);
      setVues([]);
      haut.current?.scrollIntoView({ block: "start" });
    },
  });

  const envoyer = async (blob: Blob, url: string) => {
    setEnvoi({ url, image: blob, etat: "part" });
    const r = await envoyerPhoto(blob);
    if (r.ok) {
      poser("photo", r.photo.fichier);
      setEnvoi(null);
      URL.revokeObjectURL(url);
    } else setEnvoi({ url, image: blob, etat: "rate", erreur: r.erreur });
  };
  const cadree = (blob: Blob, couleurs: string[]) => {
    setSource(null);
    setVues(couleurs);
    setV((a) => ({
      ...a,
      couleur1: couleurs[0]!,
      couleur2: couleurs[1] ?? a.couleur2,
      couleur3: couleurs[2] ?? a.couleur3,
      // Plusieurs couleurs : aucun dessin ne vaudra la vraie perle. Une seule : le dessin prend mieux la lumière.
      motif: couleurs.length > 1 ? "photo" : a.motif === "photo" ? "uni" : a.motif,
    }));
    void envoyer(blob, URL.createObjectURL(blob));
  };

  const enregistrer = () => {
    const { taille: _t, longueur: _l, ...reste } = v;
    lancer(id, { ...reste, type, nom: v.nom.trim() || propose, tailleMm: type === "fermoir" ? 12 : mm(v.taille), longueurMm: v.longueur && type === "perle" ? mm(v.longueur) : usuelle });
  };

  const formes = FORMES_DE[type];
  const metallique = v.finition === "metal" || type === "fermoir" || (type === "fil" && v.forme !== "cordon");
  const teintes = metallique ? METAUX : COULEURS;
  const motifs: { cle: Motif; nom: string; couleurs: number }[] = [...(image ? [{ cle: "photo" as const, nom: "Sa vraie photo", couleurs: 1 }] : []), ...MOTIFS];
  const nombreCouleurs = v.finition === "bois" && v.motif !== "photo" ? 1 : (motifs.find((m) => m.cle === v.motif)?.couleurs ?? 1);
  const decorable = type === "perle" || type === "pendentif";
  const auMetre = type === "fil";
  const part = envoi?.etat === "part";

  return (
    <form className={s.fiche} onSubmit={(e) => e.preventDefault()} noValidate ref={haut} data-cadre={source ? true : undefined}>
      <ApercuPiece piece={piece} photo={v.motif === "photo" ? image : null} />

      <div className="g-pile">
        {faites.length > 0 && (
          <div className={s.enfilees} role="status">
            <strong>{pluriel(faites.length, "pièce encodée", "pièces encodées")}. À la suivante&nbsp;!</strong>
            <ul aria-hidden="true">
              {faites.slice(-14).map((f) => (
                <li key={f.cle}>
                  <DessinPerle f={f} cle={`${ids}f${f.cle}`} />
                </li>
              ))}
            </ul>
          </div>
        )}
        {repris && initial === repris && (
          <p className="avis soleil">
            Vous aviez commencé quelque chose&nbsp;: le revoici.{" "}
            <button
              type="button"
              className="lien-simple"
              onClick={() => {
                garderBrouillon(cleBrouillon(id, type), null);
                setInitial(depart);
                setV(depart);
              }}
            >
              L&apos;oublier
            </button>
          </p>
        )}

        {decorable && (
          <section className="g-bloc pomme" aria-label="Sa photo">
            {source ? (
              <Recadrage source={source} fini={cadree} annuler={() => setSource(null)} />
            ) : (
              <>
                {image && (
                  <div className={s.sienne}>
                    <img src={image} alt="La photo de la perle" data-part={part || undefined} />
                    <div>
                      <strong>{part ? "La photo part…" : envoi ? "La photo n'est pas partie" : "Sa photo est prête"}</strong>
                      {envoi?.etat === "rate" ? (
                        <>
                          <p className="erreur">{envoi.erreur}</p>
                          <button type="button" className="bouton petit" onClick={() => void envoyer(envoi.image, envoi.url)}>
                            Réessayer
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="lien-simple"
                          disabled={part}
                          onClick={() => setV((a) => ({ ...a, photo: null, motif: a.motif === "photo" ? "uni" : a.motif }))}
                        >
                          L&apos;enlever
                        </button>
                      )}
                    </div>
                  </div>
                )}
                <div className={photos.ajouts}>
                  <label className={`${photos.ajout} ${photos.appareil}`}>
                    <Icone nom="photo" taille={34} />
                    {image ? "La reprendre" : "La photographier"}
                    <input type="file" accept={FORMATS} capture="environment" onChange={(e) => (setSource(e.target.files?.[0] ?? null), (e.target.value = ""))} />
                  </label>
                  <label className={photos.ajout}>
                    <Icone nom="plus" taille={34} />
                    Choisir une photo
                    <input type="file" accept={FORMATS} onChange={(e) => (setSource(e.target.files?.[0] ?? null), (e.target.value = ""))} />
                  </label>
                </div>
                {!image && <p className="discret">{type === "perle" ? "Une perle" : "Un pendentif"} à la fois, sur une feuille blanche, près d&apos;une fenêtre. De tout près, sans flash. On trouvera sa couleur dessus.</p>}
              </>
            )}
          </section>
        )}

        <section className="g-bloc">
          <Texte libelle="Son nom" valeur={v.nom} changer={(x) => poser("nom", x)} erreur={champs.nom} maxLength={60} placeholder={propose} autoComplete="off" autoCapitalize="sentences" aide={v.nom ? undefined : `Sans rien écrire, ce sera «\u00a0${propose}\u00a0».`} />
          <div className={s.duo}>
            <Texte libelle={auMetre ? "Prix du mètre" : "Prix de la pièce"} valeur={v.prix} changer={(x) => poser("prix", x)} erreur={champs.prix} unite="€" inputMode="decimal" placeholder={auMetre ? "2,20" : "0,80"} autoComplete="off" />
            <div className={s.stock}>
              <strong>{auMetre ? "Combien de mètres\u00a0?" : "Combien en avez-vous\u00a0?"}</strong>
              <Compteur valeur={auMetre ? v.stock / 100 : v.stock} decimales={auMetre} unite={auMetre ? "m" : undefined} max={auMetre ? 9999 : 99_999} changer={(n) => poser("stock", auMetre ? Math.round(n * 100) : n)} libelle="Combien en avez-vous&nbsp;?" />
            </div>
          </div>
        </section>

        <section className="g-bloc">
          <Cases titre="Sa forme" nom={`${ids}forme`} choix={formes} choisi={v.forme} choisir={(forme) => setV((a) => ({ ...a, forme, longueur: "" }))} dessin={(forme) => ({ ...vignette, motif: "uni", forme, longueurMm: longueurUsuelle(type, forme, piece.tailleMm) })} cle={`${ids}a`} />
          {TAILLES[type].length > 0 && (
            <fieldset>
              <legend className="legende">{auMetre ? "Son épaisseur" : type === "pendentif" ? "Sa hauteur" : "Sa taille, en hauteur"}</legend>
              <div className={s.tailles}>
                {TAILLES[type].map((x) => (
                  <button key={x} type="button" aria-pressed={v.taille === x} onClick={() => poser("taille", x)}>
                    {x}
                  </button>
                ))}
                <span className="g-unite">
                  <input className="saisie" value={v.taille} onChange={(e) => poser("taille", e.target.value)} inputMode="decimal" autoComplete="off" aria-label="Taille en millimètres" aria-invalid={Boolean(champs.tailleMm) || undefined} maxLength={5} />
                  <span>mm</span>
                </span>
              </div>
              {champs.tailleMm && <p className="erreur">{champs.tailleMm}</p>}
            </fieldset>
          )}
        </section>

        <section className="g-bloc">
          <fieldset>
            <legend className="legende">{nombreCouleurs > 1 ? "Ses couleurs" : "Sa couleur"}</legend>
            <div className={s.puits}>
              {([1, 2, 3] as const).slice(0, nombreCouleurs).map((n) => (
                <label key={n} style={{ backgroundColor: v[`couleur${n}`] }}>
                  <input type="color" value={v[`couleur${n}`].toLowerCase()} onChange={(e) => poser(`couleur${n}`, e.target.value.toUpperCase())} />
                  <span className="lecteur-seul">Couleur {n}</span>
                </label>
              ))}
              {nombreCouleurs > 1 && (
                <button type="button" className="bouton petit clair" onClick={() => setV((a) => ({ ...a, couleur1: a.couleur2, couleur2: a.couleur1 }))}>
                  <Icone nom="repeter" taille={22} />
                  Échanger
                </button>
              )}
            </div>
            <ul className={s.teintes} aria-label="Couleurs toutes prêtes">
              {vues.map((c) => (
                <li key={c}>
                  <button type="button" style={{ backgroundColor: c }} title="Vue sur la photo" aria-label="Couleur vue sur la photo" aria-pressed={v.couleur1 === c} onClick={() => poser("couleur1", c)} />
                </li>
              ))}
              {teintes.map((c) => (
                <li key={c.montre}>
                  <button type="button" style={{ backgroundColor: c.montre }} title={c.nom} aria-label={c.nom} aria-pressed={v.couleur1.toUpperCase() === c.montre} onClick={() => poser("couleur1", c.montre)} />
                </li>
              ))}
            </ul>
          </fieldset>
          {decorable && <Cases titre="Sa matière" nom={`${ids}mat`} choix={FINITIONS} choisi={v.finition} choisir={(x) => poser("finition", x)} dessin={(finition) => ({ ...vignette, motif: "uni", finition })} cle={`${ids}b`} />}
          {type === "fil" && v.forme === "cordon" && <Interrupteur mot="Il brille" aide="Satin, soie, cuir verni." checked={v.finition !== "mat"} onChange={(e) => poser("finition", e.target.checked ? "satine" : "mat")} />}
          {decorable && (v.finition !== "bois" || image) && (
            <Cases titre="Son motif" nom={`${ids}motif`} choix={motifs} choisi={v.motif} choisir={(x) => poser("motif", x)} dessin={(motif) => ({ ...vignette, motif, photo: null })} image={(motif) => (motif === "photo" ? image : null)} cle={`${ids}c`} />
          )}
        </section>

        <details className="g-plus">
          <summary>
            <span>
              Plus de détails
              <span className={`discret ${s.resume}`}>{type === "perle" ? "Étagère, place sur le fil, alerte" : "Alerte, mise de côté"}</span>
            </span>
          </summary>
          <div className="g-pile serree">
            {type === "perle" && (
              <>
                <Texte libelle="Son étagère" facultatif valeur={v.famille} changer={(x) => poser("famille", x)} erreur={champs.famille} maxLength={40} placeholder="Nacres" list={`${ids}fam`} autoComplete="off" autoCapitalize="sentences" aide="Les perles d'une même étagère sont rangées ensemble." />
                <datalist id={`${ids}fam`}>
                  {familles.map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
                <Texte libelle="Place sur le fil" valeur={v.longueur} changer={(x) => poser("longueur", x)} erreur={champs.longueurMm} unite="mm" inputMode="decimal" placeholder={usuelle.toLocaleString("fr-BE")} autoComplete="off" aide="La largeur de la perle, d'un trou à l'autre. C'est ce qui dit combien il en faut pour un collier." />
              </>
            )}
            <div className={s.alerte}>
              <span>
                <strong>Me prévenir quand il en reste</strong>
                <span className="discret">Zéro&nbsp;: seulement quand il n&apos;y en a plus.</span>
              </span>
              <Compteur valeur={auMetre ? v.seuilAlerte / 100 : v.seuilAlerte} decimales={auMetre} unite={auMetre ? "m" : undefined} changer={(n) => poser("seuilAlerte", auMetre ? Math.round(n * 100) : n)} libelle="Me prévenir quand il en reste" />
            </div>
            <Interrupteur mot="Proposée aux clients" aide="Éteint, elle reste ici mais disparaît de l'atelier." checked={v.actif} onChange={(e) => poser("actif", e.target.checked)} />
          </div>
        </details>
      </div>

      <div className="g-barre">
        {id === null && (
          <Link href={`/admin/perles?type=${type}`} className="bouton clair">
            {faites.length > 0 ? "Terminé" : "Annuler"}
          </Link>
        )}
        <button type="button" className="bouton" disabled={enCours || part || source !== null} aria-busy={enCours} onClick={enregistrer}>
          {part ? "La photo part…" : id === null ? "Enregistrer" : `Enregistrer ${genre.cle === "perle" ? "la perle" : genre.un.replace(/^une? /, "le ")}`}
        </button>
      </div>
    </form>
  );
}

type ProprietesCases<C extends string> = {
  titre: string;
  nom: string;
  choix: { cle: C; nom: string }[];
  choisi: C;
  choisir: (c: C) => void;
  dessin: (c: C) => Apparence & { photo: string | null };
  image?: (c: C) => string | null;
  cle: string;
};

/** Une boîte à compartiments, comme celles où l'on range les perles : on touche celle qui ressemble. */
function Cases<C extends string>({ titre, nom, choix, choisi, choisir, dessin, image, cle }: ProprietesCases<C>) {
  return (
    <fieldset>
      <legend className="legende">{titre}</legend>
      <div className={s.boite} data-large={choix.length < 5 || undefined}>
        {choix.map((c) => {
          const photo = image?.(c.cle);
          return (
            <label key={c.cle}>
              <input type="radio" name={nom} checked={choisi === c.cle} onChange={() => choisir(c.cle)} />
              {photo ? <img src={photo} alt="" /> : <DessinPerle f={{ ...dessin(c.cle), photo: null }} cle={`${cle}${c.cle}`} />}
              <span>{c.nom}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
