import type { Metadata } from "next";
import Link from "next/link";
import { abonnesActifs, nouvellesEnvoyees } from "@/metier/relations";
import { dateLongue, ilYa, pluriel } from "@/outils/format";
import { exigerAdmin } from "@/securite/session";
import { Tete } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";
import { sujets } from "./outils";
import s from "./nouvelles.module.css";

export const metadata: Metadata = { title: "Écrire aux clients" };

export default async function Nouvelles() {
  await exigerAdmin();
  const inscrits = abonnesActifs().length;
  const parties = nouvellesEnvoyees();
  const derniere = parties[0];
  return (
    <div className="g-page">
      <Tete titre="Écrire aux clients" sous="Un mail à tous ceux qui ont laissé leur adresse. Une ou deux fois par mois, pas plus&nbsp;: c'est comme ça qu'on aime vous lire." />
      <div className="g-pile">
        <Link href="/admin/nouvelles/inscrits" className={`g-bloc pomme ${s.inscrits}`}>
          <span className={s.nombre}>{inscrits}</span>
          <span>
            <strong>{inscrits > 1 ? "personnes inscrites" : "personne inscrite"}</strong>
            <span className="discret">{derniere ? `Votre dernier mail est parti ${ilYa(derniere.creeLe)}.` : "Voir la liste, ou ajouter quelqu'un rencontré au marché"}</span>
          </span>
          <Icone nom="droite" />
        </Link>
        <section className="g-pile serree" aria-labelledby="quoi">
          <h2 id="quoi">Qu&apos;avez-vous à leur dire&nbsp;?</h2>
          <ul className="g-liste">
            {sujets().map((x) => (
              <li key={x.cle}>
                <Link href={`/admin/nouvelles/ecrire?depart=${x.cle}`} className="g-rang">
                  <Icone nom={x.icone} taille={30} />
                  <span>
                    <strong>{x.titre}</strong>
                    <span className="discret">{x.aide}</span>
                  </span>
                  <Icone nom="droite" taille={20} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {parties.length > 0 && (
          <section className="g-pile serree" aria-labelledby="parties">
            <h2 id="parties">Déjà envoyés</h2>
            {parties.map((n) => (
              <details key={n.id} className="g-plus">
                <summary>
                  <span>
                    {n.sujet}
                    <span className={`discret ${s.quand}`}>
                      {dateLongue(n.creeLe)}, à {pluriel(n.destinataires, "personne")}
                    </span>
                  </span>
                </summary>
                <p className={s.texte}>{n.texte}</p>
              </details>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
