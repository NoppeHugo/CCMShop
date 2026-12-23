"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { ModeLivraison, Panier, Pays } from "@/metier/panier";
import { envoyer } from "./envoyer";
import { changerPanier, lirePanier, usePanier } from "./panier";

const jamais = () => () => {};
/** Faux pendant le rendu du serveur : il ne connaît pas le panier, qui vit dans le navigateur. */
export const useMonte = () => useSyncExternalStore(jamais, () => true, () => false);

/** Le panier gardé dans le navigateur, complété par le serveur : noms, prix, stock, remise. */
export function usePanierCalcule(choix: { mode?: ModeLivraison; pays?: Pays } = {}) {
  const garde = usePanier();
  const monte = useMonte();
  const [lu, setLu] = useState<{ cle: string; panier: Panier } | null>(null);
  const [erreur, setErreur] = useState("");
  const [essai, setEssai] = useState(0);
  const cle = JSON.stringify({ articles: garde.articles, code: garde.code, emballage: garde.emballage, ...choix });
  // Lu une seule fois, à l'arrivée sur la page : la commande qu'on lance d'ici ne doit pas être reprise aussitôt.
  const [aReprendre, setAReprendre] = useState(() => (typeof window === "undefined" ? "" : lirePanier().enAttente));

  useEffect(() => {
    if (!monte) return;
    const arret = new AbortController();
    const minuterie = window.setTimeout(async () => {
      if (aReprendre) {
        // Retour de la page de paiement : payé, on file à la commande ; pas payé, on libère les pièces.
        const r = await envoyer<{ etat: "libre" | "payee" | "en_cours"; url?: string }>("/api/commander/reprise", { jeton: aReprendre }, arret.signal);
        if (arret.signal.aborted) return;
        if (r.ok && r.donnees.etat === "payee" && r.donnees.url) return window.location.assign(r.donnees.url);
        if (r.ok && r.donnees.etat === "libre") changerPanier({ enAttente: "" });
        return setAReprendre("");
      }
      const r = await envoyer<Panier>("/api/panier", JSON.parse(cle), arret.signal);
      if (arret.signal.aborted) return;
      if (r.ok) setLu({ cle, panier: r.donnees });
      setErreur(r.ok ? "" : r.erreur);
    }, 80);
    return () => {
      window.clearTimeout(minuterie);
      arret.abort();
    };
  }, [cle, aReprendre, essai, monte]);

  return { garde, monte, panier: lu?.panier ?? null, aJour: lu?.cle === cle, erreur, relire: () => setEssai((n) => n + 1) };
}
