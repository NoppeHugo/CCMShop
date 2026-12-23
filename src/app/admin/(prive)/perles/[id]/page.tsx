import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { effacerPerle } from "@/actions/gestion/perles";
import { fournitureParId } from "@/metier/fournitures";
import { exigerAdmin } from "@/securite/session";
import { Bouton } from "@/ui/gestion/Bouton";
import { FichePerle } from "@/ui/gestion/FichePerle";
import { TYPES } from "@/ui/gestion/pieces";
import { Tete } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";
import { departPiece } from "../outils";

export async function generateMetadata({ params }: PageProps<"/admin/perles/[id]">): Promise<Metadata> {
  await exigerAdmin();
  return { title: fournitureParId(Number((await params).id))?.nom ?? "Fourniture" };
}

export default async function PagePiece({ params }: PageProps<"/admin/perles/[id]">) {
  await exigerAdmin();
  const f = fournitureParId(Number((await params).id));
  if (!f) notFound();
  const genre = TYPES.find((t) => t.cle === f.type)!;
  return (
    <div className="g-page large">
      <Tete titre={f.nom} retour={{ href: `/admin/perles?type=${f.type}`, nom: genre.nom }} sous={f.exemple ? "C'est un exemple. En l'enregistrant, vous en faites une vraie." : undefined}>
        {!f.actif && <span className="pastille blanche">De côté</span>}
      </Tete>
      <FichePerle id={f.id} version={JSON.stringify(f)} {...departPiece(f.type, f)} />
      <div className="g-boutons" style={{ marginTop: 26 }}>
        <Link href={`/admin/perles/nouveau?depuis=${f.id}`} className="bouton petit clair">
          <Icone nom="copie" taille={22} />
          La même, dans une autre couleur
        </Link>
        <Bouton action={effacerPerle.bind(null, f.id)} className="bouton petit clair" icone="poubelle" question="L'effacer pour de bon&nbsp;? On ne pourra pas revenir en arrière." oui="Oui, effacer">
          L&apos;effacer
        </Bouton>
      </div>
    </div>
  );
}
