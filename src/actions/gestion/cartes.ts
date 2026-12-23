"use server";

import { z } from "@/outils/zod";
import { activerCampagne, campagneParCode, campagneParId, enregistrerCampagne, schemaCampagne, supprimerCampagne, type SaisieCampagne } from "@/metier/campagnes";
import { ecrireReglages, lireReglages } from "@/metier/reglages";
import { gerer, refus, Souci, verifier } from "./commun";

const numero = z.number().int().positive();

function carte(id: number) {
  const c = campagneParId(numero.parse(id));
  if (!c) throw new Souci("Cette carte n’existe plus.");
  return c;
}

export const garderCarte = async (id: number | null, saisie: SaisieCampagne) =>
  gerer(() => {
    const lu = verifier(schemaCampagne, saisie);
    if (!lu.ok) return lu.retour;
    const meme = campagneParCode(lu.v.code);
    if (meme && meme.id !== id) return refus("Ce code sert déjà pour une autre carte.", { code: "Ce code sert déjà pour une autre carte." });
    const c = enregistrerCampagne(id === null ? null : carte(id).id, lu.v);
    return { ok: true, message: id === null ? "La carte est prête à imprimer." : "La carte est à jour.", vers: `/admin/cartes/${c.id}` };
  });

/** Arrêter une carte, ou la remettre en route. Son QR code continue de mener à la boutique. */
export const changerCarte = async (id: number, actif: boolean) =>
  gerer(() => {
    activerCampagne(carte(id).id, z.boolean().parse(actif));
    return { ok: true, message: actif ? "La réduction marche à nouveau." : "C’est arrêté\u00a0: le code ne donne plus de réduction." };
  });

/** Glisser cette réduction dans le mail de remerciement, ou l'en sortir. */
export const mettreDansLeMerci = async (id: number, oui: boolean) =>
  gerer(() => {
    const c = carte(id);
    if (!oui && lireReglages().marketing.merciCampagneId !== c.id) return { ok: true };
    ecrireReglages("marketing", oui ? { merciActif: true, merciCampagneId: c.id } : { merciCampagneId: null });
    return { ok: true, message: oui ? "Elle partira avec le mail de remerciement." : "Le mail de remerciement part sans réduction." };
  });

export const effacerCarte = async (id: number) =>
  gerer(() => {
    const c = carte(id);
    if (!supprimerCampagne(c.id)) return refus("Des gens ont déjà cette carte en main. Arrêtez-la plutôt\u00a0: son QR code mènera toujours à la boutique.");
    if (lireReglages().marketing.merciCampagneId === c.id) ecrireReglages("marketing", { merciCampagneId: null });
    return { ok: true, message: `${c.nom} est effacé.`, vers: "/admin/cartes" };
  });
