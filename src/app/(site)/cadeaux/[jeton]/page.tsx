import type { Metadata } from "next";
import Link from "next/link";
import { effacerRappel } from "@/actions/clients";
import { nommerRappel, rappelParJeton } from "@/metier/relations";
import { jourAnnuel } from "@/outils/format";

export const metadata: Metadata = { title: "Votre pense-bête", robots: { index: false } };

export default async function UnRappel({ params }: PageProps<"/cadeaux/[jeton]">) {
  const r = rappelParJeton((await params).jeton);
  return (
    <div className="contenu etroit page prose">
      {r ? (
        <>
          <h1>{nommerRappel(r)}</h1>
          <p>
            On vous écrit chaque année deux semaines avant le {jourAnnuel(r.jour, r.mois)}, à {r.email}.
          </p>
          <form action={effacerRappel.bind(null, r.jeton)}>
            <button className="bouton clair">Effacer ce pense-bête</button>
          </form>
        </>
      ) : (
        <>
          <h1>Pense-bête effacé</h1>
          <p>
            On ne vous écrira plus pour cette date. <Link href="/cadeaux">En noter une autre</Link> ?
          </p>
        </>
      )}
    </div>
  );
}
