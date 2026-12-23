import type { Metadata } from "next";
import Link from "next/link";
import { bilans } from "@/metier/campagnes";
import { tousLesBijoux } from "@/metier/catalogue";
import { nombreEssais } from "@/metier/commandes";
import { lireAtelier } from "@/metier/creations";
import { bilanAnnee, meilleuresVentes, perlesFavorites, SEUIL_OSS_CENTS, ventesHorsBelgique, ventesParMois } from "@/metier/statistiques";
import { decalerJour, jourCivil, periode, pluriel, prix } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import { exigerAdmin } from "@/securite/session";
import { DessinPerle } from "@/ui/gestion/DessinPerle";
import { Tete, Vide } from "@/ui/gestion/Tete";
import { VentesParMois } from "@/ui/gestion/VentesParMois";
import { Icone } from "@/ui/icones";
import s from "./chiffres.module.css";

export const metadata: Metadata = { title: "Les chiffres" };

const RANGS = ["1er", "2e", "3e", "4e"];

/** Ce que demande un comptable : le trimestre fini, celui en cours, et l'année. */
function periodes(aujourdhui: string): { nom: string; debut: string; fin: string; encours?: boolean }[] {
  const annee = Number(aujourdhui.slice(0, 4));
  const trimestre = Math.floor((Number(aujourdhui.slice(5, 7)) - 1) / 3);
  const de = (a: number, t: number) => {
    const debut = `${a}-${String(t * 3 + 1).padStart(2, "0")}-01`;
    const suivant = t === 3 ? `${a + 1}-01-01` : `${a}-${String(t * 3 + 4).padStart(2, "0")}-01`;
    return { nom: `Le ${RANGS[t]} trimestre ${a}`, debut, fin: decalerJour(suivant, -1) };
  };
  return [
    trimestre === 0 ? de(annee - 1, 3) : de(annee, trimestre - 1),
    { ...de(annee, trimestre), encours: true },
    { nom: `Toute l’année ${annee}`, debut: `${annee}-01-01`, fin: `${annee}-12-31`, encours: true },
    { nom: `Toute l’année ${annee - 1}`, debut: `${annee - 1}-01-01`, fin: `${annee - 1}-12-31` },
  ];
}

