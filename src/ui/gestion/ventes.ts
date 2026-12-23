"use client";

import { useEffect, useEffectEvent, useSyncExternalStore } from "react";
import { tirerCle } from "@/outils/cle";

/**
 * Les ventes du marché vivent d'abord dans le téléphone, puis partent vers la boutique.
 * Sous un chapiteau, le réseau est rare : rien ne doit dépendre de lui.
 */

export type ArticleVendu = { varianteId: number; quantite: number; prixCents: number; nom: string };
export type Paiement = "especes" | "carte" | "autre";

export type Vente = {
  /** Tirée ici, une fois pour toutes : la boutique ne compte jamais deux fois la même. */
  cle: string;
  faiteLe: number;
  articles: ArticleVendu[];
  libres: { nom: string; prixCents: number }[];
  paiement: Paiement;
  remiseCents: number;
  totalCents: number;
  etat: "attente" | "envoyee" | "refusee";
  /** Le numéro de la vente dans la boutique, une fois envoyée. */
  id?: number;
  souci?: string;
};

export type Ticket = { articles: ArticleVendu[]; libres: { nom: string; prixCents: number }[] };

const AUCUNE: Vente[] = [];
export const TICKET_VIDE: Ticket = { articles: [], libres: [] };

/** Une valeur gardée dans le téléphone. Si la place manque, elle vit au moins le temps de la page. */
function coffre<T>(nom: string, vide: T) {
  let valeur: T | undefined;
  const abonnes = new Set<() => void>();
  const lire = () => {
    if (valeur !== undefined) return valeur;
    try {
      valeur = (JSON.parse(localStorage.getItem(nom) ?? "null") as T | null) ?? vide;
    } catch {
      valeur = vide;
    }
    return valeur;
  };
  const ecrire = (v: T) => {
    valeur = v;
    try {
      localStorage.setItem(nom, JSON.stringify(v));
    } catch {
      // Navigation privée ou téléphone plein : la vente part quand même, tant que la page reste ouverte.
    }
    abonnes.forEach((f) => f());
  };
  const suivre = (f: () => void) => {
    abonnes.add(f);
    return () => void abonnes.delete(f);
  };
  return { lire, ecrire, suivre };
}

const ventes = coffre<Vente[]>("caisse:ventes", AUCUNE);
const ticket = coffre<Ticket>("caisse:ticket", TICKET_VIDE);

export const useVentes = () => useSyncExternalStore(ventes.suivre, ventes.lire, () => AUCUNE);
export const useTicket = () => useSyncExternalStore(ticket.suivre, ticket.lire, () => TICKET_VIDE);
export const changerTicket = (f: (t: Ticket) => Ticket) => ticket.ecrire(f(ticket.lire()));

const modifier = (cle: string, change: Partial<Vente>) => ventes.ecrire(ventes.lire().map((v) => (v.cle === cle ? { ...v, ...change } : v)));

export function garderVente(v: Omit<Vente, "cle" | "faiteLe" | "etat">): string {
  const cle = tirerCle();
  ventes.ecrire([...ventes.lire(), { ...v, cle, faiteLe: Date.now(), etat: "attente" }]);
  return cle;
}

export const retirerVente = (cle: string) => ventes.ecrire(ventes.lire().filter((v) => v.cle !== cle));

/** La boutique vient de tout relire : les ventes déjà parties sont dans ses comptes, plus besoin d'elles ici. Rend leur nombre. */
export function oublierEnvoyees(): number {
  const avant = ventes.lire();
  const reste = avant.filter((v) => v.etat !== "envoyee");
  if (reste.length !== avant.length) ventes.ecrire(reste);
  return avant.length - reste.length;
}

let enCours: Promise<Envoi> | null = null;
export type Envoi = "rien" | "parties" | "reseau" | "connexion";

/** Envoie ce qui attend, dans l'ordre. Une coupure au milieu ne perd rien : on reprendra. */
function envoyerVentes(): Promise<Envoi> {
  enCours ??= partir().finally(() => (enCours = null));
  return enCours;
}

async function partir(): Promise<Envoi> {
  let bilan: Envoi = "rien";
  for (const v of ventes.lire().filter((x) => x.etat === "attente")) {
    let r: Response;
    try {
      r = await fetch("/api/gestion/ventes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articles: v.articles, libres: v.libres, paiement: v.paiement, remiseCents: v.remiseCents, cle: v.cle, faiteLe: v.faiteLe }),
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      return "reseau";
    }
    if (r.status === 401) return "connexion";
    if (r.ok) {
      const { id } = (await r.json().catch(() => ({}))) as { id?: number };
      modifier(v.cle, { etat: "envoyee", id });
      bilan = "parties";
    } else if (r.status === 400 || r.status === 422) {
      const { erreur } = (await r.json().catch(() => ({}))) as { erreur?: string };
      modifier(v.cle, { etat: "refusee", souci: erreur ?? "La boutique n’en veut pas." });
    } else return "reseau";
  }
  return bilan;
}

/** Tant que des ventes attendent, réessaie : tout de suite, au retour du réseau, quand on reprend le téléphone, et de temps en temps. */
export function useDepart(enAttente: number, apres: (r: Envoi) => void) {
  const envoyer = useEffectEvent(() => {
    if (document.visibilityState === "visible") void envoyerVentes().then(apres);
  });
  useEffect(() => {
    if (!enAttente) return;
    const debut = window.setTimeout(() => envoyer(), 0);
    const auRetour = () => envoyer();
    window.addEventListener("online", auRetour);
    document.addEventListener("visibilitychange", auRetour);
    const minuterie = window.setInterval(auRetour, 25_000);
    return () => {
      window.clearTimeout(debut);
      window.removeEventListener("online", auRetour);
      document.removeEventListener("visibilitychange", auRetour);
      window.clearInterval(minuterie);
    };
  }, [enAttente]);
}

/** Les billets qu'un client pourrait tendre pour ce montant, du plus juste au plus gros. */
export function billets(totalCents: number): number[] {
  const propositions = [500, 1000, 2000, 5000, 10000].map((b) => Math.ceil(totalCents / b) * b);
  return [...new Set(propositions)].filter((b) => b > totalCents).toSorted((a, b) => a - b).slice(0, 4);
}
