import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { bijouParId } from "@/metier/catalogue";
import { prix } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import { exigerAdmin } from "@/securite/session";
import { Partager } from "@/ui/Partager";
import s from "../../bijoux.module.css";

export const metadata: Metadata = { title: "C'est en ligne" };

/** Juste après une première mise en ligne : le bon moment pour le montrer à ses amis Facebook. */
export default async function EnLigne({ params }: PageProps<"/admin/bijoux/[id]/en-ligne">) {
  await exigerAdmin();
  const b = bijouParId(Number((await params).id));
  if (!b) notFound();
  if (b.statut !== "en_ligne") redirect(`/admin/bijoux/${b.id}`);
  return (
    <div className={`g-page ${s.fete}`}>
      <h1>{b.nom} est en ligne&nbsp;!</h1>
      <figure className={s.polaroid}>
        <img src={cheminPhoto(b.photos[0]!.fichier, 800)} alt="" />
        <figcaption className="main">{prix(b.prixCents)}</figcaption>
      </figure>
      <div className={s.suite}>
        <p>Un bijou qui vient d&apos;arriver se vend mieux quand on en parle. Vos amis Facebook sont les premiers à prévenir.</p>
        <Partager titre={b.nom} texte={`${b.nom}, ${prix(b.prixCents)}. Il vient d'arriver dans la boutique\u00a0!`} chemin={`/boutique/${b.slug}`} mot="Le partager" className="bouton" />
        <Link href="/admin/bijoux/nouveau" className="bouton soleil">
          Ajouter un autre bijou
        </Link>
        <Link href="/admin/bijoux" className="lien-simple">
          Retour aux bijoux
        </Link>
      </div>
    </div>
  );
}
