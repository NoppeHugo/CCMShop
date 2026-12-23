"use server";

import { z } from "@/outils/zod";
import { nombreAPreparer } from "@/metier/commandes";
import { lireReglages } from "@/metier/reglages";
import { pluriel } from "@/outils/format";
import { nomAppareil } from "@/securite/session";
import { mailsBloques, nombreEnFile, relancerMails, smtpRegle } from "@/services/courriels/file";
import { essayerMail } from "@/services/courriels/essai";
import { EnvoiRefuse, optionsEnvoi } from "@/services/envois";
import { abonnerAppareil, desabonnerAppareil, notifier, schemaAbonnement } from "@/services/notifications";
import { gerer, refus, Souci } from "./commun";

/* ---------- Le téléphone ---------- */

/** Ce téléphone recevra les notifications. Appelé aussi quand il l'est déjà : rien ne change. */
export const abonnerCetAppareil = async (abonnement: unknown) =>
  gerer(async (u) => {
    const lu = schemaAbonnement.safeParse(abonnement);
    if (!lu.success) return refus("Ce téléphone n’a pas donné ce qu’il faut. Fermez l’application, rouvrez-la, et réessayez.");
    abonnerAppareil(u.id, lu.data, await nomAppareil());
    return { ok: true };
  });

export const oublierCetAppareil = async (adresse: string) =>
  gerer(() => {
    desabonnerAppareil(z.string().max(1000).parse(adresse));
    return { ok: true, message: "Ce téléphone ne sonnera plus." };
  });

export const essayerNotification = async () =>
  gerer(async (u) => {
    const { envoyees, perdues } = await notifier(
      { titre: "Ça marche\u00a0!", corps: `Bonjour ${u.nom}. C’est comme ça que vous saurez qu’une commande est arrivée.`, lien: "/admin", etiquette: "essai", pastille: nombreAPreparer() },
      { utilisateurId: u.id },
    );
    if (envoyees > 0) return { ok: true, message: "La notification est partie. Elle arrive dans quelques secondes." };
    return refus(perdues > 0 ? "Le téléphone n’a pas répondu. Éteignez les notifications, rallumez-les, puis réessayez." : "Aucun téléphone n’est encore relié à votre accès.");
  });

/* ---------- Les mails ---------- */

export const essayerLesMails = async () =>
  gerer(async (u) => {
    if (!smtpRegle()) return refus("Aucun serveur de mail n’est réglé.");
    const souci = await essayerMail(u.email);
    return souci ? refus(`Le mail n’est pas parti. ${souci}`) : { ok: true, message: `Un mail d’essai est parti vers ${u.email}.` };
  });

export const renvoyerLesMails = async () =>
  gerer(async () => {
    await relancerMails();
    const restent = mailsBloques().length;
    if (restent > 0) return refus(`${pluriel(restent, "mail coince encore", "mails coincent encore")}. Regardez le message du serveur, juste au-dessus.`);
    return { ok: true, message: nombreEnFile() > 0 ? "C’est reparti. Les derniers partent dans la minute." : "Tous les mails sont partis." };
  });

/* ---------- Sendcloud ---------- */

export const essayerSendcloud = async () =>
  gerer(async () => {
    if (!lireReglages().entreprise.codePostal) throw new Souci("Il faut d’abord votre code postal, dans vos coordonnées.");
    try {
      const options = await optionsEnvoi("BE");
      return options.length > 0
        ? { ok: true, message: `Sendcloud répond\u00a0: ${pluriel(options.length, "façon")} d’envoyer un petit colis en Belgique.` }
        : refus("Sendcloud répond, mais ne propose aucun transporteur. Activez-en un dans votre compte Sendcloud.");
    } catch (e) {
      if (e instanceof EnvoiRefuse) return refus(e.message);
      throw e;
    }
  });
