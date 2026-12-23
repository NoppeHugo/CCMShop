"use server";

import { z } from "@/outils/zod";
import { enregistrerFourniture, fournitureParId, schemaFourniture, supprimerFourniture, utiliseeDansUnCollier, type SaisieFourniture } from "@/metier/fournitures";
import { gerer, refus, Souci, verifier } from "./commun";

const numero = z.number().int().positive();

function fourniture(id: number) {
  const f = fournitureParId(numero.parse(id));
  if (!f) throw new Souci("Cette pièce n’existe plus.");
  return f;
}

/** Enregistre une perle, un fil, un fermoir ou un pendentif. Une nouvelle pièce laisse la page ouverte : la suivante attend. */
export const garderPerle = async (id: number | null, saisie: SaisieFourniture) =>
  gerer(() => {
    const lu = verifier(schemaFourniture, saisie);
    if (!lu.ok) return lu.retour;
    if (lu.v.motif === "photo" && !lu.v.photo) return refus("Il faut d’abord une photo pour montrer la vraie perle.");
    enregistrerFourniture(id === null ? null : fourniture(id).id, lu.v);
    return id === null ? { ok: true } : { ok: true, message: `${lu.v.nom} est à jour dans l’atelier.`, vers: `/admin/perles?type=${lu.v.type}` };
  });

export const effacerPerle = async (id: number) =>
  gerer(() => {
    const f = fourniture(id);
    if (utiliseeDansUnCollier(f.id)) return refus("Un collier s’en sert encore. Retirez-la plutôt de l’atelier, avec l’interrupteur.");
    supprimerFourniture(f.id);
    return { ok: true, message: `${f.nom} est effacé.`, vers: `/admin/perles?type=${f.type}` };
  });
