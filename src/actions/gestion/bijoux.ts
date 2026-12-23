"use server";

import { z } from "@/outils/zod";
import { STATUTS_BIJOU } from "@/db/schema";
import { changerStatutBijou, copierBijou, enregistrerBijou, rangerRayons, renommerRayon, schemaBijou, supprimerBijou, supprimerRayon, ajouterRayon, type SaisieBijou, type StatutBijou } from "@/metier/bijoux";
import { bijouParId } from "@/metier/catalogue";
import { gerer, refus, Souci, verifier } from "./commun";

const numero = z.number().int().positive();
const PHOTO_D_ABORD = "Ajoutez une photo d’abord\u00a0: sans elle, personne ne l’achètera.";

function bijou(id: number) {
  const b = bijouParId(numero.parse(id));
  if (!b) throw new Souci("Ce bijou n’existe plus.");
  return b;
}

/** Enregistre la fiche. `statut` dit s'il faut en plus la mettre en ligne ou la garder pour plus tard. */
export const garderBijou = async (id: number | null, saisie: SaisieBijou, statut?: StatutBijou) =>
  gerer(() => {
    const lu = verifier(schemaBijou, saisie);
    if (!lu.ok) return lu.retour;
    const avant = id === null ? null : bijou(id);
    const futur = statut === undefined ? undefined : z.enum(STATUTS_BIJOU).parse(statut);
    if ((futur ?? avant?.statut) === "en_ligne" && lu.v.photos.length === 0) return refus(PHOTO_D_ABORD);
    const b = enregistrerBijou(avant?.id ?? null, lu.v, futur);
    // Une première mise en ligne se fête : la page suivante propose de la montrer à tout le monde.
    if (b.statut === "en_ligne" && !avant?.publieLe) return { ok: true, vers: `/admin/bijoux/${b.id}/en-ligne` };
    return { ok: true, message: b.statut === "en_ligne" ? `${b.nom} est à jour sur la boutique.` : `${b.nom} est gardé au brouillon.`, vers: "/admin/bijoux" };
  });

export const changerStatut = async (id: number, statut: StatutBijou) =>
  gerer(() => {
    const b = bijou(id);
    const futur = z.enum(STATUTS_BIJOU).parse(statut);
    if (futur === "en_ligne" && b.photos.length === 0) return refus(PHOTO_D_ABORD);
    changerStatutBijou(b.id, futur);
    const mots = { en_ligne: `${b.nom} est de nouveau en vente.`, brouillon: `${b.nom} n’est plus en vente.`, archive: `${b.nom} est rangé.` };
    return { ok: true, message: mots[futur] };
  });

export const effacerBijou = async (id: number) =>
  gerer(() => {
    const b = bijou(id);
    supprimerBijou(b.id);
    return { ok: true, message: `${b.nom} est effacé.`, vers: "/admin/bijoux" };
  });

export const dupliquerBijou = async (id: number) =>
  gerer(() => {
    const copie = copierBijou(bijou(id).id);
    return { ok: true, message: "Voici la copie. Il lui faut une photo et un stock.", vers: `/admin/bijoux/${copie}` };
  });

/* ---------- Rayons ---------- */

const nomRayon = z.string().trim().min(1, "Donnez un nom au rayon.").max(40, "40 signes au maximum.");

export const creerRayon = async (f: FormData) =>
  gerer(() => {
    const lu = verifier(z.object({ nom: nomRayon }), Object.fromEntries(f));
    if (!lu.ok) return lu.retour;
    ajouterRayon(lu.v.nom);
    return { ok: true, message: `Le rayon ${lu.v.nom} est prêt.` };
  });

export const changerNomRayon = async (id: number, nom: string) =>
  gerer(() => {
    const lu = verifier(nomRayon, nom);
    if (!lu.ok) return lu.retour;
    renommerRayon(numero.parse(id), lu.v);
    return { ok: true, message: "C’est changé." };
  });

export const effacerRayon = async (id: number) =>
  gerer(() => {
    supprimerRayon(numero.parse(id));
    return { ok: true, message: "Le rayon est enlevé. Ses bijoux restent en vente, sans rayon." };
  });

export const changerOrdreRayons = async (ids: number[]) =>
  gerer(() => {
    rangerRayons(z.array(numero).max(100).parse(ids));
    return { ok: true };
  });
