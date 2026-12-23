"use client";

import { usePathname, useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import { pluriel } from "@/outils/format";
import { annoncer } from "@/ui/Bulle";
import { guetterInstallation, oublierCaisse } from "./appareil";
import { oublierEnvoyees, useDepart, useVentes } from "./ventes";

const ADRESSE = process.env.NODE_ENV === "development" ? "/sw.js?dev=1" : "/sw.js";

export const inscrireVeilleur = () => navigator.serviceWorker.register(ADRESSE, { scope: "/admin", updateViaCache: "none" });

/** Installe dans le téléphone ce qui reçoit les notifications et garde la caisse sous la main. */
export function Veilleur() {
  const chemin = usePathname();
  const routeur = useRouter();
  const ventes = useVentes();

  // Des ventes du marché dorment encore dans ce téléphone : elles partent de n'importe quelle page.
  // Un collier unique vendu sur l'étal ne doit pas rester en vente sur le site. La caisse, elle, s'en occupe seule.
  useDepart(chemin === "/admin/marche" ? 0 : ventes.filter((v) => v.etat === "attente").length, (r) => {
    if (r !== "parties") return;
    const arrivees = oublierEnvoyees();
    if (arrivees) annoncer({ texte: `${pluriel(arrivees, "vente du marché est arrivée", "ventes du marché sont arrivées")} dans la boutique.`, genre: "bien" });
    startTransition(() => routeur.refresh());
  });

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
