"use client";

import { useEffect } from "react";
import { guetterInstallation, oublierCaisse } from "./appareil";

const ADRESSE = process.env.NODE_ENV === "development" ? "/sw.js?dev=1" : "/sw.js";

export const inscrireVeilleur = () => navigator.serviceWorker.register(ADRESSE, { scope: "/admin", updateViaCache: "none" });

/** Installe dans le téléphone ce qui reçoit les notifications et garde la caisse sous la main. */
export function Veilleur() {
  useEffect(() => {
    if ("serviceWorker" in navigator) void inscrireVeilleur().catch(() => {});
    return guetterInstallation();
  }, []);
  return null;
}

/** À la porte, plus personne n'est connecté : rien de la boutique ne doit rester dans l'appareil. */
export function Oubli() {
  useEffect(() => void oublierCaisse().catch(() => {}), []);
  return null;
}
