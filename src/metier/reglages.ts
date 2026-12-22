import "server-only";
import { z } from "zod";
import { bd, t } from "@/db";

const texte = (max = 200, defaut = "") => z.string().trim().max(max).default(defaut);
const centimes = (defaut: number) => z.number().int().min(0).max(1_000_000).default(defaut);

export const PAYS = ["BE", "FR", "LU", "NL"] as const;

const zone = z.object({
  pays: z.enum(PAYS),
  actif: z.boolean().default(true),
  domicileCents: centimes(590),
  relaisCents: centimes(490),
  /** Livraison offerte dès ce montant. 0 : jamais offerte. */
  offerteDesCents: centimes(6000),
  /** Options d'envoi choisies chez Sendcloud, une par mode. */
  optionDomicile: texte(120),
  optionRelais: texte(120),
});

/**
 * Tous les réglages de la boutique, avec leurs valeurs de départ.
 * Chaque section est une ligne de la table `reglages`.
 */
const SECTIONS = {
  entreprise: z.object({
    nom: texte(120, "Colliers-Colliers Maison"),
    gerante: texte(120, "Sylvie Catteau"),
    rue: texte(160),
    codePostal: texte(12, "7700"),
    ville: texte(80, "Luingne"),
    bce: texte(40),
    email: texte(160),
    telephone: texte(40),
    facebook: texte(200, "https://www.facebook.com/collierscolliers.maison/"),
    instagram: texte(200),
  }),
  boutique: z.object({
    ouverte: z.boolean().default(true),
    /** Bandeau en haut du site. Vide : pas de bandeau. */
    annonce: texte(140),
    delaiJours: z.number().int().min(0).max(60).default(3),
    vacances: z.boolean().default(false),
    vacancesMessage: texte(300, "L'atelier est en pause. Les commandes repartent dès le retour de Sylvie."),
  }),
  tva: z.object({ taux: z.number().int().min(0).max(3000).default(2100) }),
  livraison: z.object({
    zones: z
      .array(zone)
      .default(() => [
        zone.parse({ pays: "BE", domicileCents: 590, relaisCents: 490, offerteDesCents: 6000 }),
        zone.parse({ pays: "FR", domicileCents: 990, relaisCents: 690, offerteDesCents: 9000 }),
      ]),
    retrait: z.boolean().default(true),
    retraitTexte: texte(300, "À l'atelier, à Luingne, sur rendez-vous. Sylvie vous écrit dès que c'est prêt."),
    emballageGrammes: z.number().int().min(0).max(2000).default(60),
  }),
  cadeau: z.object({
    actif: z.boolean().default(true),
    prixCents: centimes(250),
  }),
  creation: z.object({
    active: z.boolean().default(true),
    mainOeuvreCents: centimes(900),
    longueurs: z.array(z.number().int().min(20).max(120)).default([40, 45, 50, 60, 80]),
    /** Loi belge : un article « nettement personnalisé » peut être exclu de la rétractation. */
    retractable: z.boolean().default(true),
  }),
  histoire: z.object({
    titre: texte(120, "Du fil, des perles, une table de cuisine"),
    texte: texte(
      4000,
      "Colliers-Colliers, c'est Sylvie, à Luingne, près de Mouscron. Elle choisit les perles, elle les enfile, elle pose le fermoir. Tout passe par ses mains.\n\nOn la croise surtout sur les marchés de la région. Ce site, c'est son étal ouvert toute l'année.",
    ),
    photo: texte(120),
  }),
  marketing: z.object({
    /** Mail de remerciement après la livraison, avec un code pour la prochaine fois. */
    merciActif: z.boolean().default(true),
    merciJours: z.number().int().min(1).max(90).default(10),
    merciCampagneId: z.number().int().nullable().default(null),
    rappelsActifs: z.boolean().default(true),
  }),
  alertes: z.object({
    stockBas: z.boolean().default(true),
    /** Destinataires des mails de commande, en plus des comptes de gestion. */
    copie: texte(300),
  }),
} as const;

export type Reglages = { [K in keyof typeof SECTIONS]: z.output<(typeof SECTIONS)[K]> };
export type NomSection = keyof typeof SECTIONS;
export type Zone = Reglages["livraison"]["zones"][number];

/** Lit tous les réglages. Une section absente ou abîmée retombe sur ses valeurs de départ. */
export function lireReglages(): Reglages {
  const lignes = new Map(bd().select().from(t.reglages).all().map((l) => [l.cle, l.valeur]));
  const sortie: Record<string, unknown> = {};
  for (const [nom, schema] of Object.entries(SECTIONS)) {
    const lu = schema.safeParse(lignes.get(nom) ?? {});
    sortie[nom] = lu.success ? lu.data : schema.parse({});
  }
  return sortie as Reglages;
}

/** Enregistre une section. Les champs non fournis gardent leur valeur. */
export function ecrireReglages<K extends NomSection>(nom: K, valeurs: Partial<Reglages[K]>) {
  const complet = SECTIONS[nom].parse({ ...lireReglages()[nom], ...valeurs });
  bd()
    .insert(t.reglages)
    .values({ cle: nom, valeur: complet })
    .onConflictDoUpdate({ target: t.reglages.cle, set: { valeur: complet } })
    .run();
  return complet as Reglages[K];
}
