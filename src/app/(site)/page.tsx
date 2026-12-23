import Link from "next/link";
import { bijouxEnLigne } from "@/metier/catalogue";
import { atelierOuvert, lireAtelier } from "@/metier/creations";
import type { Fourniture } from "@/metier/composition";
import { lireReglages } from "@/metier/reglages";
import { marchesAVenir } from "@/metier/relations";
import { teinte } from "@/outils/couleur";
import { enFrancais, periode, prix } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import { Cahier } from "@/ui/Cahier";
import { Etagere } from "@/ui/Etagere";
import { SUITE } from "@/ui/Fermoir";
import { FilDePerles, Passage } from "@/ui/FilDePerles";
import { Icone } from "@/ui/icones";
import { MiniAtelier } from "@/ui/MiniAtelier";
import { Vrac } from "@/ui/Vrac";
import s from "./accueil.module.css";

/** Huit bocaux bien différents : une grosse perle à motif d'abord, puis des couleurs qui s'éloignent. */
function choisirBocaux(perles: Fourniture[]) {
  // Ni les rondelles, ni les perles presque noires : dans un tas, on ne les reconnaît pas.
  const dispo = perles.filter((p) => p.type === "perle" && p.stock > 0 && p.tailleMm >= 7 && p.longueurMm >= p.tailleMm * 0.7 && teinte(p.couleur1).l > 0.15);
  const choisies: Fourniture[] = [];
  const ecart = (a: Fourniture, b: Fourniture) => {
    const [x, y] = [teinte(a.couleur1), teinte(b.couleur1)];
    const angle = Math.min(Math.abs(x.t - y.t), 360 - Math.abs(x.t - y.t)) / 180;
    return angle * Math.min(x.s, y.s) + Math.abs(x.l - y.l) * 0.8 + (a.motif === b.motif ? 0 : 0.35) + (a.forme === b.forme ? 0 : 0.12);
  };
  while (choisies.length < 8 && choisies.length < dispo.length) {
    const reste = dispo.filter((p) => !choisies.includes(p));
    const note = (p: Fourniture) => (choisies.length === 0 ? (p.motif === "uni" ? 0 : p.tailleMm) : Math.min(...choisies.map((c) => ecart(p, c))));
    choisies.push(reste.reduce((a, b) => (note(b) > note(a) ? b : a)));
  }
  return choisies;
}

const maintenant = () => new Intl.DateTimeFormat("fr-BE", { month: "long", year: "numeric", timeZone: "Europe/Brussels" }).format(new Date());

