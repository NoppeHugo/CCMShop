"use client";

import { useRouter } from "next/navigation";
import { garderIdee, garderVue3d } from "@/actions/gestion/atelier";
import type { Retour } from "@/actions/gestion/commun";
import { Atelier, type ProprietesAtelier } from "@/ui/atelier/Atelier";
import { tenter } from "./useAction";

type Commun = Pick<ProprietesAtelier, "reserve" | "depart">;

/** L'atelier raconte lui-même la réponse : ici on ne fait que la lui rapporter, puis on tourne la page. */
function useRapporter() {
  const routeur = useRouter();
  return async (travail: () => Promise<Retour>) => {
    const r = await tenter(travail);
    if (r.ok && r.vers) routeur.push(r.vers);
    return { ok: r.ok, message: r.message ?? "" };
  };
}

/** Composer une idée de départ pour les clients. */
export function AtelierIdee({ id, nom, modeles, ...p }: Commun & Pick<ProprietesAtelier, "nom" | "modeles"> & { id: number | null }) {
  const rapporter = useRapporter();
  return (
    <div className="g-atelier">
      <Atelier {...p} nom={nom} modeles={modeles} source={`idee-${id ?? "nouvelle"}`} gestion={{ mot: "L’enregistrer", enregistrer: (c, n) => rapporter(() => garderIdee(id, c, n)) }} />
    </div>
  );
}

/** Refaire en 3D un collier de la boutique, sa photo sous les yeux. */
export function AtelierBijou({ id, photo, ...p }: Commun & { id: number; photo: string | null }) {
  const rapporter = useRapporter();
  return (
    <div className="g-atelier">
      <Atelier {...p} modeles={[]} source={`bijou-${id}`} gestion={{ mot: "Enregistrer la vue 3D", bijou: { photo }, enregistrer: (c) => rapporter(() => garderVue3d(id, c)) }} />
    </div>
  );
}
