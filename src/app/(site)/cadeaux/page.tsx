import type { Metadata } from "next";
import Link from "next/link";
import { bijouxEnLigne } from "@/metier/catalogue";
import { atelierOuvert } from "@/metier/creations";
import { lireReglages } from "@/metier/reglages";
import { prix } from "@/outils/format";
import { Etagere } from "@/ui/Etagere";
import s from "./cadeaux.module.css";
import { PenseBete } from "./PenseBete";

export const metadata: Metadata = { title: "À offrir", description: "Emballage, mot écrit à la main, envoi direct chez la personne, et un pense-bête pour ne plus oublier la date." };

export default async function Cadeaux({ searchParams }: PageProps<"/cadeaux">) {
  const { cadeau, entreprise, marketing } = lireReglages();
  const enStock = bijouxEnLigne().filter((b) => b.stock > 0);
  const { budget } = await searchParams;
  // Trois budgets autour des prix du moment, seulement s'ils séparent vraiment les bijoux.
  const paliers = [30, 40, 50].filter((p) => enStock.some((b) => b.prixCents <= p * 100) && enStock.some((b) => b.prixCents > p * 100));
  const choisi = paliers.find((p) => String(p) === budget);
  const idees = enStock.filter((b) => !choisi || b.prixCents <= choisi * 100).slice(0, choisi ? 12 : 4);
  const prenom = entreprise.gerante.split(" ")[0];
  return (
    <>
      <div className="contenu page">
        <h1>À offrir</h1>
        <ol className={s.etapes}>
          {cadeau.actif && (
            <li>
              <h2>On l&apos;emballe</h2>
              <p>{cadeau.prixCents > 0 ? `Papier, ruban et petite boîte pour ${prix(cadeau.prixCents)}.` : "Papier, ruban et petite boîte, c'est offert."} Cochez la case dans le panier.</p>
            </li>
          )}
          <li>
            <h2>On écrit votre mot</h2>
            <p>Vous le tapez, {prenom} le recopie à la main sur une carte.</p>
          </li>
          <li>
            <h2>On l&apos;envoie chez la personne</h2>
            <p>Directement chez elle si vous voulez. Aucun prix dans le colis&nbsp;: la facture arrive dans vos mails.</p>
          </li>
        </ol>

        {idees.length > 0 && (
          <section className={s.idees} aria-labelledby="idees">
            <h2 id="idees">Des idées</h2>
            {paliers.length > 0 && (
              <nav className={s.budgets} aria-label="Budget">
                <Link href="/cadeaux#idees" className="languette" aria-current={choisi ? undefined : "page"} scroll={false}>
                  Tous les budgets
                </Link>
                {paliers.map((p) => (
                  <Link key={p} href={`/cadeaux?budget=${p}#idees`} className="languette" aria-current={choisi === p ? "page" : undefined} scroll={false}>
                    Jusqu&apos;à {p} €
                  </Link>
                ))}
              </nav>
            )}
            <Etagere bijoux={idees} />
          </section>
        )}
        {atelierOuvert() && (
          <p className={s.composer}>
            Vous connaissez ses couleurs préférées&nbsp;? <Link href="/composer">Composez-lui un collier</Link>.
          </p>
        )}
      </div>
      {marketing.rappelsActifs && (
        <section className={s.pense}>
          <div className={`contenu ${s.penseDedans}`}>
            <div>
              <h2>Le pense-bête</h2>
              <p>L&apos;anniversaire de Mamie, la fête des mères, vos dix ans de mariage. Notez la date une fois&nbsp;: on vous écrit deux semaines avant, chaque année. C&apos;est gratuit, et ça s&apos;efface d&apos;un clic.</p>
            </div>
            <PenseBete />
          </div>
        </section>
      )}
    </>
  );
}
