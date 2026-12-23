import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { enleverIdee, mettreIdeeDevant } from "@/actions/gestion/atelier";
import { deQuoiMonter } from "@/metier/composition";
import { etatCreation, lireAtelier, modeleParId, modelesDisponibles, tousLesModeles } from "@/metier/creations";
import { exigerAdmin } from "@/securite/session";
import { AtelierIdee } from "@/ui/gestion/AtelierGestion";
import { Bouton } from "@/ui/gestion/Bouton";
import { Tete } from "@/ui/gestion/Tete";

export async function generateMetadata({ params }: PageProps<"/admin/modeles/[id]">): Promise<Metadata> {
  await exigerAdmin();
  return { title: modeleParId(Number((await params).id))?.nom || "Une idée" };
}

export default async function UneIdee({ params }: PageProps<"/admin/modeles/[id]">) {
  await exigerAdmin();
  const c = modeleParId(Number((await params).id));
  if (!c) notFound();
  const reserve = lireAtelier();
  const { probleme } = etatCreation(c, reserve);
  const premiere = tousLesModeles()[0]?.creation.id === c.id;
  return (
    <div className="g-page large">
      <Tete titre={c.nom || "Une idée"} retour={{ href: "/admin/modeles", nom: "Idées de départ" }} />
      {probleme && (
        <p className="avis alerte" style={{ marginBottom: 20 }}>
          Les clients ne la voient pas en ce moment. {probleme} Ce qui manque n&apos;est plus sur le fil ci-dessous&nbsp;: <Link href="/admin/stock">remplissez le stock</Link>, ou changez l&apos;idée.
        </p>
      )}
      {deQuoiMonter(reserve) && <AtelierIdee id={c.id} reserve={reserve} depart={c.composition} nom={c.nom} modeles={modelesDisponibles().filter((m) => m.jeton !== c.jeton)} />}
      <div className="g-boutons" style={{ marginTop: 26 }}>
        {!premiere && (
          <Bouton action={mettreIdeeDevant.bind(null, c.id)} className="bouton petit clair" icone="haut">
            La mettre en premier
          </Bouton>
        )}
        <Bouton action={enleverIdee.bind(null, c.id)} className="bouton petit clair" icone="poubelle" question="Ne plus la proposer&nbsp;? Les clients qui l'ont déjà choisie gardent leur collier." oui="Oui, l'enlever">
          L&apos;enlever
        </Bouton>
      </div>
    </div>
  );
}
