"use server";

import { z } from "@/outils/zod";
import { enregistrerMarche, marcheParId, schemaMarche, supprimerMarche } from "@/metier/relations";
import { jourCivil } from "@/outils/format";
import { gerer, refus, verifier } from "./commun";

const numero = z.number().int().positive();

export const garderMarche = async (id: number | null, saisie: z.input<typeof schemaMarche>) =>
  gerer(() => {
    const lu = verifier(schemaMarche, saisie);
    if (!lu.ok) return lu.retour;
    if (id !== null && !marcheParId(numero.parse(id))) return refus("Cette date n’existe plus.");
    enregistrerMarche(lu.v, id ?? undefined);
    const message = lu.v.fin < jourCivil() ? "C’est rangé dans les marchés passés." : lu.v.visible ? "C’est sur le site." : "C’est noté, et les clients ne le voient pas.";
    return { ok: true, message, vers: "/admin/marches" };
  });

export const effacerMarche = async (id: number) =>
  gerer(() => {
    supprimerMarche(numero.parse(id));
    return { ok: true, message: "La date est effacée.", vers: "/admin/marches" };
  });
