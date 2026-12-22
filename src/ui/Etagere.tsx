import Link from "next/link";
import type { FicheBijou } from "@/metier/catalogue";
import { pluriel, prix } from "@/outils/format";
import { cheminPhoto, jeuPhotos } from "@/outils/photo";
import s from "./Etagere.module.css";

/** Les colliers rangés comme des bocaux au garde-manger : posés sur la planche, l'étiquette devant. */
export function Etagere({ bijoux, titre: Titre = "h3" }: { bijoux: FicheBijou[]; titre?: "h2" | "h3" }) {
  return (
    <ul className={s.etagere}>
      {bijoux.map((b, i) => {
        const [premiere, deuxieme] = b.photos;
        const parti = b.stock === 0;
        const couleurs = b.variantes.filter((v) => v.nom).length;
        return (
          <li key={b.id} className={s.place} data-parti={parti || undefined}>
            <Link href={`/boutique/${b.slug}`} className={s.lien}>
              <span className={s.photo}>
                {premiere ? (
                  <img src={cheminPhoto(premiere.fichier, 800)} srcSet={jeuPhotos(premiere.fichier)} sizes="(max-width: 700px) 46vw, (max-width: 1100px) 30vw, 280px" width={premiere.largeur} height={premiere.hauteur} alt="" loading={i < 4 ? "eager" : "lazy"} />
                ) : (
                  <img src="/marque/pot.svg" alt="" className={s.pot} loading="lazy" />
                )}
                {deuxieme && <img src={cheminPhoto(deuxieme.fichier, 800)} srcSet={jeuPhotos(deuxieme.fichier)} sizes="(max-width: 700px) 46vw, 280px" alt="" className={s.verso} loading="lazy" />}
              </span>
              <span className={s.prix}>
                <Titre className={s.nom}>{b.nom}</Titre>
                <span className={`prix ${s.montant}`}>{parti ? "Parti" : prix(b.prixCents)}</span>
              </span>
            </Link>
            {!parti && (b.pieceUnique || couleurs > 1) && (
              <span className={`pastille ${s.pastille} ${b.pieceUnique ? "" : "blanche"}`}>{b.pieceUnique ? "Pièce unique" : pluriel(couleurs, "couleur")}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
