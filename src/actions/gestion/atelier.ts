"use server";

import { z } from "@/outils/zod";
import { changerVue3d } from "@/metier/bijoux";
import { bijouParId } from "@/metier/catalogue";
import { problemeComposition } from "@/metier/composition";
import { atelierSansCompter, garderModele, lireAtelier, mettreDevant, modeleParId, retirerModele, schemaComposition } from "@/metier/creations";
import type { Composition } from "@/outils/types";
import { creerApercu } from "@/services/apercus";
import { gerer, refus, Souci } from "./commun";

const numero = z.number().int().positive();

function idee(id: number) {
  const c = modeleParId(numero.parse(id));
  if (!c) throw new Souci("Cette idée n’existe plus.");
  return c;
}

/* ---------- Idées de départ ---------- */

/** Ajoute une idée, ou remplace celle qu'on vient de changer. */
export const garderIdee = async (id: number | null, saisie: Composition, nomSaisi: string) =>
  gerer(async () => {
    const composition = schemaComposition.parse(saisie);
    const nom = z.string().parse(nomSaisi).trim().slice(0, 60);
    if (!nom) return refus("Donnez-lui un nom\u00a0: les clients le verront.");
    const ancienne = id === null ? null : idee(id);
    const atelier = lireAtelier();
    const probleme = problemeComposition(composition, atelier);
    if (probleme) return refus(probleme);
    const r = garderModele(ancienne, composition, { nom, apercu: await creerApercu(composition, atelier) });
    if (!r.ok) return refus(r.raison);
    return { ok: true, message: ancienne ? `${nom} est à jour.` : `${nom} est proposé dans l’atelier.`, vers: "/admin/modeles" };
  });

export const mettreIdeeDevant = async (id: number) =>
  gerer(() => {
    const c = idee(id);
    mettreDevant(c.id);
    return { ok: true, message: `${c.nom} passe en premier.`, vers: "/admin/modeles" };
  });

export const enleverIdee = async (id: number) =>
  gerer(() => {
    const c = idee(id);
    retirerModele(c.id);
    return { ok: true, message: `${c.nom} n’est plus proposé.`, vers: "/admin/modeles" };
  });

/* ---------- Un bijou de la boutique, en 3D ---------- */

function bijou(id: number) {
  const b = bijouParId(numero.parse(id));
  if (!b) throw new Souci("Ce bijou n’existe plus.");
  return b;
}

export const garderVue3d = async (id: number, saisie: Composition) =>
  gerer(() => {
    const b = bijou(id);
    const composition = schemaComposition.parse(saisie);
    // Il est déjà monté : on vérifie qu'il tient debout, pas que ses perles sont encore en stock.
    const probleme = problemeComposition(composition, atelierSansCompter(b.composition));
    if (probleme) return refus(probleme);
    changerVue3d(b.id, composition);
    return { ok: true, message: `On peut faire tourner ${b.nom} en 3D.`, vers: `/admin/bijoux/${b.id}` };
  });

export const enleverVue3d = async (id: number) =>
  gerer(() => {
    const b = bijou(id);
    changerVue3d(b.id, null);
    return { ok: true, message: "La vue 3D est enlevée. Les photos restent." };
  });