export default function Accueil() {
  const r = lireReglages();
  const vedettes = bijouxEnLigne({ vedettes: true, limite: 4 });
  const bijoux = vedettes.length >= 3 ? vedettes : bijouxEnLigne({ limite: 4 });
  const composer = atelierOuvert();
  const bocaux = composer ? choisirBocaux(lireAtelier().fournitures) : [];
  const [a, b, c, d] = bocaux.map((p) => p.id);
  const depart = [c, b, d, a, d, b, c].filter((id) => id !== undefined);
  const marches = marchesAVenir(3);
  const [premierParagraphe = ""] = r.histoire.texte.split(/\n{2,}/);

  return (
    <div className={s.accueil}>
      <FilDePerles suite={SUITE} />

      <section className={s.bocal}>
        <svg className={s.ombre} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M100 0V100H30C74 84 92 52 78 0Z" fill="currentColor" />
        </svg>
        <span className={s.reflet} aria-hidden="true" />
        <Vrac perles={bocaux.length > 0 ? bocaux : SUITE} />
        <p className={`main ${s.annotation}`} aria-hidden="true">
          poussez-les&nbsp;!
          <svg viewBox="0 0 62 58" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M50 3C58 24 41 40 12 47M25 34 10 47.500 28 55" />
          </svg>
        </p>
        <div className={`etiquette ${s.grande}`}>
          <p className={`titre ${s.cent}`} aria-hidden="true">
            100 %
          </p>
          <h1>Colliers faits maison, comme la confiture.</h1>
          <p className={`main ${s.date}`}>Luingne, {maintenant()}</p>
          <div className={s.boutons}>
            <Link href="/boutique" className="bouton">
              Voir les colliers
            </Link>
            {composer && (
              <Link href="/composer" className="bouton soleil">
                Composer le mien
              </Link>
            )}
          </div>
        </div>
      </section>
      <Passage x={50} />

      {bijoux.length > 0 && (
        <section className={`contenu ${s.sortis}`}>
          <Passage x={103} />
          <div className={s.intitule}>
            <h2>Tout juste sortis de l'atelier</h2>
            <Link href="/boutique" className="bouton clair petit">
              Toute la boutique
              <Icone nom="droite" taille={20} />
            </Link>
          </div>
          <Etagere bijoux={bijoux} />
          <Passage x={103} />
        </section>
      )}

      {composer && (
        <section className={s.composer}>
          <Passage x={-3} />
          <div className="contenu">
            <h2>Piochez, enfilez, c'est le vôtre</h2>
            <p className={s.chapeau}>Les perles de Sylvie sont dans ces bocaux. Touchez-en un pour commencer. Vous verrez votre collier en 3D, à plat ou porté, puis elle le monte pour de vrai.</p>
            <MiniAtelier perles={bocaux} depart={depart} />
          </div>
          <Passage x={-3} />
        </section>
      )}

      <section className={s.histoire}>
        <Passage x={103} />
        <div className={`contenu ${s.deux}`}>
        <Cahier>
          <h2>{r.histoire.titre}</h2>
          <p>{enFrancais(premierParagraphe)}</p>
          <p className={`main ${s.signature}`}>{r.entreprise.gerante.split(" ")[0]}</p>
          <Link href="/atelier" className="bouton clair petit">
            Visiter l'atelier
            <Icone nom="droite" taille={20} />
          </Link>
        </Cahier>
        <figure className={s.cliche}>
          {r.histoire.photo ? (
            <img src={cheminPhoto(r.histoire.photo, 800)} alt={`${r.entreprise.gerante}, dans son atelier`} loading="lazy" />
          ) : (
            <img src="/marque/pot.svg" alt="" width={972} height={1032} loading="lazy" className={s.potCliche} />
          )}
        </figure>
        </div>
        <Passage x={103} />
      </section>

      <section className={s.offrir}>
        <Passage x={-3} />
        <div className={`contenu ${s.offrirDedans}`}>
          <div>
            <h2>C'est pour offrir&nbsp;?</h2>
            <ul className={s.promesses}>
              {r.cadeau.actif && (
                <li>
                  <Icone nom="cadeau" taille={30} />
                  <span>
                    <strong>L'emballage cadeau</strong> {r.cadeau.prixCents > 0 ? <>pour {prix(r.cadeau.prixCents)}</> : "est offert"}
                  </span>
                </li>
              )}
              <li>
                <Icone nom="crayon" taille={30} />
                <span>
                  <strong>Votre mot, recopié à la main</strong> et glissé dans la boîte
                </span>
              </li>
              <li>
                <Icone nom="message" taille={30} />
                <span>
                  <strong>La facture arrive par mail</strong>, jamais dans le colis
                </span>
              </li>
              <li>
                <Icone nom="cloche" taille={30} />
                <span>
                  <strong>Un pense-bête</strong> : on vous écrit deux semaines avant la date
                </span>
              </li>
            </ul>
            <Link href="/cadeaux" className="bouton">
              Préparer un cadeau
            </Link>
          </div>
          <div className={s.carte} aria-hidden="true">
            <p className="main">
              Joyeux anniversaire Mamie&nbsp;!<br />
              On l'a choisi tous les trois.
              <br />
              Gros bisous
            </p>
            <span className={s.timbre}>
              <img src="/marque/pot-mini.svg" alt="" width={64} height={64} loading="lazy" />
            </span>
          </div>
        </div>
        <Passage x={-3} />
      </section>

      {marches.length > 0 && (
        <section className={`contenu ${s.marches}`}>
          <Passage x={103} />
          <h2>Venez essayer en vrai</h2>
          <ul>
            {marches.map((m) => (
              <li key={m.id}>
                <span className={`titre ${s.quand}`}>{periode(m.debut, m.fin)}</span>
                <span>
                  <strong>{m.nom}</strong>
                  <br />
                  {m.lieu}
                  {m.horaires && <>, {enFrancais(m.horaires)}</>}
                </span>
              </li>
            ))}
          </ul>
          <Passage x={103} />
        </section>
      )}
    </div>
  );
}
