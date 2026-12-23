import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { marcheParId } from "@/metier/relations";
import { jourCivil } from "@/outils/format";
import { exigerAdmin } from "@/securite/session";
import { FicheMarche } from "@/ui/gestion/FicheMarche";
import { Tete } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";

export const metadata: Metadata = { title: "Une date" };

export default async function UnMarche({ params }: PageProps<"/admin/marches/[id]">) {
  await exigerAdmin();
  const m = marcheParId(Number((await params).id));
  if (!m) notFound();
  const passe = m.fin < jourCivil();
  return (
    <div className="g-page">
      <Tete titre={m.nom} retour={{ href: "/admin/marches", nom: "Dates des marchés" }}>
        {passe && (
          <Link href={`/admin/marches/nouveau?depuis=${m.id}`} className="bouton petit">
            <Icone nom="repeter" taille={22} />
            J’y retourne
          </Link>
        )}
      </Tete>
      <FicheMarche id={m.id} passe={passe} depart={{ nom: m.nom, lieu: m.lieu, debut: m.debut, fin: m.fin, horaires: m.horaires, visible: m.visible }} />
    </div>
  );
}
