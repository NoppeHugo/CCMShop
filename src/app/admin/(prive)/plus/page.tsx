import type { Metadata } from "next";
import Link from "next/link";
import { nombreNonLus } from "@/metier/relations";
import { exigerAdmin } from "@/securite/session";
import { Deconnexion } from "@/ui/gestion/Deconnexion";
import { TIROIRS } from "@/ui/gestion/entrees";
import { Tete } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";
import s from "./plus.module.css";

export const metadata: Metadata = { title: "Plus" };

/** Le meuble de l'arrière-boutique : tout ce qui n'a pas besoin d'être sous le pouce. */
export default async function Plus() {
  const u = await exigerAdmin();
  const nonLus = nombreNonLus();
  return (
    <div className="g-page">
      <Tete titre="Tout le reste" />
      <div className="g-pile">
        {TIROIRS.map((t) => (
          <section key={t.nom}>
            <h2 className={s.nom}>{t.nom}</h2>
            <ul className={s.meuble}>
              {t.entrees.map((e) => (
                <li key={e.href}>
                  <Link href={e.href} className={s.tiroir}>
                    <span className={s.etiquette}>
                      <Icone nom={e.icone} taille={24} />
                      <strong>{e.nom}</strong>
                    </span>
                    <span className={s.aide}>{e.aide}</span>
                    {e.href === "/admin/messages" && nonLus > 0 && (
                      <span className={`g-compte ${s.compte}`}>
                        {nonLus}
                        <span className="lecteur-seul"> à lire</span>
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="g-boutons" style={{ marginTop: 30 }}>
        <Link href="/" className="bouton petit clair">
          <Icone nom="oeil" taille={22} />
          Voir la boutique
        </Link>
        <Deconnexion />
      </div>
      <p className="discret" style={{ marginTop: 18 }}>
        Vous êtes connectée avec {u.email}.
      </p>
    </div>
  );
}
