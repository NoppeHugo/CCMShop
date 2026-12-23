"use client";

import { useSyncExternalStore } from "react";

/** Ce que ce téléphone sait faire, et ce qu'on lui a déjà permis. */

type Invitation = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let invitation: Invitation | null = null;
const curieux = new Set<() => void>();
const prevenir = () => curieux.forEach((f) => f());

/** Android propose d'installer l'application une seule fois, au chargement : on garde sa proposition pour le bon moment. */
export function guetterInstallation() {
  const garder = (e: Event) => {
    e.preventDefault();
    invitation = e as Invitation;
    prevenir();
  };
  const faite = () => {
    invitation = null;
    prevenir();
  };
  window.addEventListener("beforeinstallprompt", garder);
  window.addEventListener("appinstalled", faite);
  return () => {
    window.removeEventListener("beforeinstallprompt", garder);
    window.removeEventListener("appinstalled", faite);
  };
}

export const useInvitation = () =>
  useSyncExternalStore(
    (f) => {
      curieux.add(f);
      return () => curieux.delete(f);
    },
    () => invitation,
    () => null,
  );

export async function installer() {
  const i = invitation;
  if (!i) return false;
  await i.prompt();
  const { outcome } = await i.userChoice;
  if (outcome === "accepted") {
    invitation = null;
    prevenir();
  }
  return outcome === "accepted";
}

export type Appareil = { genre: "iphone" | "android" | "ordinateur"; installee: boolean; notifications: "impossible" | "bloquees" | "a_demander" | "permises" };

export function regarderAppareil(): Appareil {
  const n = navigator as Navigator & { standalone?: boolean };
  // Un iPad se présente comme un Mac, mais un Mac n'a pas d'écran tactile.
  const apple = /iPhone|iPad|iPod/.test(n.userAgent) || (/Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1);
  const possible = "Notification" in window && "PushManager" in window && "serviceWorker" in n;
  return {
    genre: apple ? "iphone" : /Android/.test(n.userAgent) ? "android" : "ordinateur",
    installee: window.matchMedia("(display-mode: standalone)").matches || n.standalone === true,
    notifications: !possible ? "impossible" : Notification.permission === "granted" ? "permises" : Notification.permission === "denied" ? "bloquees" : "a_demander",
  };
}

const enOctets = (cle: string) => Uint8Array.from(atob(cle.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export const abonnementActuel = async () => ("serviceWorker" in navigator ? ((await (await navigator.serviceWorker.getRegistration("/admin"))?.pushManager?.getSubscription()) ?? null) : null);

/** Demande la permission, puis une adresse à laquelle envoyer les notifications. À appeler pendant un toucher. */
export async function abonner(clePublique: string): Promise<PushSubscriptionJSON | "refuse"> {
  if ((await Notification.requestPermission()) !== "granted") return "refuse";
  const { pushManager } = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: enOctets(clePublique) };
  try {
    return (await pushManager.subscribe(options)).toJSON();
  } catch {
    // Un ancien abonnement, signé avec d'autres clés, bloque le nouveau.
    await (await pushManager.getSubscription())?.unsubscribe();
    return (await pushManager.subscribe(options)).toJSON();
  }
}

/** En partant, le téléphone oublie la caisse gardée pour les marchés : elle contient les ventes du jour. */
export async function oublierCaisse() {
  if (!("serviceWorker" in navigator)) return;
  (await navigator.serviceWorker.getRegistration("/admin"))?.active?.postMessage({ type: "oublier" });
}
