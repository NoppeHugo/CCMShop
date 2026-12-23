import Link from "next/link";
import type { Reglages } from "@/metier/reglages";
import { Fermoir } from "./Fermoir";
import { FormulaireNouvelles } from "./FormulaireNouvelles";
import s from "./PiedDePage.module.css";

export function PiedDePage({ entreprise: e, composer, marches }: { entreprise: Reglages["entreprise"]; composer: boolean; marches: boolean }) {
  return (
    <footer className={`${s.pied} pas-imprimer`}>
      <Fermoir />
      <div className={s.nappe}>
        <div className={`etiquette ${s.etiquette}`}>
          <div className={s.colonnes}>
            <nav aria-label="Boutique">
              <h2>La boutique</h2>
              <ul>
                <li>
                  <Link href="/boutique">Tous les colliers</Link>
                </li>
                {composer && (
                  <li>
                    <Link href="/composer">Composer le mien</Link>
                  </li>
                )}
                <li>
                  <Link href="/cadeaux">À offrir</Link>
                </li>
                {marches && (
                  <li>
                    <Link href="/marches">Les prochains marchés</Link>
                  </li>
                )}
                <li>
                  <Link href="/atelier">L'atelier de Sylvie</Link>
                </li>
              </ul>
            </nav>
            <nav aria-label="Aide">
              <h2>Un coup de main</h2>
              <ul>
                <li>
                  <Link href="/questions">Livraison et questions</Link>
                </li>
                <li>
                  <Link href="/contact">Écrire à Sylvie</Link>
                </li>
                <li>
                  <Link href="/retractation">Me rétracter</Link>
                </li>
                {e.facebook && (
                  <li>
                    <a href={e.facebook} rel="noopener">
                      Facebook
                    </a>
                  </li>
                )}
                {e.instagram && (
                  <li>
                    <a href={e.instagram} rel="noopener">
                      Instagram
                    </a>
                  </li>
                )}
              </ul>
            </nav>
            <div className={s.nouvelles}>
              <h2>Des nouvelles</h2>
              <p>Les nouveaux colliers et les dates des marchés. Quelques mails par an, pas plus.</p>
              <FormulaireNouvelles />
            </div>
          </div>
          <div className={s.legal}>
            <p>
              {e.nom}, {e.gerante}
              {e.ville && <>, {[e.rue, `${e.codePostal} ${e.ville}`].filter(Boolean).join(", ")}</>}
              {e.bce && <>. TVA BE&nbsp;{e.bce}</>}
            </p>
            <ul>
              <li>
                <Link href="/conditions">Conditions de vente</Link>
              </li>
              <li>
                <Link href="/confidentialite">Vie privée</Link>
              </li>
              <li>
                <Link href="/mentions-legales">Mentions légales</Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
