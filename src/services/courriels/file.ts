import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { and, asc, count, desc, eq, isNotNull, lt, lte } from "drizzle-orm";
import nodemailer, { type Transporter } from "nodemailer";
import { bd, t } from "@/db";
import { listerComptes } from "@/securite/comptes";
import { lireReglages } from "@/metier/reglages";
import { dossierDonnees } from "@/outils/chemins";
import { nomDomaine } from "@/outils/site";
import { pdfConditions } from "../documents/conditions";
import { pdfFacture } from "../documents/facture";
import { modeDemonstration } from "../paiement";
import type { Courriel } from "./gabarit";

type EnAttente = typeof t.courriels.$inferSelect;

/** Attente avant chaque nouvel essai, en minutes. Au bout d'une dizaine de jours, on abandonne et on le signale. */
const REPRISES = [1, 5, 15, 60, 180, 720, 1440, 2880, 4320, 4320];
/** Un petit serveur de mail bloque les envois en rafale : les nouvelles de l'atelier partent par paquets. */
const PAR_PASSAGE = 40;

export const smtpRegle = () => Boolean(process.env.SMTP_HOTE);

export function expediteur() {
  const { entreprise } = lireReglages();
  return process.env.MAIL_EXPEDITEUR || `${entreprise.nom} <${entreprise.email || `bonjour@${nomDomaine()}`}>`;
}

/** Les adresses de l'atelier : chaque compte de gestion, plus celles ajoutées dans les réglages. */
export function adressesAtelier() {
  const { alertes } = lireReglages();
  const copies = alertes.copie.split(/[\s,;]+/).filter((a) => a.includes("@"));
  return [...new Set([...listerComptes().map((c) => c.email), ...copies])];
}

export function mettreEnFile(
  destinataire: string | string[],
  { sujet, html, texte }: Courriel,
  options: { repondreA?: string; commandeId?: number; factureId?: number; desinscription?: string } = {},
) {
  const adresses = Array.isArray(destinataire) ? destinataire : [destinataire];
  if (adresses.length === 0) return;
  bd()
    .insert(t.courriels)
    .values(adresses.map((a) => ({ destinataire: a, sujet, html, texte, ...options })))
    .run();
  // Juste après le travail en cours : les mails demandés ensemble partent dans le même paquet.
  queueMicrotask(() => void envoyerCourriels());
}

const memoire = globalThis as unknown as { __mail?: { transport: Transporter | null; enCours: Promise<number> | null } };
const etat = (memoire.__mail ??= { transport: null, enCours: null });

export function optionsSmtp() {
  const port = Number(process.env.SMTP_PORT ?? 587);
  return {
    host: process.env.SMTP_HOTE,
    port,
    secure: port === 465,
    // Hors chiffrement direct, on exige le passage en TLS, sauf vers un serveur de test local.
    requireTLS: port !== 465 && process.env.SMTP_SANS_TLS !== "1",
    ignoreTLS: process.env.SMTP_SANS_TLS === "1",
    auth: process.env.SMTP_UTILISATEUR ? { user: process.env.SMTP_UTILISATEUR, pass: process.env.SMTP_MOT_DE_PASSE ?? "" } : undefined,
    connectionTimeout: 15_000,
    socketTimeout: 30_000,
  };
}

const transport = () => (etat.transport ??= nodemailer.createTransport(optionsSmtp()));

/** La facture part avec les conditions de vente du jour : ensemble, elles confirment l'achat. */
async function piecesJointes(factureId: number | null) {
  const f = factureId ? bd().select().from(t.factures).where(eq(t.factures.id, factureId)).get() : undefined;
  if (!f) return [];
  const pdf = (nom: string, content: Buffer) => ({ filename: `${nom}.pdf`, content, contentType: "application/pdf" });
  return f.type === "facture" ? [pdf(`facture-${f.numero}`, await pdfFacture(f)), pdf("conditions-de-vente", await pdfConditions())] : [pdf(`note-de-credit-${f.numero}`, await pdfFacture(f))];
}

