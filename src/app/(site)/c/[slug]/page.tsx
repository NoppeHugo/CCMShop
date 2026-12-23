import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { campagneParSlug, decrireRemise, noterVisite, verifierCampagne } from "@/metier/campagnes";
import { atelierOuvert } from "@/metier/creations";
import { dateLongue, prix } from "@/outils/format";
import { GarderCode } from "./GarderCode";
import s from "./carte.module.css";

export const metadata: Metadata = { title: "Votre carte", robots: { index: false } };

/** Les messageries ouvrent le lien pour en montrer un aperçu : ce n'est pas une visite. */
const estUnRobot = (ua: string) => /bot|crawl|spider|preview|facebookexternalhit|whatsapp|slurp/i.test(ua);

const ACCROCHES = {
  marche: "Merci d'être passé au marché\u00a0!",
  colis: "Vous avez reçu un collier de Sylvie\u00a0?",
  mail: "Contente de vous revoir\u00a0!",
  autre: "Bienvenue\u00a0!",
};

export default async function Carte({ params }: PageProps<"/c/[slug]">) {
  const c = campagneParSlug((await params).slug);
  if (!c) notFound();
  const verdict = verifierCampagne(c);
  if (verdict.ok && !estUnRobot((await headers()).get("user-agent") ?? "")) noterVisite(c.id);
  const remise = decrireRemise(c);

  return (
    <section className={s.scene}>
      <div className={`etiquette ${s.carte}`}>
        <p className={`main ${s.accroche}`}>{c.titre || ACCROCHES[c.support]}</p>
        {verdict.ok ? (
          <>
            <GarderCode code={c.code} offre={remise} />
            <h1>{remise}</h1>
            <p className={s.message}>{c.message || "C'est pour votre prochaine commande. On a déjà rangé le code dans votre panier, il n'y a rien à taper."}</p>
            <p className={s.code}>
              Code <strong>{c.code}</strong>
              {c.minimumCents > 0 && <>, dès {prix(c.minimumCents)} d&apos;achat</>}
              {c.finLe && <>, jusqu&apos;au {dateLongue(c.finLe)}</>}
            </p>
          </>
        ) : (
          <>
            <h1>Trop tard, ou trop tôt</h1>
            <p className={s.message}>{verdict.raison} Les étagères, elles, sont toujours là.</p>
          </>
        )}
        <div className={s.boutons}>
          <Link href="/boutique" className="bouton">
            Voir les colliers
          </Link>
          {atelierOuvert() && (
            <Link href="/composer" className="bouton soleil">
              Composer le mien
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
