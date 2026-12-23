"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { bd, t } from "@/db";
import { abonner, abonneParJeton, ajouterRappel, recevoirMessage, refuserTout, schemaAbonne, schemaMessage, schemaRappel, supprimerRappel } from "@/metier/relations";
import { erreursParChamp } from "@/outils/requetes";
import { adresseIp, autoriser, HEURE } from "@/securite/limites";
import { mailBienvenueAbonne, mailRappelInscrit } from "@/services/courriels/messages";
import { annoncerMessage } from "@/services/evenements";

/** Ce que les formulaires du site renvoient : un mot de confirmation, ou des erreurs champ par champ. */
export type Reponse = { ok: true; message: string; saisie?: undefined } | { ok: false; message: string; champs?: Record<string, string>; saisie?: Record<string, string> } | null;

/** React vide le formulaire après l'envoi : on rend ce qui avait été tapé. */
const saisieDe = (f: FormData) => Object.fromEntries([...f].filter((p): p is [string, string] => typeof p[1] === "string"));

const trop = (f: FormData) => ({ ok: false as const, message: "Vous avez déjà envoyé beaucoup de demandes. Réessayez dans une heure.", saisie: saisieDe(f) });

const erreurs = (e: { issues: { path: PropertyKey[]; message: string }[] }, f: FormData) => ({
  ok: false as const,
  message: "Il manque quelque chose.",
  champs: erreursParChamp(e),
  saisie: saisieDe(f),
});

/** Un champ invisible : les robots le remplissent, les gens ne le voient pas. */
const estUnRobot = (f: FormData) => Boolean(f.get("site"));

export async function sAbonner(_avant: Reponse, f: FormData): Promise<Reponse> {
  const message = "C'est noté\u00a0! Un petit mail vient de partir vers votre boîte.";
  if (estUnRobot(f)) return { ok: true, message };
  if (!autoriser(`nouvelles:${await adresseIp()}`, 5, HEURE)) return trop(f);
  const lu = schemaAbonne.safeParse({ email: f.get("email"), origine: "site" });
  if (!lu.success) return erreurs(lu.error, f);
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
  if (!lu.success) return erreurs(lu.error, f);
  if (!autoriser(`message:${await adresseIp()}`, 5, HEURE)) return trop(f);
  annoncerMessage(recevoirMessage(lu.data));
  return { ok: true, message };
}

export async function noterRappel(_avant: Reponse, f: FormData): Promise<Reponse> {
  const lu = schemaRappel.safeParse(Object.fromEntries(f));
  if (estUnRobot(f)) return { ok: true, message: "C'est noté." };
  if (!lu.success) return erreurs(lu.error, f);
  if (!autoriser(`rappel:${await adresseIp()}`, 10, HEURE)) return trop(f);
  const r = ajouterRappel(lu.data);
  if (!r) return { ok: false, message: "Vous avez déjà vingt rappels. Effacez-en un depuis un de nos mails.", saisie: saisieDe(f) };
  mailRappelInscrit(r);
  return { ok: true, message: `C'est noté\u00a0: on vous écrit deux semaines avant ${r.occasion.toLowerCase()} de ${r.pourQui}.` };
}

export async function effacerRappel(jeton: string) {
  supprimerRappel(jeton);
  redirect(`/cadeaux/${encodeURIComponent(jeton)}`);
}

/** Se désinscrire demande un vrai geste : les messageries ouvrent parfois les liens toutes seules. */
export async function nePlusRecevoir(jeton: string) {
  refuserTout(jeton);
  redirect(`/desinscription/${encodeURIComponent(jeton)}`);
}

export async function resterInscrit(jeton: string) {
  const a = abonneParJeton(jeton);
  if (a) abonner({ email: a.email, prenom: a.prenom, origine: "site" });
  redirect(`/desinscription/${encodeURIComponent(jeton)}`);
}
