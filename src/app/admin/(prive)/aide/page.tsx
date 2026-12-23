import type { Metadata } from "next";
import Link from "next/link";
import { exigerAdmin } from "@/securite/session";
import { sendcloudBranche } from "@/services/envois";
import { ImprimerRecettes } from "@/ui/gestion/ImprimerRecettes";
import { Tete } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";
import s from "./aide.module.css";
import { recettes } from "./recettes";

export const metadata: Metadata = { title: "Mode d'emploi" };

export default async function Aide() {
  await exigerAdmin();
  return (
    <div className="g-page">
      <Tete titre="Mode d'emploi" sous="Des recettes courtes. Touchez celle qu'il vous faut.">
        <ImprimerRecettes />
      </Tete>
      <div className={`g-pile serree ${s.recettes}`}>
        {recettes({ sendcloud: sendcloudBranche() }).map((r) => (
          <details key={r.cle} className={`g-plus ${s.recette}`}>
            <summary>
              <Icone nom={r.icone} taille={28} />
              <h2>{r.titre}</h2>
            </summary>
            <ol className={s.fil}>
              {r.etapes.map((e, i) => (
                <li key={i}>
                  <span>{e}</span>
                </li>
              ))}
            </ol>
            <Link href={r.ou.href} className="bouton petit clair pas-imprimer">
              {r.ou.nom}
              <Icone nom="droite" taille={20} />
            </Link>
          </details>
        ))}
      </div>
      <section className="g-bloc soleil" style={{ marginTop: 26 }}>
        <h2>Quelque chose ne va pas&nbsp;?</h2>
        <p>Faites une capture de l&apos;écran et envoyez-la à Hugo. Une copie de toute la boutique est faite chaque nuit&nbsp;: même une grosse bêtise se rattrape.</p>
      </section>
    </div>
  );
}
