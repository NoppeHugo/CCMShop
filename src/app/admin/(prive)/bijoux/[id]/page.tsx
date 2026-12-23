import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { enleverVue3d } from "@/actions/gestion/atelier";
import { changerStatut, dupliquerBijou, effacerBijou } from "@/actions/gestion/bijoux";
import { piecesVendues } from "@/metier/bijoux";
import { bijouParId } from "@/metier/catalogue";
import { piecesDe } from "@/metier/creations";
import { dateLongue, pluriel } from "@/outils/format";
import { exigerAdmin } from "@/securite/session";
import { ApercuCollier } from "@/ui/gestion/ApercuCollier";
import { Bouton } from "@/ui/gestion/Bouton";
import { FicheBijou } from "@/ui/gestion/FicheBijou";
import { StatutBijou } from "@/ui/gestion/StatutBijou";
import { Tete } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";
import { Partager } from "@/ui/Partager";
import s from "../bijoux.module.css";
import { departFiche } from "../outils";

export async function generateMetadata({ params }: PageProps<"/admin/bijoux/[id]">): Promise<Metadata> {
  await exigerAdmin();
  return { title: bijouParId(Number((await params).id))?.nom ?? "Bijou" };
}

export default async function PageBijou({ params }: PageProps<"/admin/bijoux/[id]">) {
  await exigerAdmin();
  const b = bijouParId(Number((await params).id));
  if (!b) notFound();
  const vendus = piecesVendues(b.id);
  const pieces = b.composition && piecesDe(b.composition);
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

      <section className={`g-bloc ${s.en3d}`} aria-labelledby="en-3d" data-fait={pieces ? true : undefined}>
        {b.composition && pieces && <ApercuCollier composition={b.composition} pieces={pieces} />}
        <div>
          <h2 id="en-3d">En 3D</h2>
          <p>{pieces ? "Les clients peuvent le faire tourner, le voir porté, et partir de lui pour composer le leur." : "Refaites-le perle par perle dans l'atelier\u00a0: les clients pourront le faire tourner et le voir porté."}</p>
          <div className="g-boutons">
            <Link href={`/admin/bijoux/${b.id}/3d`} className="bouton petit clair">
              <Icone nom={pieces ? "crayon" : "tourner"} taille={22} />
              {pieces ? "La changer" : "Le refaire en 3D"}
            </Link>
            {pieces && (
              <Bouton action={enleverVue3d.bind(null, b.id)} className="lien-simple" question="Enlever la vue 3D&nbsp;? Les photos restent." oui="L'enlever">
                L&apos;enlever
              </Bouton>
            )}
          </div>
        </div>
      </section>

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
