"use server";

import { z } from "@/outils/zod";
import { campagneParId } from "@/metier/campagnes";
import { effacerEssais } from "@/metier/commandes";
import { ecrireReglages, lireReglages, PAYS } from "@/metier/reglages";
import { champEmail, numeroEntreprise } from "@/outils/champs";
import { enFrancais, lirePrix } from "@/outils/format";
import { effacerFichierEtiquette } from "@/services/envois";
import { installerExemples, effacerExemples, exemplesPresents } from "@/services/exemples/installer";
import { gerer, refus, verifier } from "./commun";

/* Un formulaire n'envoie que du texte : on le relit ici, avec des mots que Sylvie comprend. */

const enObjet = (f: FormData) => Object.fromEntries(f);
const texte = (max: number) => z.string().trim().max(max, `${max} signes au maximum.`).default("");
/** Une phrase que les clients liront : gardée avec ses bonnes espaces et ses apostrophes rondes. */
const phrase = (max: number) => texte(max).transform(enFrancais);
/** Une case décochée n'est pas envoyée du tout. */
const oui = z
  .string()
  .optional()
  .transform((v) => v === "on");
const entier = (min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, "Écrivez un nombre.")
    .transform(Number)
    .pipe(z.number().min(min, `Entre ${min} et ${max}.`).max(max, `Entre ${min} et ${max}.`));
const enCents = (exemple: string) =>
  z.string().transform((v, ctx) => {
    const cents = lirePrix(v);
    if (cents === null || cents > 1_000_000) {
      ctx.addIssue({ code: "custom", message: `Écrivez un prix, par exemple ${exemple}.` });
      return z.NEVER;
    }
    return cents;
  });

const lien = (site: string) =>
  z
    .string()
    .trim()
    .max(200)
    .transform((v, ctx) => {
      if (!v) return "";
      const adresse = /^https?:\/\//.test(v) ? v : `https://${v.startsWith(site) || v.startsWith("www.") ? v : `${site}/${v.replace(/^@/, "")}`}`;
      if (URL.canParse(adresse) && new URL(adresse).hostname.replace(/^(www|m|fr-fr)\./, "") === site) return adresse;
      ctx.addIssue({ code: "custom", message: `L’adresse doit commencer par ${site}.` });
      return z.NEVER;
    });

export const garderBoutique = async (f: FormData) =>
  gerer(() => {
    const lu = verifier(z.object({ ouverte: oui, annonce: phrase(140), delaiJours: entier(0, 60), vacances: oui, vacancesMessage: phrase(300) }), enObjet(f));
    if (!lu.ok) return lu.retour;
    ecrireReglages("boutique", lu.v);
    return { ok: true, message: !lu.v.ouverte ? "La boutique est fermée." : lu.v.vacances ? "Bonnes vacances\u00a0! Les clients sont prévenus." : "C’est enregistré." };
  });

export const garderEntreprise = async (f: FormData) =>
  gerer(() => {
    const lu = verifier(
      z.object({
        nom: texte(120).pipe(z.string().min(1, "Le nom de l’entreprise")),
        gerante: texte(120).pipe(z.string().min(1, "Votre nom")),
        rue: texte(160),
        codePostal: texte(12),
        ville: texte(80),
        bce: numeroEntreprise,
        email: z.union([z.string().trim().length(0), champEmail]),
        telephone: texte(40),
        facebook: lien("facebook.com"),
        instagram: lien("instagram.com"),
      }),
      enObjet(f),
    );
    if (!lu.ok) return lu.retour;
    ecrireReglages("entreprise", lu.v);
    return { ok: true, message: "Vos coordonnées sont à jour, sur le site et sur les prochaines factures." };
  });

export const garderLivraison = async (f: FormData) =>
  gerer(() => {
    const champs: Record<string, string> = {};
    const avant = lireReglages().livraison;
    const mot = (nom: string) => String(f.get(nom) ?? "").trim();
    const zones = PAYS.map((pays) => {
      const ancienne = avant.zones.find((z) => z.pays === pays);
      const actif = f.get(`actif-${pays}`) === "on";
      const lire = (nom: string, defaut: number, vide?: number) => {
        const ecrit = mot(`${nom}-${pays}`);
        if (!ecrit && vide !== undefined) return vide;
        const cents = lirePrix(ecrit);
        if (cents === null && actif && f.has(`${nom}-${pays}`)) champs[`${nom}-${pays}`] = "Écrivez un prix, par exemple 5,90.";
        return cents ?? defaut;
      };
      return {
        pays,
        actif,
        domicileCents: lire("domicile", ancienne?.domicileCents ?? 0),
        relaisCents: lire("relais", ancienne?.relaisCents ?? 0),
        offerteDesCents: lire("offerte", ancienne?.offerteDesCents ?? 0, 0),
        optionDomicile: f.has(`optionDomicile-${pays}`) ? mot(`optionDomicile-${pays}`) : (ancienne?.optionDomicile ?? ""),
        optionRelais: f.has(`optionRelais-${pays}`) ? mot(`optionRelais-${pays}`) : (ancienne?.optionRelais ?? ""),
      };
    });
    const lu = verifier(z.object({ retrait: oui, retraitTexte: phrase(300), emballageGrammes: entier(0, 2000) }), enObjet(f));
    if (!lu.ok) return lu.retour;
    if (Object.keys(champs).length > 0) return refus("Il manque un prix de livraison.", champs);
    if (!lu.v.retrait && !zones.some((z) => z.actif)) return refus("Il faut au moins un pays, ou le retrait à l’atelier. Sinon, personne ne peut commander.");
    ecrireReglages("livraison", { ...lu.v, zones });
    return { ok: true, message: "La livraison est à jour." };
  });

