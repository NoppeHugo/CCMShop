import "server-only";
import { and, asc, eq, gt, lt, ne } from "drizzle-orm";
import { z } from "@/outils/zod";
import { bd, t } from "@/db";
import { champEmail } from "@/outils/champs";
import { adresseSite } from "@/outils/site";
import { empreinte, jetonAleatoire } from "./jetons";
import { chiffrerMotDePasse, verifierMotDePasse } from "./motdepasse";

export const schemaMotDePasse = z
  .string()
  .min(10, "Au moins 10 caractères. Trois mots au hasard, c’est parfait.")
  .max(200, "C’est un peu long.");

const HEURE = 3_600_000;

export const listerComptes = () =>
  bd().select().from(t.utilisateurs).orderBy(asc(t.utilisateurs.id)).all().map(({ motDePasse, ...u }) => ({ ...u, invite: !motDePasse }));

export const compteParEmail = (email: string) =>
  bd().select().from(t.utilisateurs).where(eq(t.utilisateurs.email, email.trim().toLowerCase())).get();

/** Lien à usage unique pour choisir son mot de passe. Un nouveau lien annule le précédent. */
export function creerLien(utilisateurId: number, heures: number) {
  const jeton = jetonAleatoire(32);
  bd().transaction((tx) => {
    tx.delete(t.liens).where(lt(t.liens.expireLe, new Date())).run();
    tx.delete(t.liens).where(eq(t.liens.utilisateurId, utilisateurId)).run();
    tx.insert(t.liens).values({ id: empreinte(jeton), utilisateurId, expireLe: new Date(Date.now() + heures * HEURE) }).run();
  });
  return `${adresseSite()}/admin/bienvenue/${jeton}`;
}

/** Crée l'accès s'il n'existe pas et renvoie un lien d'invitation valable une semaine. */
export function inviter(email: string, nom: string) {
  const propre = champEmail.parse(email);
  const compte =
    compteParEmail(propre) ??
    bd().insert(t.utilisateurs).values({ email: propre, nom: nom.trim().slice(0, 60) || "Atelier" }).returning().get();
  return { compte, lien: creerLien(compte.id, 24 * 7) };
}

export function compteDuLien(jeton: string) {
  return bd()
    .select({ id: t.utilisateurs.id, nom: t.utilisateurs.nom, email: t.utilisateurs.email })
    .from(t.liens)
    .innerJoin(t.utilisateurs, eq(t.utilisateurs.id, t.liens.utilisateurId))
    .where(and(eq(t.liens.id, empreinte(jeton)), gt(t.liens.expireLe, new Date())))
    .get();
}

/** Enregistre le mot de passe, consomme le lien et déconnecte les autres appareils. */
export async function choisirMotDePasse(jeton: string, motDePasse: string) {
  const chiffre = await chiffrerMotDePasse(schemaMotDePasse.parse(motDePasse));
  return bd().transaction((tx) => {
    const [lien] = tx
      .delete(t.liens)
      .where(and(eq(t.liens.id, empreinte(jeton)), gt(t.liens.expireLe, new Date())))
      .returning()
      .all();
    if (!lien) return null;
    tx.update(t.utilisateurs).set({ motDePasse: chiffre }).where(eq(t.utilisateurs.id, lien.utilisateurId)).run();
    tx.delete(t.sessions).where(eq(t.sessions.utilisateurId, lien.utilisateurId)).run();
    return lien.utilisateurId;
  });
}

export async function verifierConnexion(email: string, motDePasse: string) {
  const compte = compteParEmail(email);
  const bon = await verifierMotDePasse(motDePasse, compte?.motDePasse);
  return bon && compte ? compte : null;
}

/** On ne peut pas retirer le dernier accès : la boutique n'aurait plus personne aux commandes. */
export function retirerCompte(id: number) {
  return bd().transaction((tx) => {
    const autre = tx.select().from(t.utilisateurs).where(ne(t.utilisateurs.id, id)).all().find((u) => u.motDePasse);
    if (!autre) return false;
    tx.delete(t.utilisateurs).where(eq(t.utilisateurs.id, id)).run();
    return true;
  });
}
