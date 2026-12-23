import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { detaillerComposition, index } from "@/metier/composition";
import { creationParJeton, etatCreation, lireAtelier, piecesDe } from "@/metier/creations";
import { lireReglages } from "@/metier/reglages";
import { enumerer, pluriel, prix } from "@/outils/format";
import { cheminPartage, cheminPhoto, jeuPhotos } from "@/outils/photo";
import { Partager } from "@/ui/Partager";
import { Vue3D } from "@/ui/Vue3D";
import { AjouterCreation } from "./AjouterCreation";
import s from "./creation.module.css";

export async function generateMetadata({ params }: PageProps<"/creation/[jeton]">): Promise<Metadata> {
  const c = creationParJeton((await params).jeton);
  if (!c) return {};
  const titre = c.nom || "Un collier composé perle par perle";
  const description = "Composé sur le site de Colliers-Colliers Maison, enfilé à la main par Sylvie à Luingne.";
  return {
    title: titre,
    description,
    robots: { index: false },
    openGraph: { title: titre, description, images: c.apercu ? [{ url: cheminPartage(c.apercu), width: 1200, height: 1200, alt: titre }] : [] },
  };
}

export default async function UneCreation({ params }: PageProps<"/creation/[jeton]">) {
  const c = creationParJeton((await params).jeton);
  if (!c) notFound();
  const atelier = lireAtelier();
  const etat = etatCreation(c, atelier);
  const pieces = piecesDe(c.composition);
  const d = detaillerComposition(c.composition, index(pieces ?? atelier.fournitures));
  const { creation } = lireReglages();
  return (
    <div className="contenu page">
      <article className={s.page}>
        <figure className={s.photo} data-trois={pieces ? true : undefined}>
          {pieces ? <Vue3D nom={c.nom || "Ce collier"} collier={{ composition: c.composition, pieces }} image={c.apercu ? cheminPhoto(c.apercu, 1600) : null} /> : c.apercu ? <img src={cheminPhoto(c.apercu, 1600)} srcSet={jeuPhotos(c.apercu)} sizes="(max-width: 900px) 100vw, 640px" alt="" /> : <img src="/marque/pot.svg" alt="" />}
        </figure>
        <div className={s.texte}>
          <h1>{c.nom || "Un collier composé rien que pour ça"}</h1>
          <p className={s.phrase}>Quelqu&apos;un l&apos;a composé perle par perle. Sylvie n&apos;attend qu&apos;un signe pour l&apos;enfiler.</p>
          <p className={`prix ${s.prix}`}>{prix(etat.prixCents)}</p>
          {etat.probleme ? (
            <p className="avis soleil">
              On ne peut pas le monter tel quel aujourd&apos;hui&nbsp;: {etat.probleme.charAt(0).toLowerCase() + etat.probleme.slice(1)} Partez de celui-ci et changez une perle.
            </p>
          ) : (
            <AjouterCreation jeton={c.jeton} nom={c.nom || "Votre collier"} photo={c.apercu ? cheminPhoto(c.apercu, 400) : null} />
          )}
          {creation.active && (
            <Link href={`/composer?creation=${c.jeton}`} className={etat.probleme ? "bouton" : "bouton clair"}>
              Partir de celui-ci
            </Link>
          )}
          <Partager titre={c.nom || "Un collier composé"} chemin={`/creation/${c.jeton}`} />
        </div>
      </article>
      <section className={`etiquette ${s.recette}`} aria-labelledby="recette">
        <h2 id="recette">La recette</h2>
        <dl>
          <div>
            <dt>Longueur</dt>
            <dd>{d.longueurCm}&nbsp;cm</dd>
          </div>
          {d.aPreparer.length > 0 && (
            <div>
              <dt>{pluriel(c.composition.perles.length, "perle")}</dt>
              <dd>{enumerer(d.aPreparer.map((p) => `${p.nombre} × ${p.nom}`))}</dd>
            </div>
          )}
          {d.pendentif && (
            <div>
              <dt>Pendentif</dt>
              <dd>{d.pendentif}</dd>
            </div>
          )}
          <div>
            <dt>Fil</dt>
            <dd>{d.fil}</dd>
          </div>
          <div>
            <dt>Fermoir</dt>
            <dd>{d.fermoir}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
