"use client";

import { useSyncExternalStore } from "react";
import type { Article } from "@/metier/panier";

/**
 * Le panier vit dans le navigateur : aucune donnée chez nous tant qu'on ne commande pas.
 * Il ne contient que des références ; noms, prix et stock viennent toujours du serveur.
 */
export type PanierGarde = {
  articles: Article[];
  code: string;
  /** « 20 % offerts » : rappelé en haut du site après le passage par un QR code. */
  offre: string;
  emballage: boolean;
  messageCadeau: string;
  /** Jeton d'une commande partie au paiement, tant qu'on ne sait pas si elle est payée. */
  enAttente: string;
};

const CLE = "panier-v1";
const VIDE: PanierGarde = { articles: [], code: "", offre: "", emballage: false, messageCadeau: "", enAttente: "" };

let texteLu: string | null = null;
let garde: PanierGarde = VIDE;
const abonnes = new Set<() => void>();

/** Aussi strict que le serveur : un seul article qu'il ne sait pas lire bloquerait tout le panier. */
function estArticle(a: unknown): a is Article {
  const x = a as Partial<Record<string, unknown>> | null;
  const entier = (v: unknown, max: number) => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= max;
  if (x?.genre === "bijou") return entier(x.varianteId, Number.MAX_SAFE_INTEGER) && entier(x.quantite, 50);
  return x?.genre === "creation" && typeof x.jeton === "string" && x.jeton.length >= 8 && x.jeton.length <= 64 && x.quantite === 1;
}

export function lirePanier(): PanierGarde {
  let texte: string | null = null;
  try {
    texte = localStorage.getItem(CLE);
  } catch {
    // Navigation privée stricte : le panier tient le temps de la visite.
    return garde;
  }
  if (texte === texteLu) return garde;
  texteLu = texte;
  try {
    const v = JSON.parse(texte ?? "{}") as Partial<PanierGarde>;
    garde = {
      articles: Array.isArray(v.articles) ? v.articles.filter(estArticle).slice(0, 40) : [],
      code: typeof v.code === "string" ? v.code : "",
      offre: typeof v.offre === "string" ? v.offre : "",
      emballage: v.emballage === true,
      messageCadeau: typeof v.messageCadeau === "string" ? v.messageCadeau : "",
      enAttente: typeof v.enAttente === "string" ? v.enAttente : "",
    };
  } catch {
    garde = VIDE;
  }
  return garde;
}

export function changerPanier(valeurs: Partial<PanierGarde>) {
  garde = { ...lirePanier(), ...valeurs };
  texteLu = JSON.stringify(garde);
  try {
    localStorage.setItem(CLE, texteLu);
  } catch {
    // Voir lirePanier.
  }
  abonnes.forEach((f) => f());
}

export const cleArticle = (a: Article) => (a.genre === "bijou" ? `v${a.varianteId}` : `c${a.jeton}`);

export function ajouterAuPanier(article: Article) {
  const { articles } = lirePanier();
  const cle = cleArticle(article);
  const deja = articles.find((a) => cleArticle(a) === cle);
  changerPanier({
    articles: deja
      ? articles.map((a) => (cleArticle(a) === cle && a.genre === "bijou" ? { ...a, quantite: Math.min(50, a.quantite + article.quantite) } : a))
      : [...articles, article],
  });
}

export function changerQuantite(cle: string, quantite: number) {
  const { articles } = lirePanier();
  changerPanier({
    articles:
      quantite <= 0
        ? articles.filter((a) => cleArticle(a) !== cle)
        : articles.map((a) => (cleArticle(a) === cle && a.genre === "bijou" ? { ...a, quantite: Math.min(50, quantite) } : a)),
  });
}

/** Après le paiement. Le code a servi : on l'oublie aussi. */
export const viderPanier = () => changerPanier(VIDE);

function abonner(f: () => void) {
  abonnes.add(f);
  // Un deuxième onglet ouvert sur la boutique reste à jour.
  const autreOnglet = (e: StorageEvent) => e.key === CLE && f();
  window.addEventListener("storage", autreOnglet);
  return () => {
    abonnes.delete(f);
    window.removeEventListener("storage", autreOnglet);
  };
}

export const usePanier = () => useSyncExternalStore(abonner, lirePanier, () => VIDE);

export const compterArticles = (p: PanierGarde) => p.articles.reduce((s, a) => s + a.quantite, 0);
