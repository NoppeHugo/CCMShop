"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Apparence } from "@/atelier3d/dessin";
import { slugifier } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import { annoncer } from "@/ui/Bulle";
import { Icone } from "@/ui/icones";
import { Compteur } from "./Compteur";
import { DessinPerle } from "./DessinPerle";
import s from "./Stock.module.css";

export type LigneStock = {
  /** « v12 » pour un bijou, « f3 » pour une perle ou un fil. */
  cle: string;
  groupe: "bijoux" | "perles" | "fils" | "montures";
  nom: string;
  detail: string;
  /** En pièces, ou en centimètres pour un fil. */
  stock: number;
  /** En dessous, on prévient. −1 : jamais. */
  seuil: number;
  lien: string;
  photo: string | null;
  piece: (Apparence & { photo: string | null }) | null;
};

const GROUPES = [
  { cle: "bijoux", nom: "Bijoux" },
  { cle: "perles", nom: "Perles" },
  { cle: "fils", nom: "Fils et chaînes" },
  { cle: "montures", nom: "Fermoirs et pendentifs" },
  { cle: "bas", nom: "Bientôt vides" },
] as const;
type Groupe = (typeof GROUPES)[number]["cle"];

export function Stock({ lignes, depart }: { lignes: LigneStock[]; depart: Groupe }) {
  const [groupe, setGroupe] = useState<Groupe>(depart);
  const [cherche, setCherche] = useState("");
  const { stocks, ajouter, fixer } = useStocks(lignes);
  const estBas = (l: LigneStock) => l.stock <= l.seuil;
  const bas = lignes.filter(estBas).length;
  const mots = slugifier(cherche || " ").split("-");
  const montrees = cherche.trim()
    ? lignes.filter((l) => mots.every((m) => slugifier(`${l.nom} ${l.detail}`).includes(m)))
    : lignes.filter((l) => (groupe === "bas" ? estBas(l) : l.groupe === groupe));

  return (
    <>
      <div className={`g-recherche ${s.recherche}`}>
        <Icone nom="loupe" />
        <input className="saisie" type="search" value={cherche} onChange={(e) => setCherche(e.target.value)} placeholder="Chercher un bijou, une perle" aria-label="Chercher dans le stock" autoComplete="off" />
      </div>
      {!cherche.trim() && (
        <div className="g-filtres" role="group" aria-label="Que compter">
          {GROUPES.map((g) => (
            <button key={g.cle} type="button" className="languette" aria-pressed={groupe === g.cle} aria-current={groupe === g.cle || undefined} onClick={() => setGroupe(g.cle)}>
              {g.nom}
              {g.cle === "bas" && bas > 0 && <span className="g-compte">{bas}</span>}
            </button>
          ))}
        </div>
      )}
      {montrees.length === 0 ? (
        <p className="avis">{cherche.trim() ? "Rien à ce nom." : groupe === "bas" ? "Tout va bien\u00a0: rien ne va manquer." : "Rien ici pour l'instant."}</p>
      ) : (
        <ul className="g-liste">
          {montrees.map((l) => {
            const fil = l.groupe === "fils";
            const stock = stocks.get(l.cle) ?? l.stock;
            return (
              <li key={l.cle} className={s.ligne}>
                <Link href={l.lien} className={s.quoi}>
                  <span className={`g-vignette ${l.piece ? s.piece : ""}`}>{l.piece ? <DessinPerle f={l.piece} cle={`st${l.cle}`} /> : l.photo ? <img src={cheminPhoto(l.photo, 400)} alt="" loading="lazy" /> : <Icone nom="collier" />}</span>
                  <span>
                    <strong>{l.nom}</strong>
                    <span className="discret">{l.detail}</span>
                  </span>
                </Link>
                <Compteur
                  valeur={fil ? stock / 100 : stock}
                  decimales={fil}
                  unite={fil ? "m" : undefined}
                  max={fil ? 9999 : 99_999}
                  bas={stock <= l.seuil}
                  libelle={[l.nom, l.detail].filter(Boolean).join(", ")}
                  changer={(n, comment) => {
                    const voulu = fil ? Math.round(n * 100) : n;
                    if (comment === "saisie") fixer(l.cle, voulu);
                    else ajouter(l.cle, voulu - stock);
                  }}
                />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

type Envoi = { ecart: number; minuterie: number };

/**
 * Les stocks à l'écran, et leur envoi. Plusieurs touches de suite partent en une seule fois,
 * sous forme d'écart : une vente faite au même moment sur le site n'est jamais écrasée.
 */
function useStocks(lignes: LigneStock[]) {
  // La page a pu être relue : ce que dit la boutique remplace ce qu'on croyait savoir.
  const [lues, setLues] = useState(lignes);
  const [stocks, setStocks] = useState(() => new Map<string, number>());
  if (lues !== lignes) {
    setLues(lignes);
    setStocks(new Map());
  }
  const envois = useRef(new Map<string, Envoi>());

  const poser = useCallback((cle: string, stock: number) => setStocks((avant) => new Map(avant).set(cle, stock)), []);

  const envoyer = useCallback(
    async (cle: string, change: { ecart: number } | { valeur: number }) => {
      try {
        const r = await fetch("/api/gestion/stock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cle, ...change }), keepalive: true });
        const lu = (await r.json().catch(() => ({}))) as { stock?: number; erreur?: string };
        if (!r.ok || lu.stock === undefined) throw new Error(r.status === 401 ? "Il faut vous reconnecter." : lu.erreur);
        // D'autres touches ont pu suivre pendant l'envoi : elles s'ajoutent au compte de la boutique.
        poser(cle, lu.stock + (envois.current.get(cle)?.ecart ?? 0));
      } catch (e) {
        setStocks((avant) => {
          const apres = new Map(avant);
          apres.delete(cle);
          return apres;
        });
        annoncer({ texte: e instanceof Error && e.message && !(e instanceof TypeError) ? e.message : "Ce changement n'est pas parti. Vérifiez le réseau.", genre: "souci" });
      }
    },
    [poser],
  );

  const vider = useCallback(
    (cle: string) => {
      const e = envois.current.get(cle);
      if (!e) return;
      window.clearTimeout(e.minuterie);
      envois.current.delete(cle);
      if (e.ecart !== 0) void envoyer(cle, { ecart: e.ecart });
    },
    [envoyer],
  );

  useEffect(() => {
    const attente = envois.current;
    // En quittant la page, ce qui attendait part tout de suite.
    const partir = () => [...attente.keys()].forEach(vider);
    window.addEventListener("pagehide", partir);
    return () => {
      window.removeEventListener("pagehide", partir);
      partir();
    };
  }, [vider]);

  const ajouter = (cle: string, ecart: number) => {
    const avant = envois.current.get(cle);
    if (avant) window.clearTimeout(avant.minuterie);
    envois.current.set(cle, { ecart: (avant?.ecart ?? 0) + ecart, minuterie: window.setTimeout(() => vider(cle), 700) });
    poser(cle, (stocks.get(cle) ?? lignes.find((l) => l.cle === cle)!.stock) + ecart);
  };
  const fixer = (cle: string, valeur: number) => {
    const avant = envois.current.get(cle);
    if (avant) window.clearTimeout(avant.minuterie);
    envois.current.delete(cle);
    poser(cle, valeur);
    void envoyer(cle, { valeur });
  };
  return { stocks, ajouter, fixer };
}
