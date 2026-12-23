import "server-only";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { z } from "@/outils/zod";
import { bd, t } from "@/db";
import { lireReglages } from "@/metier/reglages";
import { dossierDonnees } from "@/outils/chemins";
import { adresseSite } from "@/outils/site";

type Cles = { publicKey: string; privateKey: string };
const memoire = globalThis as unknown as { __vapid?: Cles };

/**
 * Les clés qui signent les notifications. Créées au premier usage et gardées avec les données :
 * si elles changeaient, tous les téléphones devraient se réabonner.
 */
function cles(): Cles {
  if (memoire.__vapid) return memoire.__vapid;
  const fichier = path.join(dossierDonnees(), "vapid.json");
  try {
    memoire.__vapid = JSON.parse(fs.readFileSync(fichier, "utf8")) as Cles;
  } catch {
    fs.mkdirSync(dossierDonnees(), { recursive: true });
    memoire.__vapid = generateVAPIDKeys();
    fs.writeFileSync(fichier, JSON.stringify(memoire.__vapid), { mode: 0o600 });
  }
  return memoire.__vapid;
}

export const clePublique = () => cles().publicKey;

export const schemaAbonnement = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(1000),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
});

export function abonnerAppareil(utilisateurId: number, a: z.output<typeof schemaAbonnement>, appareil: string) {
  const valeurs = { utilisateurId, endpoint: a.endpoint, p256dh: a.keys.p256dh, auth: a.keys.auth, appareil };
  bd().insert(t.abonnementsPush).values(valeurs).onConflictDoUpdate({ target: t.abonnementsPush.endpoint, set: valeurs }).run();
}

export const desabonnerAppareil = (endpoint: string) =>
  bd().delete(t.abonnementsPush).where(eq(t.abonnementsPush.endpoint, endpoint)).run();

export const appareilsAbonnes = () =>
  bd()
    .select({ id: t.abonnementsPush.id, appareil: t.abonnementsPush.appareil, creeLe: t.abonnementsPush.creeLe, utilisateurId: t.abonnementsPush.utilisateurId })
    .from(t.abonnementsPush)
    .all();

export type Notification = {
  titre: string;
  corps: string;
  /** Page ouverte quand on touche la notification. */
  lien: string;
  /** Deux notifications de même étiquette se remplacent au lieu de s'empiler. */
  etiquette?: string;
  /** Pastille sur l'icône de l'application : nombre de commandes à préparer. */
  pastille?: number;
};

/** Prévient tous les téléphones abonnés. Un appareil qui a retiré l'application est oublié. */
export async function notifier(n: Notification, { utilisateurId }: { utilisateurId?: number } = {}) {
  const appareils = bd()
    .select()
    .from(t.abonnementsPush)
    .where(utilisateurId ? eq(t.abonnementsPush.utilisateurId, utilisateurId) : undefined)
    .all();
  if (appareils.length === 0) return { envoyees: 0, perdues: 0 };

  const { publicKey, privateKey } = cles();
  const { entreprise } = lireReglages();
  const sujet = entreprise.email ? `mailto:${entreprise.email}` : adresseSite().startsWith("https:") ? adresseSite() : "mailto:bonjour@exemple.be";
  let [envoyees, perdues] = [0, 0];
  await Promise.all(
    appareils.map(async (a) => {
      try {
        await sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(n), {
          vapidDetails: { subject: sujet, publicKey, privateKey },
          TTL: 3 * 86_400,
          urgency: "high",
          timeout: 15_000,
        });
        envoyees++;
      } catch (erreur) {
        perdues++;
        const code = (erreur as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) desabonnerAppareil(a.endpoint);
        else console.error(`Notification refusée pour ${a.appareil}\u00a0: ${code ?? (erreur instanceof Error ? erreur.message : "")}`);
      }
    }),
  );
  return { envoyees, perdues };
}