export const garderAtelier = async (f: FormData) =>
  gerer(() => {
    const lu = verifier(
      z.object({
        active: oui,
        mainOeuvreCents: enCents("9"),
        retractable: oui,
        longueurs: z.array(z.coerce.number().int().min(20).max(120)).min(1, "Choisissez au moins une longueur."),
      }),
      { ...enObjet(f), longueurs: f.getAll("longueurs") },
    );
    if (!lu.ok) return lu.retour;
    ecrireReglages("creation", { ...lu.v, longueurs: lu.v.longueurs.toSorted((a, b) => a - b) });
    return { ok: true, message: lu.v.active ? "L’atelier est à jour." : "L’atelier est fermé aux clients." };
  });

export const garderHistoire = async (f: FormData) =>
  gerer(() => {
    const lu = verifier(z.object({ titre: phrase(120).pipe(z.string().min(1, "Un titre")), texte: phrase(4000).pipe(z.string().min(1, "Quelques mots sur vous")), photo: z.string().regex(/^([a-z0-9]{8,40})?$/) }), enObjet(f));
    if (!lu.ok) return lu.retour;
    ecrireReglages("histoire", lu.v);
    return { ok: true, message: "C’est en ligne, sur la page «\u00a0L’atelier de Sylvie\u00a0»." };
  });

export const garderAttentions = async (f: FormData) =>
  gerer(() => {
    const lu = verifier(
      z.object({
        cadeau: oui,
        cadeauPrix: enCents("2,50"),
        merciActif: oui,
        merciJours: entier(1, 90),
        merciCampagneId: z.string().transform((v) => (v ? Number(v) : null)),
        rappelsActifs: oui,
      }),
      enObjet(f),
    );
    if (!lu.ok) return lu.retour;
    const { cadeau, cadeauPrix, ...marketing } = lu.v;
    if (marketing.merciCampagneId !== null && !campagneParId(marketing.merciCampagneId)) return refus("Cette carte n’existe plus.");
    ecrireReglages("cadeau", { actif: cadeau, prixCents: cadeauPrix });
    ecrireReglages("marketing", marketing);
    return { ok: true, message: "C’est enregistré." };
  });

export const garderAlertes = async (f: FormData) =>
  gerer(() => {
    const lu = verifier(z.object({ stockBas: oui, copie: texte(300) }), enObjet(f));
    if (!lu.ok) return lu.retour;
    const adresses = lu.v.copie.split(/[\s,;]+/).filter(Boolean);
    const fausse = adresses.find((a) => !champEmail.safeParse(a).success);
    if (fausse) return refus(`«\u00a0${fausse}\u00a0» n’a pas l’air d’une adresse mail.`, { copie: `«\u00a0${fausse}\u00a0» n’a pas l’air d’une adresse mail.` });
    ecrireReglages("alertes", { stockBas: lu.v.stockBas, copie: adresses.join(", ") });
    return { ok: true, message: "C’est enregistré." };
  });

/* ---------- Commandes d'essai et exemples ---------- */

export const enleverEssais = async () =>
  gerer(async () => {
    const parties = effacerEssais();
    await Promise.all(parties.map(effacerFichierEtiquette));
    return { ok: true, message: "Les commandes d’essai sont parties, et leurs bijoux sont revenus en stock." };
  });

export const enleverExemples = async () =>
  gerer(async () => {
    const { gardees } = await effacerExemples();
    return { ok: true, message: gardees > 0 ? "Les exemples sont partis, sauf les perles d’un collier que vous avez refait\u00a0: elles sont de côté." : "Les exemples sont partis. Il ne reste que ce qui est à vous." };
  });

export const remettreExemples = async () =>
  gerer(async () => {
    if (exemplesPresents()) return refus("Les exemples sont déjà là.");
    await installerExemples();
    return { ok: true, message: "Les exemples sont dans la boutique." };
  });
