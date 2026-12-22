import Link from "next/link";
import { BoutonPanier } from "./BoutonPanier";
import s from "./EnTete.module.css";
import { Icone } from "./icones";
import { MenuMobile } from "./MenuMobile";

export type LienMenu = { href: string; nom: string };

/** Une nappe vichy, des étiquettes cousues, et le pot qui pend au milieu comme un pendentif. */
export function EnTete({ composer, marches }: { composer: boolean; marches: boolean }) {
  const gauche: LienMenu[] = [{ href: "/boutique", nom: "La boutique" }, ...(composer ? [{ href: "/composer", nom: "Composer le mien" }] : [])];
  const menu: LienMenu[] = [
    ...gauche,
    { href: "/cadeaux", nom: "À offrir" },
    { href: "/atelier", nom: "L'atelier" },
    ...(marches ? [{ href: "/marches", nom: "Les marchés" }] : []),
    { href: "/questions", nom: "Livraison et questions" },
    { href: "/contact", nom: "Écrire à Sylvie" },
  ];
  return (
    <header className={`${s.entete} pas-imprimer`}>
      <nav className={s.cote} aria-label="Boutique">
        <MenuMobile liens={menu} />
        {gauche.map((l) => (
          <Link key={l.href} href={l.href} className={`${s.languette} ${s.bureau}`}>
            {l.nom}
          </Link>
        ))}
      </nav>
      <Link href="/" className={s.pot} aria-label="Colliers-Colliers Maison, accueil">
        <img src="/marque/pot-decoupe.svg" alt="" width={972} height={1032} />
      </Link>
      <div className={`${s.cote} ${s.droite}`}>
        <Link href="/atelier" className={`${s.languette} ${s.bureau}`}>
          L'atelier
        </Link>
        <BoutonPanier className={s.languette} icone={<Icone nom="panier" taille={22} />} />
      </div>
    </header>
  );
}