export default async function Chiffres() {
  await exigerAdmin();
  const aujourdhui = jourCivil();
  const annee = Number(aujourdhui.slice(0, 4));
  const mois = ventesParMois(12);
  const bilan = bilanAnnee(annee);
  const meilleures = meilleuresVentes(8);
  const favorites = perlesFavorites(8);
  const pieces = new Map(lireAtelier().fournitures.map((f) => [f.id, f]));
  const parNom = new Map(tousLesBijoux().map((b) => [b.nom, b]));
  const ailleurs = ventesHorsBelgique(annee);
  const cartes = [...bilans().values()].reduce((t, b) => ({ commandes: t.commandes + b.commandes, ventesCents: t.ventesCents + b.ventesCents }), { commandes: 0, ventesCents: 0 });
  const maxVendu = Math.max(1, ...meilleures.map((m) => m.quantite));
  const maxPerles = Math.max(1, ...favorites.map((p) => p.nombre));

  return (
    <div className="g-page">
      <Tete titre="Les chiffres" sous="TVA comprise, remboursements déduits." />
      <div className="g-pile">
        {nombreEssais() > 0 && (
          <p className="avis">
            Vos commandes d’essai comptent encore ici. <Link href="/admin/reglages/exemples#essais">Les effacer</Link>
          </p>
        )}
        {mois.every((m) => m.nombre === 0) ? <Vide mot="Le premier collier vendu fera la première barre du graphique." /> : <VentesParMois mois={mois} />}

        <section className="g-bloc pomme" aria-labelledby="annee">
          <h2 id="annee">En {annee}</h2>
          <dl className={s.annee}>
            <div>
              <dt>Vendu</dt>
              <dd>{prix(bilan.totalCents)}</dd>
            </div>
            <div>
              <dt>Dont TVA</dt>
              <dd>{prix(bilan.tvaCents)}</dd>
            </div>
            <div>
              <dt>Ventes</dt>
              <dd>{bilan.nombre}</dd>
            </div>
            {bilan.nombre > 0 && (
              <div>
                <dt>En moyenne</dt>
                <dd>{prix(Math.round(bilan.totalCents / bilan.nombre))}</dd>
              </div>
            )}
          </dl>
          {cartes.commandes > 0 && (
            <p>
              {pluriel(cartes.commandes, "commande est venue", "commandes sont venues")} de <Link href="/admin/cartes">vos cartes</Link>, pour {prix(cartes.ventesCents)}.
            </p>
          )}
        </section>

        {meilleures.length > 0 && (
          <section className="g-bloc" aria-labelledby="meilleures">
            <h2 id="meilleures">Ce qui part le mieux</h2>
            <ol className={s.classement}>
              {meilleures.map((m) => {
                const b = parNom.get(m.nom.split(", ")[0]!) ?? parNom.get(m.nom);
                return (
                  <li key={`${m.genre}-${m.nom}`}>
                    <span className={s.vignette}>{m.photo ? <img src={cheminPhoto(m.photo, 400)} alt="" loading="lazy" /> : <Icone nom="collier" />}</span>
                    <span>{b ? <Link href={`/admin/bijoux/${b.id}`}>{m.nom}</Link> : <strong>{m.nom}</strong>}</span>
                    <span className={s.barre}>
                      <i style={{ width: `${(m.quantite / maxVendu) * 78}%` }} />
                      <strong>{m.quantite}</strong>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {favorites.length > 0 && (
          <section className="g-bloc" aria-labelledby="favorites">
            <h2 id="favorites">Les perles qu’on enfile le plus</h2>
            <p className="discret">Dans les colliers composés par les clients. À racheter en premier.</p>
            <ol className={s.classement}>
              {favorites.map((p) => {
                const f = pieces.get(p.id);
                return (
                  <li key={p.id}>
                    <span className={`${s.vignette} ${s.piece}`}>{f ? <DessinPerle f={f} cle={`ch${p.id}`} /> : <Icone nom="bocal" />}</span>
                    <span>
                      {f ? <Link href={`/admin/perles/${p.id}`}>{p.nom}</Link> : <strong>{p.nom}</strong>}
                      {f && <span className="discret">, il en reste {f.stock}</span>}
                    </span>
                    <span className={s.barre}>
                      <i style={{ width: `${(p.nombre / maxPerles) * 78}%` }} />
                      <strong>{p.nombre}</strong>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        <section className="g-pile serree" aria-labelledby="comptable">
          <h2 id="comptable">Pour votre comptable</h2>
          <p>Un fichier Excel avec chaque facture, chaque note de crédit et chaque vente de marché, TVA à part.</p>
          <ul className="g-liste">
            {periodes(aujourdhui).map((p) => (
              <li key={p.nom}>
                <a href={`/api/gestion/comptes?debut=${p.debut}&fin=${p.fin}`} className="g-rang" download>
                  <Icone nom="bas" />
                  <span>
                    <strong>{p.nom}</strong>
                    <span className="discret">{p.encours ? "Pas encore fini" : periode(p.debut, p.fin)}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <details className="g-plus">
            <summary>Une autre période</summary>
            <form action="/api/gestion/comptes" method="get" className="g-pile serree">
              <div className="rangee deux">
                <div className="champ">
                  <label htmlFor="debut">Du</label>
                  <input id="debut" name="debut" type="date" required defaultValue={`${annee}-01-01`} />
                </div>
                <div className="champ">
                  <label htmlFor="fin">Au</label>
                  <input id="fin" name="fin" type="date" required defaultValue={aujourdhui} />
                </div>
              </div>
              <button className="bouton petit" style={{ justifySelf: "start" }}>
                Télécharger
              </button>
            </form>
          </details>
        </section>

        {ailleurs > 0 && (
          <section className={`g-bloc ${ailleurs > SEUIL_OSS_CENTS * 0.8 ? "alerte" : ""}`} aria-labelledby="ailleurs">
            <h2 id="ailleurs">Vendu hors de Belgique</h2>
            <p>
              <strong>{prix(ailleurs)}</strong> hors TVA cette année, sur {prix(SEUIL_OSS_CENTS)}.
            </p>
            <div className={s.jauge} role="meter" aria-valuemin={0} aria-valuemax={SEUIL_OSS_CENTS / 100} aria-valuenow={Math.round(ailleurs / 100)} aria-label="Ventes hors de Belgique">
              <i style={{ width: `${Math.min(100, (ailleurs / SEUIL_OSS_CENTS) * 100)}%` }} />
            </div>
            <p className="discret">Au-delà de {prix(SEUIL_OSS_CENTS)} par an vers d’autres pays d’Europe, c’est la TVA du pays du client qui compte. Parlez-en à votre comptable avant d’y arriver.</p>
          </section>
        )}
      </div>
    </div>
  );
}
