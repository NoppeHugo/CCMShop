import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { and, eq, inArray, isNull, lt, lte, sql } from "drizzle-orm";
import { bd, copierBase, t } from "@/db";
import { verifierCampagne } from "@/metier/campagnes";
import { annulerEnAttente, commandeParId, commandesExpirees, marquerLivree } from "@/metier/commandes";
import { oublierVieuxEssais } from "@/metier/creations";
import { lireReglages } from "@/metier/reglages";
import { jetonDeRefus, noterRappelEnvoye, rappelsAEnvoyer, retractationsDe } from "@/metier/relations";
import { dossierPhotos, dossierSauvegardes } from "@/outils/chemins";
import { jourCivil } from "@/outils/format";
import { envoyerCourriels, oublierVieuxMails } from "./courriels/file";
import { mailMerci, mailRappelCadeau } from "./courriels/messages";
import { confirmerCommande } from "./evenements";
import { etatPaiement, fermerPaiement, patienter } from "./paiement";
import { supprimerPhoto } from "./photos";

/**
 * Ce que la boutique fait toute seule, sans visiteur : vider la file de mails, rendre le stock des
 * paniers abandonnés, écrire les rappels, sauvegarder la base.
 */

const JOUR = 86_400_000;

const heureBelge = (d: Date) => Number(new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", hour: "2-digit", hourCycle: "h23" }).format(d).slice(0, 2));

/**
 * Un paiement abandonné rend les pièces à la vitrine. On demande d'abord à Stripe où il en est :
 * un avis perdu en route ne doit pas faire annuler une commande payée.
 */
export async function trierPaiementsExpires(maintenant = new Date()) {
  for (const c of commandesExpirees(maintenant)) {
    try {
      const p = await etatPaiement(c);
      if (p.etat === "paye") confirmerCommande(c.id, { stripePaiement: p.paiement });
      else if (p.etat === "attente") patienter(c.id);
      else {
        if (p.etat === "en_cours") await fermerPaiement(c);
        annulerEnAttente(c.id);
      }
    } catch (e) {
      // Stripe ne répond pas : on garde la réservation et on reviendra dans une minute.
      console.error(`Commande ${c.id}, paiement à vérifier\u00a0:`, e instanceof Error ? e.message : e);
    }
  }
}

/** Le mot de Sylvie, une dizaine de jours après la livraison, avec un code pour la prochaine fois. */
export function envoyerMercis(maintenant = new Date()) {
  const { marketing: m } = lireReglages();
  if (!m.merciActif) return 0;
  const reference = sql<number>`coalesce(${t.commandes.livreeLe}, ${t.commandes.expedieeLe} + 259200)`;
  const seconde = (jours: number) => Math.floor((maintenant.getTime() - jours * JOUR) / 1000);
  const ids = bd()
    .select({ id: t.commandes.id })
    .from(t.commandes)
    .where(
      and(
        eq(t.commandes.canal, "site"),
        inArray(t.commandes.statut, ["expediee", "livree"]),
        eq(t.commandes.rembourseCents, 0),
        isNull(t.commandes.merciLe),
        sql`${reference} <= ${seconde(m.merciJours)}`,
        // Si l'option vient d'être activée, on n'écrit pas à des clients d'il y a six mois.
        sql`${reference} >= ${seconde(m.merciJours + 21)}`,
      ),
    )
    .limit(40)
    .all();
  const campagne = m.merciCampagneId ? bd().select().from(t.campagnes).where(eq(t.campagnes.id, m.merciCampagneId)).get() : undefined;
  let envoyes = 0;
  for (const { id } of ids) {
    const c = commandeParId(id)!;
    bd().update(t.commandes).set({ merciLe: maintenant }).where(eq(t.commandes.id, id)).run();
    if (jetonDeRefus(c.email).refuse || retractationsDe(id).length > 0) continue;
    mailMerci(c, campagne && verifierCampagne(campagne, { email: c.email, maintenant }).ok ? campagne : null);
    envoyes++;
  }
  return envoyes;
}

export function envoyerRappels(maintenant = new Date()) {
  if (!lireReglages().marketing.rappelsActifs) return 0;
  const liste = rappelsAEnvoyer(maintenant);
  for (const { rappel, date, annee } of liste) {
    noterRappelEnvoye(rappel.id, annee);
    mailRappelCadeau(rappel, date);
  }
  return liste.length;
}

/** Sans suivi, personne ne dit que le colis est arrivé. Deux semaines après l'envoi, on le considère livré. */
export function classerLivraisons(maintenant = new Date()) {
  const anciennes = bd()
    .select({ id: t.commandes.id })
    .from(t.commandes)
    .where(and(eq(t.commandes.statut, "expediee"), lte(t.commandes.expedieeLe, new Date(maintenant.getTime() - 14 * JOUR))))
    .all();
  for (const { id } of anciennes) marquerLivree(id);
}

/** Une copie de la base par nuit : quatorze jours, puis une par mois pendant un an. */
export async function sauvegarder(maintenant = new Date()) {
  const dossier = dossierSauvegardes();
  await fs.mkdir(dossier, { recursive: true });
  const jour = jourCivil(maintenant);
  const cible = path.join(dossier, `boutique-${jour}.db`);
  await fs.rm(cible, { force: true });
  copierBase(cible);
  const copies = (await fs.readdir(dossier)).filter((f) => /^boutique-\d{4}-\d{2}-\d{2}\.db$/.test(f)).toSorted().toReversed();
  const mois = new Set<string>();
  for (const [i, f] of copies.entries()) {
    const m = f.slice(9, 16);
    // La plus ancienne copie gardée de chaque mois sert de copie mensuelle.
    const premiereDuMois = !copies.slice(i + 1).some((g) => g.slice(9, 16) === m);
    if (i < 14) continue;
    if (premiereDuMois && mois.size < 12) mois.add(m);
    else await fs.rm(path.join(dossier, f), { force: true });
  }
  return cible;
}

/** Les jours pour lesquels une copie existe, la plus récente d'abord. */
export async function listerSauvegardes() {
  const fichiers = await fs.readdir(dossierSauvegardes()).catch(() => [] as string[]);
  return fichiers.flatMap((f) => /^boutique-(\d{4}-\d{2}-\d{2})\.db$/.exec(f)?.[1] ?? []).toSorted().toReversed();
}

/** Une copie faite tout de suite, à effacer après usage. */
export async function copieDuMoment() {
  const dossier = dossierSauvegardes();
  await fs.mkdir(dossier, { recursive: true });
  const chemin = path.join(dossier, `a-telecharger-${crypto.randomUUID()}.db`);
  copierBase(chemin);
  return chemin;
}

/** Ce qui ne sert plus et qui contient des données personnelles, ou de la place perdue. */
export async function menage(maintenant = new Date()) {
  const ilYA = (jours: number) => new Date(maintenant.getTime() - jours * JOUR);
  bd().delete(t.evenements).where(lt(t.evenements.creeLe, ilYA(90))).run();
  bd().delete(t.sessions).where(lt(t.sessions.expireLe, maintenant)).run();
  // Un panier jamais payé ne laisse pas l'adresse de quelqu'un chez nous.
  bd().delete(t.commandes).where(and(eq(t.commandes.statut, "annulee"), isNull(t.commandes.numero), lt(t.commandes.creeLe, ilYA(30)))).run();
  oublierVieuxMails();
  for (const apercu of oublierVieuxEssais()) await supprimerPhotoInutile(apercu);
  await effacerPhotosOrphelines(maintenant);
}

/** L'image d'un collier commandé sert encore à la commande, même quand l'essai a disparu. */
async function supprimerPhotoInutile(fichier: string) {
  if (!photosUtiles().has(fichier)) await supprimerPhoto(fichier);
}

function photosUtiles() {
  return new Set<string>(
    [
      bd().select({ f: t.photos.fichier }).from(t.photos).all(),
      bd().select({ f: t.fournitures.photo }).from(t.fournitures).all(),
      bd().select({ f: t.creations.apercu }).from(t.creations).all(),
      bd().selectDistinct({ f: t.lignes.photo }).from(t.lignes).all(),
      [{ f: lireReglages().histoire.photo }],
    ]
      .flat()
      .flatMap((l) => l.f || []),
  );
}

/** Une photo envoyée puis jamais enregistrée (page fermée trop tôt) s'efface après deux jours. */
async function effacerPhotosOrphelines(maintenant: Date) {
  const dossier = dossierPhotos();
  const fichiers = await fs.readdir(dossier).catch(() => []);
  const utiles = photosUtiles();
  for (const f of fichiers) {
    const nom = f.split("-")[0]!;
    if (!f.endsWith("-partage.jpg") || utiles.has(nom)) continue;
    const { mtimeMs } = await fs.stat(path.join(dossier, f));
    if (maintenant.getTime() - mtimeMs > 2 * JOUR) await supprimerPhoto(nom);
  }
}

const memoire = globalThis as unknown as { __taches?: { minuterie: NodeJS.Timeout; heure: string; jour: string; enCours: boolean } };

async function tour() {
  const etat = memoire.__taches!;
  if (etat.enCours) return;
  etat.enCours = true;
  const essayer = async (nom: string, f: () => unknown) => {
    try {
      await f();
    } catch (e) {
      console.error(`Tâche «\u00a0${nom}\u00a0»\u00a0:`, e);
    }
  };
  try {
    const maintenant = new Date();
    await essayer("paiements", () => trierPaiementsExpires(maintenant));

    const jour = jourCivil(maintenant);
    const h = heureBelge(maintenant);
    if (etat.heure !== `${jour}-${h}`) {
      etat.heure = `${jour}-${h}`;
      // On n'écrit pas aux gens la nuit.
      if (h >= 9 && h < 19) {
        await essayer("rappels", () => envoyerRappels(maintenant));
        await essayer("mercis", () => envoyerMercis(maintenant));
      }
      await essayer("livraisons", () => classerLivraisons(maintenant));
    }
    if (etat.jour !== jour && h >= 3) {
      etat.jour = jour;
      await essayer("sauvegarde", () => sauvegarder(maintenant));
      await essayer("ménage", () => menage(maintenant));
    }
    await essayer("mails", envoyerCourriels);
  } finally {
    etat.enCours = false;
  }
}

/** Démarre la ronde, une fois par minute. Un seul processus sert la boutique : pas de doublon possible. */
export function demarrerTaches() {
  if (memoire.__taches) return;
  memoire.__taches = { minuterie: setInterval(() => void tour(), 60_000), heure: "", jour: "", enCours: false };
  memoire.__taches.minuterie.unref();
  setTimeout(() => void tour(), 5_000).unref();
}