/** Sans serveur de mail, en développement ou en démonstration : le mail devient un fichier qu'on peut ouvrir. */
async function deposer(c: EnAttente) {
  const dossier = path.join(dossierDonnees(), "courriels");
  await fs.mkdir(dossier, { recursive: true });
  const nom = `${String(c.id).padStart(5, "0")}-${c.destinataire.replace(/[^a-z0-9@.]/gi, "_")}`;
  await fs.writeFile(path.join(dossier, `${nom}.html`), c.html);
  await fs.writeFile(path.join(dossier, `${nom}.txt`), `À\u00a0: ${c.destinataire}\nSujet\u00a0: ${c.sujet}\n\n${c.texte}`);
}

async function envoyer(c: EnAttente) {
  if (!smtpRegle()) {
    // Dès que Stripe est branché, un mail attend son serveur au lieu de finir dans un fichier que personne ne lit.
    if (process.env.NODE_ENV === "production" && !modeDemonstration()) throw new Error("Aucun serveur de mail n’est réglé (SMTP_HOTE).");
    return deposer(c);
  }
  await transport().sendMail({
    from: expediteur(),
    to: c.destinataire,
    replyTo: c.repondreA ?? (lireReglages().entreprise.email || undefined),
    subject: c.sujet,
    html: c.html,
    text: c.texte,
    attachments: await piecesJointes(c.factureId),
    headers: c.desinscription
      ? { "List-Unsubscribe": `<${c.desinscription.replace("/desinscription/", "/api/desinscription/")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
      : undefined,
  });
}

async function vider() {
  let partis = 0;
  const file = bd()
    .select()
    .from(t.courriels)
    .where(and(eq(t.courriels.statut, "a_envoyer"), lte(t.courriels.prochainEssaiLe, new Date())))
    // Une confirmation de commande passe devant les nouvelles de l'atelier.
    .orderBy(isNotNull(t.courriels.desinscription), asc(t.courriels.prochainEssaiLe), asc(t.courriels.id))
    .limit(PAR_PASSAGE)
    .all();
  for (const c of file) {
    try {
      await envoyer(c);
      bd().update(t.courriels).set({ statut: "envoye", envoyeLe: new Date(), erreur: null }).where(eq(t.courriels.id, c.id)).run();
      partis++;
    } catch (erreur) {
      const essais = c.essais + 1;
      const attente = REPRISES[c.essais];
      const message = erreur instanceof Error ? erreur.message : String(erreur);
      console.error(`Mail ${c.id} non envoyé (essai ${essais}) : ${message}`);
      bd()
        .update(t.courriels)
        .set({
          essais,
          erreur: message.slice(0, 500),
          ...(attente ? { prochainEssaiLe: new Date(Date.now() + attente * 60_000) } : { statut: "echec" as const }),
        })
        .where(eq(t.courriels.id, c.id))
        .run();
    }
  }
  return partis;
}

/** Vide la file. Deux appels en même temps partagent le même passage : un mail ne part pas deux fois. */
export function envoyerCourriels(): Promise<number> {
  etat.enCours ??= vider().finally(() => (etat.enCours = null));
  return etat.enCours;
}

/** Ce que l'espace de gestion affiche quand un mail reste bloqué. */
export function mailsBloques() {
  return bd()
    .select()
    .from(t.courriels)
    .where(and(eq(t.courriels.statut, "a_envoyer"), lte(t.courriels.essais, 99)))
    .orderBy(desc(t.courriels.id))
    .all()
    .filter((c) => c.essais > 0)
    .concat(bd().select().from(t.courriels).where(eq(t.courriels.statut, "echec")).orderBy(desc(t.courriels.id)).limit(20).all());
}

/** Remet en route les mails abandonnés, après avoir corrigé les réglages par exemple. */
export function relancerMails() {
  bd().update(t.courriels).set({ statut: "a_envoyer", essais: 0, prochainEssaiLe: new Date() }).where(eq(t.courriels.statut, "echec")).run();
  bd().update(t.courriels).set({ prochainEssaiLe: new Date() }).where(eq(t.courriels.statut, "a_envoyer")).run();
  etat.transport?.close();
  etat.transport = null;
  return envoyerCourriels();
}

export const nombreEnFile = () => bd().select({ n: count() }).from(t.courriels).where(eq(t.courriels.statut, "a_envoyer")).get()!.n;

/** Le contenu des mails partis n'a plus d'utilité après trois mois, et il contient des adresses. */
export const oublierVieuxMails = () =>
  bd()
    .delete(t.courriels)
    .where(and(eq(t.courriels.statut, "envoye"), lt(t.courriels.creeLe, new Date(Date.now() - 90 * 86_400_000))))
    .run();
