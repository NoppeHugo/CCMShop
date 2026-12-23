"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { startTransition, useEffect, useState, useTransition } from "react";
import type { Retour } from "@/actions/gestion/commun";
import { annoncer } from "@/ui/Bulle";
import { pageDepassee } from "@/ui/miseAJour";

/** Une action qui ne répond pas (réseau coupé, serveur qui redémarre) devient une réponse qu'on peut lire. */
export async function tenter(travail: () => Promise<Retour>): Promise<Retour> {
  try {
    return await travail();
  } catch (e) {
    unstable_rethrow(e);
    if (pageDepassee(e)) {
      setTimeout(() => location.reload(), 2500);
      return { ok: false, message: "La boutique vient d’être mise à jour. La page se recharge, refaites ce geste juste après." };
    }
    return { ok: false, message: "La boutique ne répond pas. Vérifiez le réseau, puis réessayez." };
  }
}

/**
 * Lance une action de gestion et raconte la suite : une bulle avec la réponse,
 * les champs à corriger, ou la page suivante. `signaler` montre un champ à corriger sans rien envoyer.
 */
export function useAction<A extends unknown[]>(action: (...a: A) => Promise<Retour>, { suite }: { suite?: (r: Extract<Retour, { ok: true }>) => void } = {}) {
  const [enCours, commencer] = useTransition();
  const [champs, setChamps] = useState<Record<string, string>>({});
  const routeur = useRouter();

  // On amène la personne devant le premier champ à corriger, même s'il est dans un tiroir fermé.
  useEffect(() => {
    if (Object.keys(champs).length === 0) return;
    const fautif = document.querySelector<HTMLElement>('.g-page [aria-invalid="true"]');
    fautif?.closest("details")?.setAttribute("open", "");
    fautif?.focus({ preventScroll: true });
    fautif?.scrollIntoView({ block: "center" });
  }, [champs]);

  const lancer = (...a: A) =>
    commencer(async () => {
      const r = await tenter(() => action(...a));
      if (r.message) annoncer({ texte: r.message, genre: r.ok ? "bien" : "souci" });
      startTransition(() => {
        setChamps(r.ok ? {} : (r.champs ?? {}));
        if (!r.ok) return;
        suite?.(r);
        if (r.vers) routeur.push(r.vers);
      });
    });
  return { lancer, enCours, champs, signaler: setChamps };
}

/** Pour un formulaire : envoie les champs sans vider la page, même si une réponse est à corriger. */
export function useEnvoi(action: (f: FormData) => Promise<Retour>, options?: Parameters<typeof useAction>[1]) {
  const { lancer, enCours, champs } = useAction(action, options);
  const envoyer = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!enCours) lancer(new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter));
  };
  return { envoyer, enCours, champs };
}
