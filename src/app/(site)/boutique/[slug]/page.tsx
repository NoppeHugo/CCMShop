import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { bijouParSlug, bijouxVoisins } from "@/metier/catalogue";
import { atelierOuvert, piecesDe } from "@/metier/creations";
import { lireReglages } from "@/metier/reglages";
import { enFrancais, pluriel, prix } from "@/outils/format";
import { cheminPartage, cheminPhoto } from "@/outils/photo";
import { lienAbsolu } from "@/outils/site";
import { Etagere } from "@/ui/Etagere";
import { Icone } from "@/ui/icones";
import { Partager } from "@/ui/Partager";
import { Achat } from "./Achat";
import { Galerie } from "./Galerie";
import s from "./fiche.module.css";

export async function generateMetadata({ params }: PageProps<"/boutique/[slug]">): Promise<Metadata> {
  const b = bijouParSlug((await params).slug);
  if (!b) return {};
  const description = (b.description || `${b.nom}, un collier fait main par Sylvie, à Luingne.`).replace(/\s+/g, " ").slice(0, 160);
  const images = b.photos.slice(0, 1).map((p) => ({ url: cheminPartage(p.fichier), width: 1200, height: 1200, alt: b.nom }));
  return {
    title: b.nom,
    description,
    alternates: { canonical: `/boutique/${b.slug}` },
    openGraph: { title: `${b.nom}, ${prix(b.prixCents)}`, description, url: `/boutique/${b.slug}`, images },
  };
}

export default async function Fiche({ params }: PageProps<"/boutique/[slug]">) {
  const b = bijouParSlug((await params).slug);
  if (!b) notFound();
  const { entreprise: e, livraison, boutique } = lireReglages();
  const belgique = livraison.zones.find((z) => z.pays === "BE" && z.actif);
  const voisins = bijouxVoisins(b);
  const pieces = b.composition && piecesDe(b.composition);
  const collier = b.composition && pieces ? { composition: b.composition, pieces } : null;
  // Qui aime un collier l'aimerait peut-être en bleu : l'atelier part de celui-ci.
  const aRefaire = collier !== null && atelierOuvert();
  const etiquette = [
    { terme: "Ingrédients", texte: b.matieres },
    { terme: "Contenance", texte: b.dimensions },
    { terme: "Poids net", texte: `${b.poidsGrammes} g` },
    { terme: "Conservation", texte: b.entretien },
    { terme: "Fabriqué par", texte: [e.gerante, [e.rue, `${e.codePostal} ${e.ville}`].filter(Boolean).join(", "), e.email].filter(Boolean).join("\n") },
  ].filter((l) => l.texte);

  const donnees = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: b.nom,
    description: b.description || undefined,
    image: b.photos.map((p) => lienAbsolu(cheminPhoto(p.fichier, 1600))),
    brand: { "@type": "Brand", name: e.nom },
    offers: {
      "@type": "Offer",
      price: (b.prixCents / 100).toFixed(2),
      priceCurrency: "EUR",
      availability: `https://schema.org/${b.stock > 0 ? "InStock" : "SoldOut"}`,
      url: lienAbsolu(`/boutique/${b.slug}`),
    },
  };

  return (
    <div className="contenu page">
      <Link href={b.categorie ? `/boutique?rayon=${b.categorie.slug}` : "/boutique"} className={s.retour}>
        <Icone nom="gauche" taille={20} />
        {b.categorie?.nom ?? "La boutique"}
      </Link>

      <article className={s.fiche}>
        <Galerie nom={b.nom} photos={b.photos.map((p) => ({ fichier: p.fichier, largeur: p.largeur, hauteur: p.hauteur }))} collier={collier} />

        <div className={s.texte}>
          <h1>{b.nom}</h1>
          <p className={s.tarif}>
            <span className={`prix ${s.montant}`}>{prix(b.prixCents)}</span>
            {b.pieceUnique && <span className="pastille">Pièce unique</span>}
          </p>

          {b.stock > 0 ? (
            <Achat
              nom={b.nom}
              photo={b.photos[0] ? cheminPhoto(b.photos[0].fichier, 400) : null}
              variantes={b.variantes.map((v) => ({ id: v.id, nom: v.nom, stock: v.stock }))}
            />
          ) : (
            <div className="avis soleil">
              <p>
                <strong>Celui-ci est parti.</strong> Sylvie peut souvent en refaire un dans le même esprit.
              </p>
              <p className={s.suites}>
                {aRefaire && <Link href={`/composer?bijou=${b.slug}`}>Le refaire dans l&apos;atelier 3D</Link>}
                <Link href={`/contact?sujet=${encodeURIComponent(`Un collier comme «\u00a0${b.nom}\u00a0»`)}`}>Lui demander</Link>
              </p>
            </div>
          )}

          {aRefaire && b.stock > 0 && (
            <Link href={`/composer?bijou=${b.slug}`} className={`lien-simple ${s.refaire}`}>
              <Icone nom="crayon" taille={22} />
              Changer ses perles dans l&apos;atelier 3D
            </Link>
          )}

          {b.description && (
            <div className={`prose ${s.description}`}>
              {b.description.split(/\n{2,}/).map((p, i) => (
                <p key={i}>{enFrancais(p)}</p>
              ))}
            </div>
          )}

          <ul className={s.pratique}>
            <li>
              <Icone nom="colis" />
              {boutique.vacances
                ? "L'atelier est en pause\u00a0: le colis partira au retour de Sylvie."
                : boutique.delaiJours > 0
                  ? `Emballé et posté sous ${pluriel(boutique.delaiJours, "jour ouvrable", "jours ouvrables")}`
                  : "Emballé et posté le jour même"}
            </li>
            {belgique && (
              <li>
                <Icone nom="camion" />
                Livraison en Belgique {prix(Math.min(belgique.domicileCents, belgique.optionRelais ? belgique.relaisCents : Infinity))}
                {belgique.offerteDesCents > 0 && `, offerte dès ${prix(belgique.offerteDesCents)}`}
              </li>
            )}
            <li>
              <Icone nom="retour" />
              14 jours pour changer d&apos;avis
            </li>
          </ul>
          <Partager titre={b.nom} chemin={`/boutique/${b.slug}`} />
        </div>
      </article>

      <section className={`etiquette ${s.etiquette}`} aria-labelledby="etiquette">
        <h2 id="etiquette">Sur l&apos;étiquette</h2>
        <dl>
          {etiquette.map((l) => (
            <div key={l.terme}>
              <dt>{l.terme}</dt>
              <dd>{l.texte}</dd>
            </div>
          ))}
        </dl>
        <p className={`main ${s.fait}`}>Fait main à {e.ville}</p>
      </section>

      {voisins.length > 0 && (
        <section className={s.voisins}>
          <h2>Sur la même étagère</h2>
          <Etagere bijoux={voisins} />
        </section>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(donnees).replace(/</g, "\\u003c") }} />
    </div>
  );
}
