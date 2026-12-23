import "server-only";
import nodemailer from "nodemailer";
import { expediteur, optionsSmtp } from "./file";
import { composer } from "./gabarit";

/** Envoie tout de suite un mail d'essai, sans passer par la file. Rend null si tout va bien, sinon une explication. */
export async function essayerMail(adresse: string): Promise<string | null> {
  const transport = nodemailer.createTransport({ ...optionsSmtp(), connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 });
  const { sujet, html, texte } = composer({
    sujet: "La boutique sait écrire",
    titre: "La boutique sait écrire",
    apercu: "Un mail d'essai, envoyé depuis les réglages.",
    blocs: [{ p: "Si vous lisez ceci, les mails de la boutique fonctionnent. Regardez aussi où il est arrivé\u00a0: s'il est dans les indésirables, prévenez Hugo, il y a encore un réglage à faire." }],
    pied: { lignes: ["Envoyé depuis les réglages de votre boutique."] },
  });
  try {
    await transport.sendMail({ from: expediteur(), to: adresse, subject: sujet, html, text: texte });
    return null;
  } catch (e) {
    const { code, response } = e as { code?: string; response?: string };
    if (code === "EAUTH") return "Le serveur refuse le nom d'utilisateur ou le mot de passe.";
    if (code === "ETIMEDOUT" || code === "ECONNECTION" || code === "ESOCKET" || code === "EDNS") return "Le serveur de mail ne répond pas. Vérifiez son nom et le port.";
    return `Le serveur a répondu\u00a0: ${response ?? (e instanceof Error ? e.message : "erreur inconnue")}`;
  } finally {
    transport.close();
  }
}
