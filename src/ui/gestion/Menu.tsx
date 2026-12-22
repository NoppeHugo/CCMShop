"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icone } from "@/ui/icones";
import { ONGLETS, TIROIRS, type Entree } from "./entrees";

type Comptes = { aPreparer: number; nonLus: number };

const ici = (chemin: string, href: string) => (href === "/admin" ? chemin === href : chemin === href || chemin.startsWith(`${href}/`));

/** Les onglets du téléphone, ou la colonne de l'ordinateur. Un compteur dit ce qui attend. */
export function Menu({ aPreparer, nonLus }: Comptes) {
  const chemin = usePathname();
  const compte = (e: Entree) => (e.href === "/admin/commandes" ? aPreparer : e.href === "/admin/messages" ? nonLus : 0);
  const dansPlus = !ONGLETS.slice(0, 4).some((o) => ici(chemin, o.href));
  const lien = (e: Entree, taille: number, actif: boolean) => {
    const n = compte(e) || (e.href === "/admin/plus" ? nonLus : 0);
    return (
      <li key={e.href}>
        <Link href={e.href} aria-current={actif ? "page" : undefined}>
          <Icone nom={e.icone} taille={taille} />
          {e.nom}
          {n > 0 && (
            <span className="g-compte">
              {n}
              <span className="lecteur-seul"> à voir</span>
            </span>
          )}
        </Link>
      </li>
    );
  };
  return (
    <nav className="g-onglets pas-imprimer" aria-label="Gestion">
      <ul className="bas">{ONGLETS.map((e) => lien(e, 25, e.href === "/admin/plus" ? dansPlus : ici(chemin, e.href)))}</ul>
      <div className="haut">
        <Link href="/" aria-label="Voir la boutique">
          <img src="/marque/pot-decoupe.svg" alt="" width={972} height={1032} />
        </Link>
        <ul>{ONGLETS.slice(0, 4).map((e) => lien(e, 22, ici(chemin, e.href)))}</ul>
        {TIROIRS.map((t) => (
          <div key={t.nom}>
            <h2>{t.nom}</h2>
            <ul>{t.entrees.map((e) => lien(e, 22, ici(chemin, e.href)))}</ul>
          </div>
        ))}
      </div>
    </nav>
  );
}

/**
 * Le téléphone ressort de la poche : on relit la page, une commande est peut-être arrivée.
 * Et la pastille sur l'icône suit le nombre de commandes à préparer.
 */
export function Veille({ aPreparer }: { aPreparer: number }) {
  const routeur = useRouter();
  const lu = useRef(0);

  useEffect(() => {
    lu.current = Date.now();
    const relire = () => {
      const saisie = document.activeElement?.matches("input, textarea, select");
      // Au marché, le réseau va et vient : la caisse se relit elle-même, après une vente bien envoyée.
      const caisse = location.pathname === "/admin/marche";
      if (document.visibilityState !== "visible" || saisie || caisse || Date.now() - lu.current < 20_000) return;
      lu.current = Date.now();
      routeur.refresh();
    };
    document.addEventListener("visibilitychange", relire);
    const minuterie = window.setInterval(relire, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", relire);
      window.clearInterval(minuterie);
    };
  }, [routeur]);

  useEffect(() => {
    const n = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    void (aPreparer > 0 ? n.setAppBadge?.(aPreparer) : n.clearAppBadge?.())?.catch(() => {});
  }, [aPreparer]);

  return null;
}
