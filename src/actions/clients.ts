"use server";

import { eq } from "drizzle-orm";
import { bd, t } from "@/db";
import { abonner, ajouterRappel, recevoirMessage, schemaAbonne, schemaMessage, schemaRappel } from "@/metier/relations";
import { adresseIp, autoriser, HEURE } from "@/securite/limites";
import { mailBienvenueAbonne, mailRappelInscrit } from "@/services/courriels/messages";
import { annoncerMessage } from "@/services/evenements";

/** Ce que les formulaires du site renvoient : un mot de confirmation, ou des erreurs champ par champ. */
export type Reponse = { ok: true; message: string } | { ok: false; message: string; champs?: Record<string, string> } | null;

const TROP = { ok: false, message: "Vous avez déjà envoyé beaucoup de demandes. Réessayez dans une heure." } as const;

const erreurs = (e: { issues: { path: PropertyKey[]; message: string }[] }) => ({
  ok: false as const,
  message: "Il manque quelque chose.",
  champs: Object.fromEntries(e.issues.toReversed().map((i) => [String(i.path[0]), i.message])),
});

/** Un champ invisible : les robots le remplissent, les gens ne le voient pas. */
const estUnRobot = (f: FormData) => Boolean(f.get("site"));

export async function sAbonner(_avant: Reponse, f: FormData): Promise<Reponse> {
  const message = "C'est noté ! Un petit mail vient de partir vers votre boîte.";
  if (estUnRobot(f)) return { ok: true, message };
  if (!autoriser(`nouvelles:${await adresseIp()}`, 5, HEURE)) return TROP;
  const lu = schemaAbonne.safeParse({ email: f.get("email"), origine: "site" });
  if (!lu.success) return erreurs(lu.error);
  const avant = bd().select().from(t.abonnes).where(eq(t.abonnes.email, lu.data.email)).get();
  const a = abonner(lu.data);
  // Déjà inscrit : même réponse, sans second mail. On ne révèle pas qui est dans la liste.
  if (!avant || avant.desinscritLe) mailBienvenueAbonne(a);
  return { ok: true, message };
}

export async function ecrire(_avant: Reponse, f: FormData): Promise<Reponse> {
  const message = "Votre message est chez Sylvie. Elle répond dès qu'elle lève le nez de ses perles.";
  if (estUnRobot(f)) return { ok: true, message };
  const lu = schemaMessage.safeParse(Object.fromEntries(f));
  if (!lu.success) return erreurs(lu.error);
  if (!autoriser(`message:${await adresseIp()}`, 5, HEURE)) return TROP;
  annoncerMessage(recevoirMessage(lu.data));
  return { ok: true, message };
}

export async function noterRappel(_avant: Reponse, f: FormData): Promise<Reponse> {
  const lu = schemaRappel.safeParse(Object.fromEntries(f));
  if (estUnRobot(f)) return { ok: true, message: "C'est noté." };
  if (!lu.success) return erreurs(lu.error);
  if (!autoriser(`rappel:${await adresseIp()}`, 10, HEURE)) return TROP;
  const r = ajouterRappel(lu.data);
  if (!r) return { ok: false, message: "Vous avez déjà vingt rappels. Effacez-en un depuis un de nos mails." };
  mailRappelInscrit(r);
  return { ok: true, message: `C'est noté : on vous écrit deux semaines avant ${r.occasion.toLowerCase()} de ${r.pourQui}.` };
}
