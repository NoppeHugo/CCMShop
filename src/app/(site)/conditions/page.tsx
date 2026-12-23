import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { conditionsDeVente } from "@/metier/conditions";
import type { Phrase } from "@/outils/types";

export const metadata: Metadata = { title: "Conditions de vente" };

export default function Conditions() {
  const { intro, articles, formulaire } = conditionsDeVente();
  return (
    <div className="contenu etroit page prose">
      <h1>Conditions de vente</h1>
      <p>{intro}</p>
      {articles.map((a) => (
        <Fragment key={a.titre}>
          <h2>{a.titre}</h2>
          {a.paragraphes.map((p, i) => (
            <p key={i}>
              <Morceaux phrase={p} />
            </p>
          ))}
        </Fragment>
      ))}
      <h2>{formulaire.titre}</h2>
      <p>
        {formulaire.consigne} <Link href="/retractation">Le formulaire en ligne</Link> fait la même chose, en plus simple.
      </p>
      <ul>
        {formulaire.lignes.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </div>
  );
}

function Morceaux({ phrase }: { phrase: Phrase }) {
  if (typeof phrase === "string") return phrase;
  return phrase.map((m, i) =>
    typeof m === "string" ? (
      <Fragment key={i}>{m}</Fragment>
    ) : m.lien.startsWith("/") ? (
      <Link key={i} href={m.lien}>
        {m.mot}
      </Link>
    ) : (
      <a key={i} href={m.lien} rel="noopener noreferrer" target="_blank">
        {m.mot}
      </a>
    ),
  );
}
