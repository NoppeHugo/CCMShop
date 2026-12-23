import "server-only";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import type { ZodType } from "zod";
import { erreursParChamp } from "@/outils/requetes";
import { exigerAdmin, type Utilisateur } from "@/securite/session";

/** Ce qu'une action de gestion répond : une phrase à lire, et parfois la page où aller ensuite ou un lien à copier. */
export type Retour = { ok: true; message?: string; vers?: string; lien?: string } | { ok: false; message: string; champs?: Record<string, string> };

export const refus = (message: string, champs?: Record<string, string>): Retour => ({ ok: false, message, champs });

/** Une erreur dont la phrase est faite pour être lue par Sylvie. */
export class Souci extends Error {}

/**
 * La porte de toutes les actions de gestion : on vérifie qui demande, on travaille,
 * puis toutes les pages déjà ouvertes se relisent.
 */
export async function gerer(travail: (u: Utilisateur) => Retour | Promise<Retour>): Promise<Retour> {
  const u = await exigerAdmin();
  try {
    const r = await travail(u);
    if (r.ok) revalidatePath("/", "layout");
    return r;
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof Souci) return refus(e.message);
    console.error("Action de gestion\u00a0:", e);
    return refus("Quelque chose a coincé. Réessayez. Si ça continue, prévenez Hugo.");
  }
}

/** Vérifie ce que le navigateur envoie, ou renvoie les erreurs champ par champ. */
export function verifier<T>(schema: ZodType<T>, valeurs: unknown): { ok: true; v: T } | { ok: false; retour: Retour } {
  const lu = schema.safeParse(valeurs);
  if (lu.success) return { ok: true, v: lu.data };
  const champs = erreursParChamp(lu.error);
  const phrases = Object.values(champs);
  return { ok: false, retour: refus(phrases.length === 1 ? phrases[0]! : "Il reste des champs à corriger, en rouge.", champs) };
}
