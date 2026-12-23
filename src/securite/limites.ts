import "server-only";
import { headers } from "next/headers";

/**
 * Compte les essais en mémoire. La boutique tourne dans un seul processus :
 * pas besoin de plus pour freiner les robots et les mots de passe essayés à la chaîne.
 */
const memoire = globalThis as unknown as { __essais?: Map<string, { n: number; fin: number }> };
const essais = (memoire.__essais ??= new Map());

export function autoriser(cle: string, maximum: number, fenetreMs: number, maintenant = Date.now()) {
  if (essais.size > 5000) for (const [k, v] of essais) if (v.fin < maintenant) essais.delete(k);
  const e = essais.get(cle);
  if (!e || e.fin < maintenant) {
    essais.set(cle, { n: 1, fin: maintenant + fenetreMs });
    return true;
  }
  e.n++;
  return e.n <= maximum;
}

export const oublierEssais = (cle: string) => essais.delete(cle);

/** Adresse du visiteur, telle que nginx la transmet. Le conteneur n'est joignable que par lui. */
export async function adresseIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "locale";
}

export const MINUTE = 60_000;
export const HEURE = 60 * MINUTE;
