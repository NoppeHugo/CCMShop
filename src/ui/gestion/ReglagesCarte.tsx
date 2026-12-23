"use client";

import { changerCarte, mettreDansLeMerci } from "@/actions/gestion/cartes";
import { Interrupteur } from "./champs";
import { useAction } from "./useAction";

export function ReglagesCarte({ id, actif, merci }: { id: number; actif: boolean; merci: boolean }) {
  const { lancer: activer, enCours: active } = useAction(changerCarte);
  const { lancer: remercier, enCours: remercie } = useAction(mettreDansLeMerci);
  return (
    <section className="g-bloc" aria-label="Réglages de la carte">
      <Interrupteur mot="La réduction marche" aide="Éteinte, son QR code mène toujours à la boutique, mais sans réduction." checked={actif} disabled={active} onChange={(e) => activer(id, e.target.checked)} />
      <Interrupteur
        mot="La glisser aussi dans le mail de remerciement"
        aide="Il part tout seul quelques jours après la livraison."
        checked={merci}
        disabled={remercie}
        onChange={(e) => remercier(id, e.target.checked)}
      />
    </section>
  );
}
