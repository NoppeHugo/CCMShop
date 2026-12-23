"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "@/outils/zod";
import { bd, t } from "@/db";
import { champEmail } from "@/outils/champs";
import { choisirMotDePasse, compteParEmail, creerLien, inviter, retirerCompte, schemaMotDePasse, verifierConnexion } from "@/securite/comptes";
import { adresseIp, autoriser, HEURE, MINUTE, oublierEssais } from "@/securite/limites";
import { fermerSession, ouvrirSession } from "@/securite/session";
import { smtpRegle } from "@/services/courriels/file";
import { mailInvitation, mailMotDePasseOublie } from "@/services/courriels/messages";
import { gerer, refus, verifier } from "./commun";

/* ---------- Avant d'être connecté ---------- */

export type EtatAcces = { ok: boolean; message: string; email?: string } | null;

const texte = (f: FormData, nom: string, max: number) => String(f.get(nom) ?? "").slice(0, max);

export async function seConnecter(_avant: EtatAcces, f: FormData): Promise<EtatAcces> {
  const email = texte(f, "email", 160).trim().toLowerCase();
  const ip = await adresseIp();
  const essai = `connexion:${email}:${ip}`;
  if (!autoriser(essai, 8, 15 * MINUTE) || !autoriser(`connexion:${ip}`, 40, 15 * MINUTE) || !autoriser(`connexion:${email}`, 80, HEURE))
    return { ok: false, message: "Beaucoup d’essais d’affilée. Attendez un quart d’heure, ou choisissez un nouveau mot de passe.", email };
  const compte = await verifierConnexion(email, texte(f, "motDePasse", 200));
  if (!compte) return { ok: false, message: "L’adresse ou le mot de passe n’est pas le bon. Vérifiez les majuscules.", email };
  oublierEssais(essai);
  await ouvrirSession(compte.id);
  redirect("/admin");
}

export async function demanderLien(_avant: EtatAcces, f: FormData): Promise<EtatAcces> {
  const email = texte(f, "email", 160).trim().toLowerCase();
  if (!autoriser(`oubli:${await adresseIp()}`, 6, HEURE)) return { ok: false, message: "Vous avez déjà demandé plusieurs liens. Regardez dans vos mails, ou réessayez dans une heure.", email };
  const compte = compteParEmail(email);
  if (compte) mailMotDePasseOublie(compte, creerLien(compte.id, 2));
  // Même réponse dans tous les cas : on ne dit pas à un inconnu qui a un accès.
  return { ok: true, message: "Si cette adresse a un accès, un mail vient de partir. Il contient un lien pour choisir un nouveau mot de passe." };
}

export async function choisirAcces(jeton: string, _avant: EtatAcces, f: FormData): Promise<EtatAcces> {
  if (!autoriser(`bienvenue:${await adresseIp()}`, 20, HEURE)) return { ok: false, message: "Beaucoup d’essais d’affilée. Réessayez dans une heure." };
  const lu = schemaMotDePasse.safeParse(f.get("motDePasse"));
  if (!lu.success) return { ok: false, message: lu.error.issues[0]!.message };
  const id = await choisirMotDePasse(jeton, lu.data);
  if (!id) return { ok: false, message: "Ce lien a déjà servi, ou il est trop vieux. Demandez-en un nouveau." };
  await ouvrirSession(id);
  redirect("/admin/telephone?bienvenue=1");
}

export async function seDeconnecter() {
  await fermerSession();
  redirect("/admin/connexion");
}

/* ---------- Qui peut gérer la boutique ---------- */

export const inviterQuelquun = async (f: FormData) =>
  gerer(() => {
    const lu = verifier(z.object({ nom: z.string().trim().min(1, "Son prénom").max(60), email: champEmail }), Object.fromEntries(f));
    if (!lu.ok) return lu.retour;
    const { compte, lien } = inviter(lu.v.email, lu.v.nom);
    mailInvitation(compte, lien);
    return smtpRegle()
      ? { ok: true, message: `Un mail est parti vers ${compte.email}.` }
      : { ok: true, message: "L’accès est créé. Les mails ne sont pas branchés\u00a0: envoyez-lui le lien vous-même.", lien };
  });

export const retirerAcces = async (id: number) =>
  gerer((u) => {
    if (u.id === id) return refus("C’est votre propre accès. Demandez à quelqu’un d’autre de le retirer.");
    return retirerCompte(z.number().int().parse(id)) ? { ok: true, message: "Cet accès est retiré." } : refus("C’est le dernier accès\u00a0: il faut en garder un.");
  });

export const deconnecterAppareil = async (sessionId: string) =>
  gerer((u) => {
    bd().delete(t.sessions).where(and(eq(t.sessions.id, z.string().parse(sessionId)), eq(t.sessions.utilisateurId, u.id))).run();
    return { ok: true, message: "Cet appareil devra se reconnecter." };
  });

/** Changer son propre mot de passe : le lien arrive par mail, comme pour un oubli. */
export const changerMonMotDePasse = async () => gerer((u) => ({ ok: true, vers: new URL(creerLien(u.id, 1)).pathname }));
