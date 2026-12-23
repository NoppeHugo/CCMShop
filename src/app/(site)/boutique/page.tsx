import type { Metadata } from "next";
import Link from "next/link";
import { bijouxEnLigne, listerCategories } from "@/metier/catalogue";
import { atelierOuvert } from "@/metier/creations";
import { Etagere } from "@/ui/Etagere";
import { Icone } from "@/ui/icones";
import s from "./boutique.module.css";

export async function generateMetadata({ searchParams }: PageProps<"/boutique">): Promise<Metadata> {
  const { rayon } = await searchParams;
  const categorie = listerCategories().find((c) => c.slug === rayon);
  return {
    title: categorie?.nom ?? "La boutique",
    description: "Tous les colliers faits main par Sylvie, à Luingne. Chaque pièce est enfilée et montée à l'atelier.",
    alternates: { canonical: categorie ? `/boutique?rayon=${categorie.slug}` : "/boutique" },
  };
}

export default async function Boutique({ searchParams }: PageProps<"/boutique">) {
  const { rayon } = await searchParams;
  const tous = bijouxEnLigne();
  // Un rayon vide ne sert à personne : il n'apparaît que quand il a quelque chose à montrer.
  const rayons = listerCategories().filter((c) => tous.some((b) => b.categorieId === c.id));
  const choisi = rayons.find((c) => c.slug === rayon);
  const bijoux = choisi ? tous.filter((b) => b.categorieId === choisi.id) : tous;

  return (
    <div className="contenu page">
      <div className={s.entete}>
        <h1>{choisi?.nom ?? "La boutique"}</h1>
        {rayons.length > 1 && (
          <nav aria-label="Rayons" className={s.rayons}>
            <Link href="/boutique" className="languette" aria-current={choisi ? undefined : "page"}>
              Tout
            </Link>
            {rayons.map((c) => (
              <Link key={c.id} href={`/boutique?rayon=${c.slug}`} className="languette" aria-current={c === choisi ? "page" : undefined}>
                {c.nom}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {bijoux.length > 0 ? (
        <Etagere bijoux={bijoux} titre="h2" />
      ) : (
        <p className={s.vide}>Les étagères sont vides. Sylvie est en train d&apos;enfiler la suite.</p>
      )}

      {atelierOuvert() && (
        <aside className={s.composer}>
          <h2>Pas tout à fait celui-là&nbsp;?</h2>
          <p>Choisissez le fil, les perles, le fermoir. Vous voyez votre collier en 3D pendant que vous l&apos;enfilez.</p>
          <Link href="/composer" className="bouton soleil">
            Composer le mien
            <Icone nom="droite" />
          </Link>
        </aside>
      )}
    </div>
  );
}
