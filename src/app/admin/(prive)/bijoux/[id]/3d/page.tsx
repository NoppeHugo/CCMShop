import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { bijouParId } from "@/metier/catalogue";
import { deQuoiMonter } from "@/metier/composition";
import { atelierSansCompter } from "@/metier/creations";
import { exigerAdmin } from "@/securite/session";
import { AtelierBijou } from "@/ui/gestion/AtelierGestion";
import { Tete, Vide } from "@/ui/gestion/Tete";

export const metadata: Metadata = { title: "Un bijou en 3D" };

export default async function BijouEn3D({ params }: PageProps<"/admin/bijoux/[id]/3d">) {
  await exigerAdmin();
  const b = bijouParId(Number((await params).id));
  if (!b) notFound();
  const reserve = atelierSansCompter(b.composition);
  return (
    <div className="g-page large">
      <Tete titre={`${b.nom} en 3D`} retour={{ href: `/admin/bijoux/${b.id}`, nom: b.nom }} sous="Enfilez les mêmes perles que sur la photo. Le stock ne compte pas ici&nbsp;: ce collier est déjà fait." />
      {deQuoiMonter(reserve) ? (
        <AtelierBijou id={b.id} reserve={reserve} depart={b.composition} photo={b.photos[0]?.fichier ?? null} />
      ) : (
        <Vide mot="Pour refaire un collier en 3D, il faut d’abord encoder ses perles, un fil et un fermoir.">
          <Link href="/admin/perles" className="bouton">
            Mes perles et fournitures
          </Link>
        </Vide>
      )}
    </div>
  );
}
