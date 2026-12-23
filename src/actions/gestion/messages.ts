"use server";

import { z } from "@/outils/zod";
import { marquerLu, supprimerMessage } from "@/metier/relations";
import { gerer } from "./commun";

const numero = z.number().int().positive();

export const lireMessage = async (id: number, lu = true) =>
  gerer(() => {
    marquerLu(numero.parse(id), z.boolean().parse(lu));
    return { ok: true };
  });

export const effacerMessage = async (id: number) =>
  gerer(() => {
    supprimerMessage(numero.parse(id));
    return { ok: true, message: "Le message est effacé." };
  });
