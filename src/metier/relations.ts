import "server-only";
import { and, asc, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { z } from "@/outils/zod";
import { bd, t } from "@/db";
import { champEmail } from "@/outils/champs";
import { enFrancais, jourCivil } from "@/outils/format";
import type { LigneRetractee } from "@/outils/types";
import { jetonAleatoire } from "@/securite/jetons";

/* ---------- Nouvelles de l'atelier ---------- */

export type Abonne = typeof t.abonnes.$inferSelect;

export const schemaAbonne = z.object({
  email: champEmail,
  prenom: z.string().trim().max(60).default(""),
  origine: z.enum(["site", "commande", "carte", "marche"]).default("site"),
});

/** Inscrit, ou réinscrit quelqu'un qui était parti. */
export function abonner(v: z.output<typeof schemaAbonne>): Abonne {
  return bd()
    .insert(t.abonnes)
    .values({ ...v, jeton: jetonAleatoire() })
    .onConflictDoUpdate({ target: t.abonnes.email, set: { desinscritLe: null } })
    .returning()
    .get();
}

/**
 * Le client s'était trompé d'adresse mail en commandant : son inscription le suit.
 * Elle change de jeton : le lien « ne plus m'écrire » déjà parti chez un inconnu ne doit pas désinscrire le client.
 */
export function deplacerAbonne(ancienne: string, nouvelle: string) {
  const [a] = bd()
    .delete(t.abonnes)
    .where(and(eq(t.abonnes.email, ancienne), eq(t.abonnes.origine, "commande"), isNull(t.abonnes.desinscritLe)))
    .returning()
    .all();
  if (a) abonner({ email: nouvelle, prenom: a.prenom, origine: "commande" });
}

export const abonneParJeton = (jeton: string) => bd().select().from(t.abonnes).where(eq(t.abonnes.jeton, jeton)).get();

export const abonnesActifs = () =>
  bd().select().from(t.abonnes).where(isNull(t.abonnes.desinscritLe)).orderBy(desc(t.abonnes.id)).all();

/**
 * Le mail de remerciement part vers quelqu'un qui n'est pas forcément abonné :
 * il lui faut quand même un lien « ne plus m'écrire ».
 */
export function jetonDeRefus(adresse: string) {
  const deja = bd().select().from(t.abonnes).where(eq(t.abonnes.email, adresse)).get();
  if (deja) return { jeton: deja.jeton, refuse: deja.desinscritLe !== null && deja.origine === "refus" };
  const jeton = jetonAleatoire();
  // Une ligne « désinscrite » d'origine « client » : elle porte le lien sans abonner personne.
  bd().insert(t.abonnes).values({ email: adresse, jeton, origine: "client", desinscritLe: new Date() }).run();
  return { jeton, refuse: false };
}

/** « Ne plus jamais m'écrire » : retient le refus, même pour le mail de remerciement. */
export const refuserTout = (jeton: string) =>
  bd().update(t.abonnes).set({ desinscritLe: new Date(), origine: "refus" }).where(eq(t.abonnes.jeton, jeton)).returning().get();

export const abonneParId = (id: number) => bd().select().from(t.abonnes).where(eq(t.abonnes.id, id)).get();

/** Garde une trace d'un mail à tous. Rend faux si ce mail est déjà parti. */
export const noterNouvelle = (v: Pick<typeof t.nouvelles.$inferInsert, "cle" | "sujet" | "texte" | "destinataires">) => bd().insert(t.nouvelles).values(v).onConflictDoNothing().run().changes > 0;
export const nouvellesEnvoyees = () => bd().select().from(t.nouvelles).orderBy(desc(t.nouvelles.id)).limit(60).all();

/* ---------- Pense-bête cadeau ---------- */

export type Rappel = typeof t.rappels.$inferSelect;
/** Le rappel part deux semaines avant : le temps de choisir, de fabriquer et d'envoyer. */
export const AVANCE_JOURS = 14;

export const schemaRappel = z
  .object({
    email: champEmail,
    pourQui: z.string().trim().min(1, "Pour qui\u00a0?").max(60).transform(enFrancais),
    occasion: z.string().trim().min(1, "Quelle occasion\u00a0?").max(60).transform(enFrancais),
    jour: z.coerce.number().int().min(1).max(31),
    mois: z.coerce.number().int().min(1).max(12),
  })
  .refine((v) => v.jour <= new Date(Date.UTC(2028, v.mois, 0)).getUTCDate(), { path: ["jour"], message: "Ce jour n’existe pas." });

/** « Mamie, l’anniversaire » : les deux réponses côte à côte, sans deviner s'il faut « de », « du » ou « d’ ». */
export const nommerRappel = (r: Pick<Rappel, "pourQui" | "occasion">) =>
  `${r.pourQui}, ${r.occasion.replace(/^(L’|Les? |La |Son |Sa |Ses |Nos |Notre |Votre )/, (mot) => mot.toLowerCase())}`;

export function ajouterRappel(v: z.output<typeof schemaRappel>) {
  const nombre = bd().select({ n: sql<number>`count(*)` }).from(t.rappels).where(eq(t.rappels.email, v.email)).get()!.n;
  if (nombre >= 20) return null;
  return bd().insert(t.rappels).values({ ...v, jeton: jetonAleatoire() }).returning().get();
}

export const rappelParJeton = (jeton: string) => bd().select().from(t.rappels).where(eq(t.rappels.jeton, jeton)).get();
export const supprimerRappel = (jeton: string) => bd().delete(t.rappels).where(eq(t.rappels.jeton, jeton)).returning().get();

/** Rappels dont la date tombe dans les deux semaines et qui n'ont pas encore été envoyés cette fois-ci. */
export function rappelsAEnvoyer(maintenant = new Date()): { rappel: Rappel; date: string; annee: number }[] {
  const aujourdhui = jourCivil(maintenant);
  const limite = jourCivil(new Date(maintenant.getTime() + AVANCE_JOURS * 86_400_000));
  const sortie: { rappel: Rappel; date: string; annee: number }[] = [];
  for (const rappel of bd().select().from(t.rappels).all()) {
    const premiere = Number(aujourdhui.slice(0, 4));
    for (const annee of [premiere, premiere + 1]) {
      // Le 29 février des années ordinaires se fête le 28.
      const dernierJour = new Date(Date.UTC(annee, rappel.mois, 0)).getUTCDate();
      const jour = Math.min(rappel.jour, dernierJour);
      const date = `${annee}-${String(rappel.mois).padStart(2, "0")}-${String(jour).padStart(2, "0")}`;
      if (date < aujourdhui || date > limite) continue;
      if (rappel.dernierEnvoi !== null && rappel.dernierEnvoi >= annee) continue;
      sortie.push({ rappel, date, annee });
    }
  }
  return sortie;
}

export const noterRappelEnvoye = (id: number, annee: number) =>
  bd().update(t.rappels).set({ dernierEnvoi: annee }).where(eq(t.rappels.id, id)).run();

/* ---------- Messages ---------- */

export type Message = typeof t.messages.$inferSelect;

export const schemaMessage = z.object({
  nom: z.string().trim().min(1, "Votre nom").max(80),
  email: champEmail,
  sujet: z.string().trim().min(1, "Quelques mots suffisent").max(120).transform(enFrancais),
  message: z.string().trim().min(5, "Écrivez-nous quelques mots.").max(4000).transform(enFrancais),
});

export const recevoirMessage = (v: z.output<typeof schemaMessage>) => bd().insert(t.messages).values(v).returning().get();
export const listerMessages = (limite = 100) => bd().select().from(t.messages).orderBy(desc(t.messages.id)).limit(limite).all();
export const nombreNonLus = () =>
  bd().select({ n: sql<number>`count(*)` }).from(t.messages).where(isNull(t.messages.luLe)).get()!.n;
export const marquerLu = (id: number, lu = true) =>
  bd().update(t.messages).set({ luLe: lu ? new Date() : null }).where(eq(t.messages.id, id)).run();
export const supprimerMessage = (id: number) => bd().delete(t.messages).where(eq(t.messages.id, id)).run();

/* ---------- Marchés ---------- */

export type Marche = typeof t.marches.$inferSelect;

const jourCivilValide = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choisissez une date.");
export const schemaMarche = z
  .object({
    nom: z.string().trim().min(1, "Le nom du marché").max(100),
    lieu: z.string().trim().min(1, "Où ça se passe").max(160),
    debut: jourCivilValide,
    fin: jourCivilValide,
    horaires: z.string().trim().max(120).default(""),
    visible: z.boolean().default(true),
  })
  .refine((v) => v.fin >= v.debut, { path: ["fin"], message: "La fin est avant le début." });

export const marchesAVenir = (limite = 20) =>
  bd()
    .select()
    .from(t.marches)
    .where(and(eq(t.marches.visible, true), gte(t.marches.fin, jourCivil())))
    .orderBy(asc(t.marches.debut))
    .limit(limite)
    .all();

/** Le marché en cours aujourd'hui, pour proposer la caisse dès l'ouverture de l'application. */
export const marcheDuJour = () =>
  bd().select().from(t.marches).where(and(lte(t.marches.debut, jourCivil()), gte(t.marches.fin, jourCivil()))).get();

export const tousLesMarches = () => bd().select().from(t.marches).orderBy(desc(t.marches.debut)).all();
export const marcheParId = (id: number) => bd().select().from(t.marches).where(eq(t.marches.id, id)).get();

export function enregistrerMarche(v: z.output<typeof schemaMarche>, id?: number) {
  return id
    ? bd().update(t.marches).set(v).where(eq(t.marches.id, id)).returning().get()
    : bd().insert(t.marches).values(v).returning().get();
}
export const supprimerMarche = (id: number) => bd().delete(t.marches).where(eq(t.marches.id, id)).run();

/* ---------- Rétractation ---------- */

export type Retractation = typeof t.retractations.$inferSelect;
export const DELAI_RETRACTATION_JOURS = 14;

type CommandeDatee = { livreeLe: Date | null; canal: string; statut: string };

/**
 * Le délai court à partir de la réception. Tant qu'on ne la connaît pas, la rétractation reste ouverte.
 * On laisse un jour de marge : le délai légal commence le lendemain de la livraison.
 */
export function retractationPossible(c: CommandeDatee, maintenant = new Date()) {
  if (c.canal !== "site" || !["payee", "prete", "expediee", "livree"].includes(c.statut)) return false;
  if (!c.livreeLe) return true;
  return maintenant.getTime() <= c.livreeLe.getTime() + (DELAI_RETRACTATION_JOURS + 1) * 86_400_000;
}

export const enregistrerRetractation = (v: { commandeId: number; nom: string; email: string; lignes: LigneRetractee[]; motif: string }) =>
  bd().insert(t.retractations).values(v).returning().get();

export const retractationsDe = (commandeId: number) =>
  bd().select().from(t.retractations).where(eq(t.retractations.commandeId, commandeId)).orderBy(asc(t.retractations.id)).all();

export const retractationsATraiter = () =>
  bd()
    .select({ retractation: t.retractations, numero: t.commandes.numero })
    .from(t.retractations)
    .innerJoin(t.commandes, eq(t.commandes.id, t.retractations.commandeId))
    .where(isNull(t.retractations.traiteeLe))
    .orderBy(asc(t.retractations.id))
    .all();

export const retractationParId = (id: number) => bd().select().from(t.retractations).where(eq(t.retractations.id, id)).get();

export const traiterRetractation = (id: number) =>
  bd().update(t.retractations).set({ traiteeLe: new Date() }).where(eq(t.retractations.id, id)).run();
