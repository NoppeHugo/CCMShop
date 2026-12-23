import type { Metadata } from "next";
import Link from "next/link";
import { nePlusRecevoir, resterInscrit } from "@/actions/clients";
import { abonneParJeton } from "@/metier/relations";

export const metadata: Metadata = { title: "Ne plus recevoir nos mails", robots: { index: false } };

export default async function Desinscription({ params }: PageProps<"/desinscription/[jeton]">) {
  const { jeton } = await params;
  const a = abonneParJeton(jeton);
  const parti = a && a.desinscritLe !== null && a.origine !== "client";
  return (
    <div className="contenu etroit page prose">
      {!a ? (
        <>
          <h1>Ce lien ne marche plus</h1>
          <p>
            <Link href="/contact">Écrivez-nous</Link> et on vous retire de la liste nous-mêmes.
          </p>
        </>
      ) : parti ? (
        <>
          <h1>C&apos;est fait</h1>
          <p>On n&apos;écrira plus à {a.email}, sauf pour une commande que vous passez.</p>
          <form action={resterInscrit.bind(null, jeton)}>
            <button className="lien-simple">Oups, je voulais rester</button>
          </form>
        </>
      ) : (
        <>
          <h1>Ne plus recevoir nos mails&nbsp;?</h1>
          <p>Il ne partira plus rien vers {a.email}, à part ce qui concerne vos commandes.</p>
          <form action={nePlusRecevoir.bind(null, jeton)}>
            <button className="bouton">Ne plus m&apos;écrire</button>
          </form>
        </>
      )}
    </div>
  );
}
