"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useMemo, useState } from "react";
import { annulerVente } from "@/actions/gestion/commandes";
import { lirePrix, pluriel, prix, slugifier } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import { annoncer } from "@/ui/Bulle";
import { Icone } from "@/ui/icones";
import { Quantite } from "@/ui/Quantite";
import { billets, changerTicket, envoyerVentes, garderVente, oublierEnvoyees, retirerVente, TICKET_VIDE, useTicket, useVentes, type Paiement, type Ticket } from "./ventes";
import { Texte } from "./champs";
import { useHorsLigne } from "./horsLigne";
import { QrPleinEcran, type CarteAMontrer } from "./QrPleinEcran";
import { Tete } from "./Tete";
import { useAction } from "./useAction";
import s from "./Caisse.module.css";

export type ArticleCaisse = { varianteId: number; nom: string; couleur: string; prixCents: number; stock: number; photo: string | null };

type Proprietes = {
  articles: ArticleCaisse[];
  /** Ce que la boutique a déjà compté aujourd'hui. `lu` change à chaque lecture. */
  jour: { cents: number; nombre: number; lu: number };
  marche: string | null;
  carte: CarteAMontrer | null;
};

const nomComplet = (a: ArticleCaisse) => (a.couleur ? `${a.nom}, ${a.couleur}` : a.nom);
const sommeDe = (t: Ticket) => t.articles.reduce((n, a) => n + a.prixCents * a.quantite, 0) + t.libres.reduce((n, l) => n + l.prixCents, 0);

/** La caisse : on touche ce qui part, on encaisse, on glisse une carte dans le sachet. */
export function Caisse({ articles, jour, marche, carte }: Proprietes) {
  const [etape, setEtape] = useState<"choisir" | "payer" | "vendu">("choisir");
  const [vendue, setVendue] = useState<{ cle: string; totalCents: number; rendreCents: number } | null>(null);
  const [connexion, setConnexion] = useState(false);
  const routeur = useRouter();
  const ticket = useTicket();
  const ventes = useVentes();
  const pret = useHorsLigne(jour.lu);

  const envoyer = useCallback(async () => {
    const r = await envoyerVentes();
    setConnexion(r === "connexion");
    // Le réseau vient de répondre : c'est le bon moment pour relire le stock et le total du jour.
    if (r === "parties") startTransition(() => routeur.refresh());
  }, [routeur]);

  useEffect(() => oublierEnvoyees(), [jour.lu]);

  const enAttente = ventes.filter((v) => v.etat === "attente").length;
  useEffect(() => {
    if (!enAttente) return;
    const auRetour = () => document.visibilityState === "visible" && void envoyer();
    const debut = window.setTimeout(auRetour, 0);
    window.addEventListener("online", auRetour);
    document.addEventListener("visibilitychange", auRetour);
    const minuterie = window.setInterval(auRetour, 25_000);
    return () => {
      window.clearTimeout(debut);
      window.removeEventListener("online", auRetour);
      document.removeEventListener("visibilitychange", auRetour);
      window.clearInterval(minuterie);
    };
  }, [enAttente, envoyer]);

  // Les ventes gardées ici ne sont pas encore dans les comptes de la boutique : on les ajoute.
  const sorties = useMemo(() => {
    const parVariante = new Map<number, number>();
    for (const v of ventes) for (const a of v.articles) parVariante.set(a.varianteId, (parVariante.get(a.varianteId) ?? 0) + a.quantite);
    return parVariante;
  }, [ventes]);
  const total = jour.cents + ventes.reduce((n, v) => n + (v.etat === "refusee" ? 0 : v.totalCents), 0);

  const encaisser = (paiement: Paiement, totalCents: number, donneCents: number) => {
    const cle = garderVente({ articles: ticket.articles, libres: ticket.libres, paiement, remiseCents: sommeDe(ticket) - totalCents, totalCents });
    changerTicket(() => TICKET_VIDE);
    setVendue({ cle, totalCents, rendreCents: Math.max(0, donneCents - totalCents) });
    setEtape("vendu");
    window.scrollTo(0, 0);
  };

  if (etape === "payer" && (ticket.articles.length > 0 || ticket.libres.length > 0)) return <Payer ticket={ticket} retour={() => setEtape("choisir")} encaisser={encaisser} />;
  if (etape === "vendu" && vendue) return <Vendu {...vendue} carte={carte} suivante={() => (setEtape("choisir"), window.scrollTo(0, 0))} />;

  return (
    <>
      <Tete titre="Marché" sous={marche ?? undefined}>
        <Link href="/admin/commandes?liste=marche" className={s.jour}>
          <span className="prix">{prix(total)}</span> aujourd&apos;hui
        </Link>
      </Tete>
      {enAttente > 0 && !connexion && (
        <p className={`avis soleil ${s.avis}`}>
          {pluriel(enAttente, "vente attend", "ventes attendent")} du réseau. {enAttente > 1 ? "Elles partiront toutes seules" : "Elle partira toute seule"}, rien n&apos;est perdu.
        </p>
      )}
      {connexion && (
        <p className={`avis alerte ${s.avis}`}>
          Il faut vous reconnecter pour envoyer {pluriel(enAttente, "vente")}. Rien n&apos;est perdu. <a href="/admin/connexion">Se reconnecter</a>
        </p>
      )}
      {ventes
        .filter((v) => v.etat === "refusee")
        .map((v) => (
          <p key={v.cle} className={`avis alerte ${s.avis}`}>
            Une vente de {prix(v.totalCents)} n&apos;a pas pu être enregistrée&nbsp;: {v.souci}{" "}
            <button type="button" className="lien-simple" onClick={() => retirerVente(v.cle)}>
              L&apos;enlever d&apos;ici
            </button>
          </p>
        ))}
      <Etal articles={articles} sorties={sorties} ticket={ticket} />
      <p className={`discret ${s.pret}`}>
        {pret === "pret" ? (
          <>
            <Icone nom="coche" taille={20} /> Prête à marcher sans réseau
          </>
        ) : pret === "encours" ? (
          "Préparation pour marcher sans réseau…"
        ) : (
          "Avec réseau seulement. Sur le téléphone, installez la boutique pour vendre sans."
        )}
      </p>
      {(ticket.articles.length > 0 || ticket.libres.length > 0) && (
        <div className="g-barre">
          <button type="button" className="bouton clair" onClick={() => changerTicket(() => TICKET_VIDE)} aria-label="Tout enlever">
            <Icone nom="poubelle" />
          </button>
          <button type="button" className="bouton" onClick={() => (setEtape("payer"), window.scrollTo(0, 0))}>
            Encaisser {prix(sommeDe(ticket))}
          </button>
        </div>
      )}
    </>
  );
}

