import type { Metadata } from "next";
import Link from "next/link";
import { atelierOuvert } from "@/metier/creations";
import { lireReglages } from "@/metier/reglages";
import { marchesAVenir } from "@/metier/relations";
import { enFrancais } from "@/outils/format";
import { cheminPhoto, jeuPhotos } from "@/outils/photo";
import { Cahier } from "@/ui/Cahier";
import s from "./atelier.module.css";

export const metadata: Metadata = { title: "L'atelier de Sylvie", description: "Qui enfile les perles\u00a0? Sylvie, à Luingne, près de Mouscron." };

export default function Atelier() {
  const { histoire, entreprise: e } = lireReglages();
  const prenom = e.gerante.split(" ")[0];
  return (
    <div className={`contenu page ${s.atelier}`}>
      <div className={s.haut}>
        <Cahier>
          <h1>{histoire.titre}</h1>
          {histoire.texte.split(/\n{2,}/).map((p, i) => (
            <p key={i}>{enFrancais(p)}</p>
          ))}
          <p className="main" style={{ fontSize: "2rem", lineHeight: 1.5 }}>
            {prenom}
          </p>
        </Cahier>
        <figure className={s.cliche}>
          {histoire.photo ? (
            <img src={cheminPhoto(histoire.photo, 800)} srcSet={jeuPhotos(histoire.photo)} sizes="(max-width: 900px) 80vw, 420px" alt={`${e.gerante}, dans son atelier`} />
          ) : (
            <img src="/marque/pot.svg" alt="" width={972} height={1032} className={s.pot} />
          )}
        </figure>
      </div>
      <ul className={s.suite}>
        {marchesAVenir(1).length > 0 && (
          <li>
            <Link href="/marches">Où croiser {prenom}&nbsp;: les prochains marchés</Link>
          </li>
        )}
        {atelierOuvert() && (
          <li>
            <Link href="/composer">Fouiller dans ses perles et composer un collier</Link>
          </li>
        )}
        <li>
          <Link href="/contact">Lui écrire un mot</Link>
        </li>
      </ul>
    </div>
  );
}
