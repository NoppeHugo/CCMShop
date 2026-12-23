import type { Metadata } from "next";
import Link from "next/link";
import { marchesAVenir } from "@/metier/relations";
import { enFrancais, jourCivil, periode } from "@/outils/format";
import s from "./marches.module.css";

export const metadata: Metadata = { title: "Les marchés", description: "Les prochains marchés où essayer les colliers de Sylvie." };

export default function Marches() {
  const marches = marchesAVenir();
  const aujourdhui = jourCivil();
  return (
    <div className="contenu page">
      <h1>Venez essayer en vrai</h1>
      {marches.length === 0 ? (
        <p className={s.phrase}>
          Pas de date prévue pour l&apos;instant. Laissez votre adresse en bas de la page, on vous prévient du prochain, ou <Link href="/boutique">regardez la boutique</Link>.
        </p>
      ) : (
        <>
          <p className={s.phrase}>Au marché, on touche, on essaie, on compare. Et on papote.</p>
          <ul className={s.liste}>
            {marches.map((m) => (
              <li key={m.id}>
                <span className={`titre ${s.quand}`}>{periode(m.debut, m.fin)}</span>
                <span>
                  <strong className={s.nom}>{m.nom}</strong>
                  {m.debut <= aujourdhui && <span className="pastille verte">En ce moment</span>}
                  <br />
                  <a href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(m.lieu)}`} rel="noopener noreferrer" target="_blank">
                    {m.lieu}
                  </a>
                  {m.horaires && <>, {enFrancais(m.horaires)}</>}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
