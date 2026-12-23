import type { Metadata } from "next";
import Link from "next/link";
import { listerCategories, tousLesBijoux } from "@/metier/catalogue";
import { prix } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import { exigerAdmin } from "@/securite/session";
import { StatutBijou } from "@/ui/gestion/StatutBijou";
import { Tete, Vide } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";
import s from "./bijoux.module.css";

export const metadata: Metadata = { title: "Bijoux" };

const LISTES = [
  { cle: "en_ligne", nom: "En vente", vide: "Aucun bijou en vente pour l’instant." },
  { cle: "brouillon", nom: "Pas encore en ligne", vide: "Rien en attente." },
  { cle: "archive", nom: "Rangés", vide: "Rien de rangé. Les bijoux que vous ne vendez plus viendront ici." },
] as const;

export default async function PageBijoux({ searchParams }: PageProps<"/admin/bijoux">) {
  await exigerAdmin();
  const { liste } = await searchParams;
  const actuels = tousLesBijoux();
  const parStatut = { en_ligne: actuels.filter((b) => b.statut === "en_ligne"), brouillon: actuels.filter((b) => b.statut === "brouillon"), archive: tousLesBijoux({ archives: true }) };
  const choisie = LISTES.find((l) => l.cle === liste) ?? LISTES[0];
  const bijoux = parStatut[choisie.cle];
  const rayons = listerCategories().length;
  return (
    <div className="g-page large">
      <Tete titre="Bijoux">
        <Link href="/admin/bijoux/nouveau" className="bouton">
          <Icone nom="photo" />
          Ajouter
        </Link>
      </Tete>
      <nav className="g-filtres" aria-label="Quels bijoux">
        {LISTES.map((l) => (
          <Link key={l.cle} href={l.cle === "en_ligne" ? "/admin/bijoux" : `/admin/bijoux?liste=${l.cle}`} className="languette" aria-current={l === choisie ? "page" : undefined}>
            {l.nom}
            {parStatut[l.cle].length > 0 && <span className={s.combien}>{parStatut[l.cle].length}</span>}
          </Link>
        ))}
      </nav>
      {bijoux.length === 0 ? (
        <Vide mot={choisie.vide}>
          {choisie.cle !== "archive" && (
            <Link href="/admin/bijoux/nouveau" className="lien-simple">
              Ajouter un bijou
            </Link>
          )}
        </Vide>
      ) : (
        <ul className={s.etal}>
          {bijoux.map((b) => (
            <li key={b.id}>
              <Link href={`/admin/bijoux/${b.id}`} data-parti={b.stock === 0 || undefined}>
                <span className={s.photo}>
                  {b.photos[0] ? <img src={cheminPhoto(b.photos[0].fichier, 400)} alt="" loading="lazy" /> : <Icone nom="photo" taille={38} />}
                  <StatutBijou b={b} />
                </span>
                <strong>{b.nom}</strong>
                <span className="prix">{b.prixCents ? prix(b.prixCents) : "Pas de prix"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p style={{ marginTop: 28 }}>
        <Link href="/admin/bijoux/rayons" className="lien-simple">
          {rayons ? "Ranger les rayons de la boutique" : "Créer des rayons"}
        </Link>
      </p>
    </div>
  );
}
