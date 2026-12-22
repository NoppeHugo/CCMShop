"use client";

import { useEffect } from "react";

const ADRESSE = process.env.NODE_ENV === "development" ? "/sw.js?dev=1" : "/sw.js";

export const inscrireVeilleur = () => navigator.serviceWorker.register(ADRESSE, { scope: "/admin", updateViaCache: "none" });

/** Installe dans le téléphone ce qui reçoit les notifications et garde la caisse sous la main. */
export function Veilleur() {
  useEffect(() => {
    if ("serviceWorker" in navigator) void inscrireVeilleur().catch(() => {});
  }, []);
  return null;
}