/* ---------- Choisir ---------- */

function Etal({ articles, sorties, ticket }: { articles: ArticleCaisse[]; sorties: Map<number, number>; ticket: Ticket }) {
  const [cherche, setCherche] = useState("");
  const [autre, setAutre] = useState(false);
  const pris = new Map(ticket.articles.map((a) => [a.varianteId, a.quantite]));
  const mots = slugifier(cherche || " ").split("-");
  const montres = cherche.trim() ? articles.filter((a) => mots.every((m) => slugifier(nomComplet(a)).includes(m))) : articles;

  const prendre = (a: ArticleCaisse) =>
    changerTicket((t) => {
      const deja = t.articles.find((x) => x.varianteId === a.varianteId);
      return { ...t, articles: deja ? t.articles.map((x) => (x === deja ? { ...x, quantite: x.quantite + 1 } : x)) : [...t.articles, { varianteId: a.varianteId, nom: nomComplet(a), prixCents: a.prixCents, quantite: 1 }] };
    });

  return (
    <div className="g-pile serree">
      <div className={s.haut}>
        <div className="g-recherche">
          <Icone nom="loupe" />
          <input className="saisie" type="search" value={cherche} onChange={(e) => setCherche(e.target.value)} placeholder="Chercher" aria-label="Chercher un bijou" autoComplete="off" />
        </div>
        <button type="button" className="bouton soleil" aria-expanded={autre} onClick={() => setAutre(!autre)}>
          Autre chose
        </button>
      </div>
      {autre && <AutreChose fini={() => setAutre(false)} />}
      <ul className={s.etal}>
        {montres.map((a) => {
          const n = pris.get(a.varianteId) ?? 0;
          const reste = a.stock - (sorties.get(a.varianteId) ?? 0) - n;
          return (
            <li key={a.varianteId}>
              <button type="button" onClick={() => prendre(a)} data-vide={(reste <= 0 && n === 0) || undefined} aria-label={`${nomComplet(a)}, ${prix(a.prixCents)}, reste ${Math.max(0, reste)}${n ? `, ${n} sur le ticket` : ""}`}>
                <span className={s.image}>
                  {a.photo ? <img src={cheminPhoto(a.photo, 400)} alt="" /> : <Icone nom="collier" taille={34} />}
                  {n > 0 && <span className={s.pris}>{n}</span>}
                </span>
                <strong>{a.nom}</strong>
                {a.couleur && <span className={s.couleur}>{a.couleur}</span>}
                <span className={s.bas}>
                  <span className="prix">{prix(a.prixCents)}</span>
                  <span className="discret">{reste > 0 ? `reste ${reste}` : "plus en stock"}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {montres.length === 0 && <p className="avis soleil">{articles.length ? "Rien à ce nom. Touchez «\u00a0Autre chose\u00a0» pour l'encaisser quand même." : "Pas encore de bijou dans la boutique. «\u00a0Autre chose\u00a0» permet déjà d'encaisser."}</p>}
    </div>
  );
}

function AutreChose({ fini }: { fini: () => void }) {
  const [nom, setNom] = useState("");
  const [montant, setMontant] = useState("");
  const [erreur, setErreur] = useState("");
  return (
    <form
      className="g-bloc soleil"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const prixCents = lirePrix(montant);
        if (!prixCents) return setErreur("Écrivez un prix, par exemple 12.");
        changerTicket((t) => ({ ...t, libres: [...t.libres, { nom: nom.trim() || "Bijou", prixCents }] }));
        fini();
      }}
    >
      <div className={s.autre}>
        <Texte libelle="Prix" valeur={montant} changer={setMontant} erreur={erreur} unite="€" inputMode="decimal" autoComplete="off" autoFocus />
        <Texte libelle="Quoi" facultatif valeur={nom} changer={setNom} placeholder="Bracelet" maxLength={80} autoComplete="off" />
      </div>
      <button className="bouton petit" style={{ justifySelf: "start" }}>
        <Icone nom="plus" taille={22} />
        L&apos;ajouter au ticket
      </button>
    </form>
  );
}

/* ---------- Encaisser ---------- */

const PAIEMENTS: { cle: Paiement; nom: string }[] = [
  { cle: "especes", nom: "Espèces" },
  { cle: "carte", nom: "Carte" },
  { cle: "autre", nom: "Autrement" },
];

function Payer({ ticket, retour, encaisser }: { ticket: Ticket; retour: () => void; encaisser: (p: Paiement, totalCents: number, donneCents: number) => void }) {
  const [voulu, setVoulu] = useState<string | null>(null);
  const [paiement, setPaiement] = useState<Paiement>("especes");
  const [donne, setDonne] = useState(0);
  const somme = sommeDe(ticket);
  const prixVoulu = voulu === null ? somme : lirePrix(voulu);
  const juste = prixVoulu !== null && prixVoulu <= somme && prixVoulu > 0;
  const total = juste ? prixVoulu : somme;
  const especes = paiement === "especes";
  const rendre = especes && donne > total ? donne - total : 0;

  return (
    <>
      <header className="g-tete">
        <button type="button" className={`g-retour ${s.retour}`} onClick={retour}>
          <Icone nom="gauche" taille={22} />
          Continuer à choisir
        </button>
        <h1>Encaisser</h1>
      </header>
      <div className="g-pile">
        <ul className={`g-liste ${s.ticket}`}>
          {ticket.articles.map((a) => (
            <li key={a.varianteId}>
              <strong>{a.nom}</strong>
              <Quantite
                valeur={a.quantite}
                min={0}
                max={50}
                libelle={a.nom}
                changer={(quantite) => changerTicket((t) => ({ ...t, articles: t.articles.map((x) => (x.varianteId === a.varianteId ? { ...x, quantite } : x)).filter((x) => x.quantite > 0) }))}
              />
              <span className="prix">{prix(a.prixCents * a.quantite)}</span>
            </li>
          ))}
          {ticket.libres.map((l, i) => (
            <li key={`l${i}`}>
              <strong>{l.nom}</strong>
              <button type="button" className="lien-simple" onClick={() => changerTicket((t) => ({ ...t, libres: t.libres.filter((_, j) => j !== i) }))}>
                Enlever
              </button>
              <span className="prix">{prix(l.prixCents)}</span>
            </li>
          ))}
        </ul>

        <section className="g-bloc soleil">
          <p className={s.total}>
            <span>À payer</span>
            <span className="prix">{prix(total)}</span>
          </p>
          {voulu === null ? (
            <button type="button" className="lien-simple" style={{ justifySelf: "start" }} onClick={() => setVoulu("")}>
              Faire un prix
            </button>
          ) : (
            <div className={s.voulu}>
              <Texte
                libelle="Prix pour le tout"
                valeur={voulu}
                changer={setVoulu}
                unite="€"
                inputMode="decimal"
                autoComplete="off"
                autoFocus
                aide={juste && total < somme ? `Soit ${prix(somme - total)} de moins.` : undefined}
                erreur={voulu && !juste ? `Un prix entre 0 et ${prix(somme)}.` : undefined}
              />
              <button type="button" className="lien-simple" onClick={() => setVoulu(null)}>
                Garder {prix(somme)}
              </button>
            </div>
          )}
        </section>

        <fieldset>
          <legend className="legende">Comment&nbsp;?</legend>
          <div className={s.paiements}>
            {PAIEMENTS.map((p) => (
              <button key={p.cle} type="button" className="languette" aria-current={paiement === p.cle || undefined} aria-pressed={paiement === p.cle} onClick={() => setPaiement(p.cle)}>
                {p.nom}
              </button>
            ))}
          </div>
        </fieldset>

        {especes && (
          <fieldset>
            <legend className="legende">Le client donne</legend>
            <div className={s.paiements}>
              <button type="button" className="languette" aria-pressed={donne <= total} aria-current={donne <= total || undefined} onClick={() => setDonne(0)}>
                Compte juste
              </button>
              {billets(total).map((b) => (
                <button key={b} type="button" className="languette" aria-pressed={donne === b} aria-current={donne === b || undefined} onClick={() => setDonne(b)}>
                  {prix(b)}
                </button>
              ))}
            </div>
            <p className={s.rendre} aria-live="polite">
              {rendre > 0 && (
                <>
                  Rendre <strong className="prix">{prix(rendre)}</strong>
                </>
              )}
            </p>
          </fieldset>
        )}
      </div>
      <div className="g-barre">
        <button type="button" className="bouton" disabled={voulu !== null && voulu !== "" && !juste} onClick={() => encaisser(paiement, total, especes ? donne : 0)}>
          <Icone nom="coche" />
          C&apos;est payé, {prix(total)}
        </button>
      </div>
    </>
  );
}

/* ---------- Vendu ---------- */

function Vendu({ cle, totalCents, rendreCents, carte, suivante }: { cle: string; totalCents: number; rendreCents: number; carte: CarteAMontrer | null; suivante: () => void }) {
  const vente = useVentes().find((v) => v.cle === cle);
  // Le numéro reste connu même quand la boutique a relu ses comptes et que la vente a quitté le téléphone.
  const [id, setId] = useState(vente?.id);
  if (vente?.id && vente.id !== id) setId(vente.id);
  const { lancer, enCours } = useAction(annulerVente);
  const [demande, setDemande] = useState(false);

  const annuler = () => {
    if (id) lancer(id, "/admin/marche");
    else {
      retirerVente(cle);
      annoncer("La vente est annulée.");
    }
    suivante();
  };

  return (
    <div className={s.vendu}>
      <h1>Vendu&nbsp;!</h1>
      {rendreCents > 0 ? (
        <p className={s.monnaie}>
          Rendre <strong className="prix">{prix(rendreCents)}</strong>
        </p>
      ) : (
        <p className={s.monnaie}>
          <strong className="prix">{prix(totalCents)}</strong>
        </p>
      )}
      <section className={s.carte}>
        <p className="main">Glissez une carte dans le sachet</p>
        {carte ? (
          <>
            <p>{carte.promesse}. Pas de carte sous la main&nbsp;? Le client peut viser le téléphone.</p>
            <QrPleinEcran carte={carte} />
          </>
        ) : (
          <p>
            Vous n&apos;avez pas encore de carte avec un QR code. <Link href="/admin/cartes">En préparer une</Link>
          </p>
        )}
      </section>
      {demande ? (
        <div className="g-question" role="group" aria-label="Annuler cette vente&nbsp;?">
          <p>Annuler cette vente&nbsp;? Les bijoux reviennent dans le stock.</p>
          <button type="button" className="bouton petit" onClick={annuler} disabled={enCours}>
            Oui, annuler
          </button>
          <button type="button" className="bouton petit clair" onClick={() => setDemande(false)}>
            Non
          </button>
        </div>
      ) : (
        <button type="button" className="lien-simple" onClick={() => setDemande(true)}>
          Je me suis trompée
        </button>
      )}
      <div className="g-barre">
        <button type="button" className="bouton" onClick={suivante}>
          Vente suivante
        </button>
      </div>
    </div>
  );
}
