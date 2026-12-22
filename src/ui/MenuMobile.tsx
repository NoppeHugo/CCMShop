"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import type { LienMenu } from "./EnTete";
import s from "./EnTete.module.css";
import { Icone } from "./icones";
import m from "./MenuMobile.module.css";

/** Le menu du téléphone : une feuille reine-claude, des mots très grands. */
export function MenuMobile({ liens }: { liens: LienMenu[] }) {
  const boite = useRef<HTMLDialogElement>(null);
  const chemin = usePathname();
  const fermer = () => boite.current?.close();
  return (
    <>
      <button type="button" className={s.languette} onClick={() => boite.current?.showModal()} aria-haspopup="dialog">
        <Icone nom="menu" taille={22} />
        Menu
      </button>
      <dialog ref={boite} className={m.feuille} aria-label="Menu" onClick={(e) => e.target === e.currentTarget && fermer()}>
        <div className={m.dedans}>
          <button type="button" className={s.languette} onClick={fermer}>
            <Icone nom="croix" taille={22} />
            Fermer
          </button>
          <ul>
            <li>
              <Link href="/" onClick={fermer} aria-current={chemin === "/" ? "page" : undefined}>
                Accueil
              </Link>
            </li>
            {liens.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={fermer} aria-current={chemin.startsWith(l.href) ? "page" : undefined}>
                  {l.nom}
                </Link>
              </li>
            ))}
          </ul>
          <img src="/marque/pot.svg" alt="" width={972} height={1032} />
        </div>
      </dialog>
    </>
  );
}
