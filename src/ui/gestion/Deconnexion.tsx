"use client";

import { useTransition } from "react";
import { seDeconnecter } from "@/actions/gestion/acces";
import { oublierCetAppareil } from "@/actions/gestion/branchements";
import { Icone } from "@/ui/icones";
import { abonnementActuel, oublierCaisse } from "./appareil";

/** Partir pour de bon : cet appareil ne sonne plus, et n'a plus rien de la boutique en mémoire. */
export function Deconnexion() {
  const [enCours, commencer] = useTransition();
  const partir = () =>
    commencer(async () => {
      const abonnement = await abonnementActuel().catch(() => null);
      if (abonnement) {
        await oublierCetAppareil(abonnement.endpoint).catch(() => null);
        await abonnement.unsubscribe().catch(() => null);
      }
      await oublierCaisse().catch(() => null);
      await seDeconnecter();
    });
  return (
    <button type="button" className="bouton petit clair" aria-busy={enCours} disabled={enCours} onClick={partir}>
      <Icone nom="porte" taille={22} />
      Me déconnecter de cet appareil
    </button>
  );
}
