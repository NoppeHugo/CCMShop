import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { changerStatut, dupliquerBijou, effacerBijou } from "@/actions/gestion/bijoux";
import { piecesVendues } from "@/metier/bijoux";
import { bijouParId } from "@/metier/catalogue";
import { dateLongue, pluriel } from "@/outils/format";
import { exigerAdmin } from "@/securite/session";
import { Bouton } from "@/ui/gestion/Bouton";
import { FicheBijou } from "@/ui/gestion/FicheBijou";
import { StatutBijou } from "@/ui/gestion/StatutBijou";
import { Tete } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";
import { Partager } from "@/ui/Partager";
import { departFiche } from "../outils";

export async function generateMetadata({ params }: PageProps<"/admin/bijoux/[id]">): Promise<Metadata> {
  return { title: bijouParId(Number((await params).id))?.nom ?? "Bijou" };
}

export default async function PageBijou({ params }: PageProps<"/admin/bijoux/[id]">) {
  await exigerAdmin();
  const b = bijouParId(Number((await params).id));
  if (!b) notFound();
  const vendus = piecesVendues(b.id);
  return (
    <div className="g-page">
      <Tete
        titre={b.nom}
        retour={{ href: "/admin/bijoux", nom: "Bijoux" }}
        sous={[b.exemple && "C'est un exemple.", b.publieLe && `En ligne depuis le ${dateLongue(b.publieLe)}.`, vendus > 0 && `${pluriel(vendus, "pièce vendue", "pièces vendues")}.`].filter(Boolean).join(" ") || undefined}
      >
        <StatutBijou b={b} />
      </Tete>
      {b.statut === "en_ligne" && (
        <div className="g-boutons" style={{ marginBottom: 22 }}>
          <Link href={`/boutique/${b.slug}`} className="bouton petit clair">
            <Icone nom="oeil" taille={22} />
            Le voir en boutique
          </Link>
          <Partager titre={b.nom} chemin={`/boutique/${b.slug}`} mot="Le partager" className="bouton petit clair" />
        </div>
      )}

      <FicheBijou id={b.id} statut={b.statut} version={String(b.majLe.getTime())} {...departFiche(b)} />

      <div className="g-boutons" style={{ marginTop: 26 }}>
        <Bouton action={dupliquerBijou.bind(null, b.id)} className="bouton petit clair" icone="copie">
          Partir de lui pour un autre
        </Bouton>
        {b.statut === "en_ligne" && (
          <Bouton action={changerStatut.bind(null, b.id, "brouillon")} className="bouton petit clair" icone="oeil" question="Le retirer de la vente&nbsp;? Sa fiche reste ici.">
            Le retirer de la vente
          </Bouton>
        )}
        {b.statut !== "archive" && b.publieLe && (
          <Bouton action={changerStatut.bind(null, b.id, "archive")} className="bouton petit clair" icone="colis" question="Le ranger&nbsp;? Il quitte la boutique et cette liste, mais vous le retrouverez dans «&nbsp;Rangés&nbsp;».">
            Le ranger
          </Bouton>
        )}
        {b.statut === "archive" && (
          <Bouton action={changerStatut.bind(null, b.id, "en_ligne")} className="bouton petit" icone="haut">
            Le remettre en vente
          </Bouton>
        )}
        {(b.statut === "archive" || !b.publieLe) && (
          <Bouton action={effacerBijou.bind(null, b.id)} className="bouton petit clair" icone="poubelle" question="L'effacer pour de bon&nbsp;? On ne pourra pas revenir en arrière." oui="Oui, effacer">
            L&apos;effacer
          </Bouton>
        )}
      </div>
    </div>
  );
}
