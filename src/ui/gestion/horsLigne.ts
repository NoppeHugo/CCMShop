"use client";

import { useEffect, useState } from "react";

export type EtatHorsLigne = "impossible" | "encours" | "pret";

/**
 * Demande au téléphone de garder la page affichée et tout ce qu'elle utilise, pour qu'elle s'ouvre sans réseau.
 * `lecture` change chaque fois que la page a été relue : la copie gardée suit.
 */
export function useHorsLigne(lecture: unknown): EtatHorsLigne {
  const [etat, setEtat] = useState<EtatHorsLigne>("encours");

  useEffect(() => {
    let parti = false;
    const garder = async () => {
      if (!("serviceWorker" in navigator)) return setEtat("impossible");
      const { active } = await navigator.serviceWorker.ready;
      if (parti || !active) return;
      setEtat((e) => (e === "pret" ? e : "encours"));
      // L'écriture à la main ne sert qu'après une vente : on la fait venir maintenant, tant qu'il y a du réseau.
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));
      const adresses = [...performance.getEntriesByType("resource").map((r) => r.name), ...[...document.images].map((i) => i.src)];
      const fichiers = [...new Set(adresses)].filter((a) => a.startsWith(`${location.origin}/`) && /^\/(_next\/static|media|marque)\//.test(new URL(a).pathname));
      const canal = new MessageChannel();
      canal.port1.onmessage = (e: MessageEvent<{ pret: boolean }>) => {
        if (!parti) setEtat(e.data.pret ? "pret" : "impossible");
      };
      active.postMessage({ type: "garder", page: location.pathname, fichiers }, [canal.port2]);
    };
    // Les images de la page finissent de se charger d'abord.
    const minuterie = window.setTimeout(() => void garder(), 1200);
    return () => {
      parti = true;
      window.clearTimeout(minuterie);
    };
  }, [lecture]);

  return etat;
}
