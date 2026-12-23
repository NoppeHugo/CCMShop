import "server-only";
import { and, asc, count, desc, eq, gt, inArray, lt, max, ne, sql } from "drizzle-orm";
import { z } from "@/outils/zod";
import { bd, t, type Transaction } from "@/db";
import { champEmail } from "@/outils/champs";
import { enFrancais } from "@/outils/format";
import { estPortable, telephoneInternational } from "@/outils/telephone";
import type { CodePays } from "@/outils/types";
import { jetonAleatoire } from "@/securite/jetons";
import { emettreFacture, emettreNoteCredit, type Facture } from "./factures";
import { calculerPanier, relireArticles, schemaArticles, schemaPays } from "./panier";
import { tvaComprise } from "./prix";
import { lireReglages } from "./reglages";
import { regrouper, remettre, retirer, StockInsuffisant, type Besoin } from "./stock";

export type Commande = typeof t.commandes.$inferSelect;
export type Ligne = typeof t.lignes.$inferSelect;
export type CommandeComplete = Commande & { lignes: Ligne[]; factures: Facture[] };

/** Stripe garde une page de paiement ouverte 30 minutes au moins ; on garde le stock un peu plus longtemps. */
export const DUREE_PAIEMENT_MIN = 31;
export const DUREE_RESERVATION_MIN = 40;
const PREMIER_NUMERO = 1001;

const court = (max: number) => z.string().trim().max(max);

const schemaAdresse = z
  .object({
    destinataire: court(80).optional(),
    rue: court(120).min(1, "La rue"),
    numero: court(12).min(1, "Le numéro"),
    boite: court(12).optional(),
    codePostal: court(10).min(4, "Le code postal"),
    ville: court(80).min(1, "La ville"),
    pays: schemaPays,
  })
  .superRefine((a, ctx) => {
    if (a.pays === "BE" && !/^\d{4}$/.test(a.codePostal)) ctx.addIssue({ code: "custom", path: ["codePostal"], message: "Un code postal belge a 4 chiffres." });
    if (a.pays === "FR" && !/^\d{5}$/.test(a.codePostal)) ctx.addIssue({ code: "custom", path: ["codePostal"], message: "Un code postal français a 5 chiffres." });
  });

const schemaRelais = z.object({
  id: court(40).min(1),
  nom: court(120),
  rue: court(120),
  numero: court(12),
  codePostal: court(10),
  ville: court(80),
  pays: schemaPays,
  transporteur: court(60),
});

/** Facultatif, sauf en point relais : les transporteurs y préviennent par SMS, et refusent un fixe. */
function verifierTelephone(telephone: string, mode: Commande["modeLivraison"], pays: CodePays, ctx: z.RefinementCtx) {
  const dire = (message: string) => ctx.addIssue({ code: "custom", path: ["telephone"], message });
  if (!telephone) return mode === "relais" ? dire("Un numéro de portable, pour prévenir quand le colis arrive.") : undefined;
  const numero = telephoneInternational(telephone, pays);
  if (!numero) return dire("Ce numéro n’a pas l’air juste. S’il est étranger, écrivez aussi son indicatif, comme +44.");
  if (mode === "relais" && !estPortable(numero)) dire("Pour un point relais, il faut un numéro de portable.");
}

export const schemaCommande = z
  .object({
    articles: schemaArticles.min(1, "Votre panier est vide."),
    prenom: court(60).min(1, "Votre prénom"),
    nom: court(60).min(1, "Votre nom"),
    email: champEmail,
    telephone: court(30).default(""),
    mode: z.enum(["domicile", "relais", "retrait"]),
    adresse: schemaAdresse.nullable(),
    relais: schemaRelais.nullable(),
    code: court(40).optional(),
    emballage: z.boolean().default(false),
    messageCadeau: court(300).default("").transform(enFrancais),
    note: court(500).default("").transform(enFrancais),
    conditions: z.boolean().refine((oui) => oui, "Il faut accepter les conditions de vente."),
    nouvelles: z.boolean().default(false),
  })
  .superRefine((c, ctx) => {
    // L'adresse sert à la livraison à domicile et à la facture d'un envoi en point relais.
    if (c.mode !== "retrait" && !c.adresse) ctx.addIssue({ code: "custom", path: ["adresse"], message: "Votre adresse" });
    if (c.mode === "relais" && !c.relais) ctx.addIssue({ code: "custom", path: ["relais"], message: "Choisissez un point relais." });
    verifierTelephone(c.telephone, c.mode, c.adresse?.pays ?? "BE", ctx);
  });
export type DemandeCommande = z.output<typeof schemaCommande>;

/** `champs` : ce que la personne peut changer sur place pour que ça passe. */
export class CommandeImpossible extends Error {
  constructor(
    message: string,
    readonly champs?: Record<string, string>,
  ) {
    super(message);
  }
}

/** Crée la commande et réserve le stock, en une seule transaction. */
export function creerCommande(d: DemandeCommande, { paiement = "en_ligne" as Commande["paiement"] } = {}): CommandeComplete {
  const r = lireReglages();
  if (!r.boutique.ouverte) throw new CommandeImpossible("La boutique est fermée pour le moment.");
  try {
    return bd().transaction((tx) => {
      const pays = d.adresse?.pays ?? "BE";
      const p = calculerPanier(d.articles, { code: d.code, email: d.email, mode: d.mode, pays, emballage: d.emballage }, tx);
      const souci = p.lignes.find((l) => l.probleme);
      if (souci) throw new CommandeImpossible(`${souci.nom}\u00a0: ${souci.probleme}`);
      if (!p.port) throw new CommandeImpossible("Ce mode de livraison n’est pas proposé vers ce pays.");
      if (p.code && !p.code.ok) throw new CommandeImpossible(p.code.raison, { code: p.code.raison });

      const maintenant = new Date();
      const commande = tx
        .insert(t.commandes)
        .values({
          jeton: jetonAleatoire(),
          paiement,
          prenom: d.prenom,
          nom: d.nom,
          email: d.email,
          telephone: d.telephone,
          modeLivraison: d.mode,
          adresse: d.mode === "retrait" ? null : d.adresse,
          relais: d.mode === "relais" ? d.relais : null,
          sousTotalCents: p.total.sousTotalCents,
          remiseCents: p.total.remiseCents,
          livraisonCents: p.total.livraisonCents,
          emballageCents: p.total.emballageCents,
          totalCents: p.total.totalCents,
          tauxTva: r.tva.taux,
          tvaCents: p.total.tvaCents,
          campagneId: p.campagne?.id ?? null,
          code: p.campagne?.code ?? null,
          emballageCadeau: d.emballage && r.cadeau.actif,
          messageCadeau: d.messageCadeau,
          noteClient: d.note,
          creeLe: maintenant,
          expireLe: new Date(maintenant.getTime() + DUREE_RESERVATION_MIN * 60_000),
        })
        .returning()
        .get();

      const lignes = tx
        .insert(t.lignes)
        .values(
          p.lignes.map((l) => ({
            commandeId: commande.id,
            genre: l.genre,
            varianteId: l.varianteId,
            creationId: l.creationId,
            nom: l.genre === "creation" ? `${l.nom} (${l.detail})` : [l.nom, l.detail].filter(Boolean).join(", "),
            prixCents: l.prixCents,
            quantite: l.quantite,
            photo: l.photo,
            details: l.details,
          })),
        )
        .returning()
        .all();

      retirer(tx, p.lignes.flatMap((l) => l.besoins), "vente_site", commande.id);
      return { ...commande, lignes, factures: [] };
    });
  } catch (e) {
    if (e instanceof StockInsuffisant) throw new CommandeImpossible("Un article vient de partir. Vérifiez votre panier.");
    throw e;
  }
}

const besoinsDe = (lignes: Ligne[]): Besoin[] =>
  lignes.flatMap((l): Besoin[] => {
    if (l.genre === "bijou" && l.varianteId) return [{ varianteId: l.varianteId, quantite: l.quantite }];
    if (l.genre === "creation" && l.details) return l.details.besoins.map((b) => ({ ...b, quantite: b.quantite * l.quantite }));
    return [];
  });

function lire(tx: Transaction | ReturnType<typeof bd>, id: number): CommandeComplete | undefined {
  const c = tx.select().from(t.commandes).where(eq(t.commandes.id, id)).get();
  if (!c) return undefined;
  return {
    ...c,
    lignes: tx.select().from(t.lignes).where(eq(t.lignes.commandeId, id)).orderBy(asc(t.lignes.id)).all(),
    factures: tx.select().from(t.factures).where(eq(t.factures.commandeId, id)).orderBy(asc(t.factures.id)).all(),
  };
}

export const commandeParId = (id: number) => lire(bd(), id);

export function commandeParJeton(jeton: string) {
  const c = bd().select({ id: t.commandes.id }).from(t.commandes).where(eq(t.commandes.jeton, jeton)).get();
  return c ? lire(bd(), c.id) : undefined;
}

const numeroSuivant = (tx: Transaction) =>
  Math.max(PREMIER_NUMERO, (tx.select({ n: max(t.commandes.numero) }).from(t.commandes).get()?.n ?? 0) + 1);

/**
 * Le paiement est arrivé. Peut être appelé plusieurs fois (webhook, retour du client) :
 * seul le premier appel compte, `nouvelle` dit si c'est celui-ci.
 */
export function marquerPayee(id: number, { stripePaiement = null }: { stripePaiement?: string | null } = {}) {
  return bd().transaction((tx) => {
    const c = lire(tx, id);
    if (!c) return null;
    if (c.statut !== "en_attente" && c.statut !== "annulee") return { commande: c, nouvelle: false };

    let note = c.noteInterne;
    if (c.statut === "annulee") {
      // Paiement arrivé après l'expiration : le stock a été rendu, on essaie de le reprendre.
      try {
        tx.transaction((sous) => retirer(sous, besoinsDe(c.lignes), "vente_site", id));
      } catch (e) {
        if (!(e instanceof StockInsuffisant)) throw e;
        note = `Payée après expiration\u00a0: une pièce est partie entre-temps, vérifier le stock avant de préparer.\n${note}`.trim();
      }
    }
    const maintenant = new Date();
    tx.update(t.commandes)
      .set({ statut: "payee", numero: c.numero ?? numeroSuivant(tx), payeeLe: maintenant, stripePaiement, expireLe: null, noteInterne: note })
      .where(eq(t.commandes.id, id))
      .run();
    const payee = lire(tx, id)!;
    emettreFacture(tx, payee, payee.lignes, maintenant);
    return { commande: lire(tx, id)!, nouvelle: true };
  });
}

/** Paiement abandonné ou expiré : le stock revient en vitrine. */
export function annulerEnAttente(id: number) {
  return bd().transaction((tx) => {
    const c = lire(tx, id);
    if (!c || c.statut !== "en_attente") return false;
    tx.update(t.commandes).set({ statut: "annulee", expireLe: null }).where(eq(t.commandes.id, id)).run();
    remettre(tx, besoinsDe(c.lignes), "annulation", id);
    return true;
  });
}

export const commandesExpirees = (maintenant = new Date()) =>
  bd()
    .select()
    .from(t.commandes)
    .where(and(eq(t.commandes.statut, "en_attente"), lt(t.commandes.expireLe, maintenant)))
    .all();

function changerStatut(id: number, depuis: Commande["statut"][], valeurs: Partial<Commande>) {
  const [c] = bd()
    .update(t.commandes)
    .set(valeurs)
    .where(and(eq(t.commandes.id, id), inArray(t.commandes.statut, depuis)))
    .returning()
    .all();
  return c ? commandeParId(id)! : null;
}

export const marquerPrete = (id: number) => changerStatut(id, ["payee"], { statut: "prete", preteLe: new Date() });

export const marquerExpediee = (id: number, suivi: { transporteur?: string; numeroSuivi?: string; lienSuivi?: string } = {}) =>
  changerStatut(id, ["payee", "prete"], {
    statut: "expediee",
    expedieeLe: new Date(),
    ...(suivi.transporteur ? { transporteur: suivi.transporteur } : {}),
    ...(suivi.numeroSuivi ? { numeroSuivi: suivi.numeroSuivi } : {}),
    ...(suivi.lienSuivi ? { lienSuivi: suivi.lienSuivi } : {}),
  });

export const marquerLivree = (id: number) =>
  changerStatut(id, ["payee", "prete", "expediee"], { statut: "livree", livreeLe: new Date() });

/** Une commande dont l'étiquette et le suivi sont oubliés. */
export const SANS_ENVOI = { envoiId: null, colisId: null, etiquette: null, transporteur: null, numeroSuivi: null, lienSuivi: null } satisfies Partial<Commande>;

/**
 * Revenir à « à préparer », après une fausse manœuvre ou quand le colis est revenu.
 * Une étiquette Sendcloud qui n'a pas servi reste bonne. Un suivi tapé à la main se retape avec le prochain envoi.
 */
export function remettreAPreparer(id: number, { colisRevenu = false } = {}) {
  const c = commandeParId(id);
  if (!c) return null;
  return changerStatut(id, ["prete", "expediee", "livree"], {
    statut: "payee",
    preteLe: null,
    expedieeLe: null,
    livreeLe: null,
    ...(colisRevenu || !c.colisId ? SANS_ENVOI : {}),
    // Sendcloud veut une nouvelle référence pour une nouvelle étiquette.
    ...(colisRevenu ? { essaiEnvoi: c.essaiEnvoi + 1 } : {}),
  });
}

/* ---------- Corriger ce que le client a mal écrit ---------- */

/** Le nom et l'adresse se corrigent tant que l'étiquette n'est pas faite : après, ils sont collés sur le colis. */
export const colisCorrigeable = (c: Pick<Commande, "statut" | "colisId" | "adresse">) => c.adresse !== null && !c.colisId && (c.statut === "payee" || c.statut === "prete");

const coordonnees = { email: champEmail, telephone: court(30).default("") };

export const schemaCoordonnees = (pays: CodePays) => z.object(coordonnees).superRefine((v, ctx) => verifierTelephone(v.telephone, "domicile", pays, ctx));

/** Les coordonnées, et ce qui s'écrit sur le colis. */
export const schemaColis = (mode: Commande["modeLivraison"]) =>
  z
    .object({ ...coordonnees, prenom: court(60).min(1, "Le prénom"), nom: court(60).min(1, "Le nom"), adresse: schemaAdresse })
    .superRefine((v, ctx) => verifierTelephone(v.telephone, mode, v.adresse.pays, ctx));

export type Correction = Pick<Commande, "email" | "telephone"> & Partial<Pick<Commande, "prenom" | "nom" | "adresse" | "relais">>;

/** La facture déjà émise, elle, garde ce qui y est écrit. */
export function corrigerCommande(id: number, v: Correction) {
  return bd().transaction((tx) => {
    const c = lire(tx, id);
    if (!c?.numero || c.canal !== "site") return null;
    if (v.adresse && !colisCorrigeable(c)) throw new CommandeImpossible("L’étiquette porte déjà l’ancienne adresse. Annulez-la d’abord, puis corrigez.");
    tx.update(t.commandes).set(v).where(eq(t.commandes.id, id)).run();
    return lire(tx, id)!;
  });
}

/** Ce qu'il faut rendre quand des articles reviennent : leur prix remisé, et la livraison si tout revient. */
export function montantARendre(c: CommandeComplete, rendues: { ligneId: number; quantite: number }[]) {
  const combien = new Map(rendues.map((r) => [r.ligneId, r.quantite]));
  const valeur = c.lignes.reduce((s, l) => s + l.prixCents * Math.min(l.quantite, combien.get(l.id) ?? 0), 0);
  const remise = c.sousTotalCents > 0 ? Math.round((c.remiseCents * valeur) / c.sousTotalCents) : 0;
  const tout = valeur === c.sousTotalCents;
  return Math.max(0, Math.min(c.totalCents - c.rembourseCents, valeur - remise + (tout ? c.livraisonCents + c.emballageCents : 0)));
}

export type OptionsRemboursement = {
  motif?: string;
  remettreEnStock?: boolean;
  /** Les lignes qui reviennent au stock. Sans précision, toutes. */
  lignes?: number[];
};

/** Enregistre un remboursement déjà effectué : note de crédit, statut, et stock si la pièce revient. */
export function enregistrerRemboursement(id: number, montantCents: number, { motif = "", remettreEnStock = false, lignes }: OptionsRemboursement = {}) {
  return bd().transaction((tx) => {
    const c = lire(tx, id);
    if (!c || !c.numero) return null;
    const montant = Math.min(montantCents, c.totalCents - c.rembourseCents);
    if (montant <= 0) return null;
    const rembourseCents = c.rembourseCents + montant;
    tx.update(t.commandes)
      .set({ rembourseCents, ...(rembourseCents >= c.totalCents ? { statut: "remboursee" as const } : {}) })
      .where(eq(t.commandes.id, id))
      .run();
    const note = c.factures.length > 0 ? emettreNoteCredit(tx, c, montant, motif) : null;
    if (remettreEnStock) remettre(tx, besoinsDe(lignes ? c.lignes.filter((l) => lignes.includes(l.id)) : c.lignes), "retour", id);
    return { commande: lire(tx, id)!, note };
  });
}

/* ---------- Vente sur un marché ---------- */

export const schemaVente = z.object({
  articles: z
    .array(
      z.object({
        varianteId: z.number().int().positive(),
        quantite: z.number().int().min(1).max(50),
        /** Ce que le téléphone affichait à ce moment-là : c'est ce prix qui a été payé, même s'il a changé depuis. */
        prixCents: z.number().int().min(0).max(1_000_000).optional(),
        nom: court(140).optional(),
      }),
    )
    .max(40),
  /** Pièce qui n'est pas au catalogue : un nom et un prix suffisent. */
  libres: z.array(z.object({ nom: court(80).min(1), prixCents: z.number().int().min(1).max(200_000) })).max(20).default([]),
  paiement: z.enum(["especes", "carte", "autre"]),
  remiseCents: z.number().int().min(0).default(0),
  /** Tirée par le téléphone : une vente renvoyée après une coupure de réseau ne compte qu'une fois. */
  cle: z.uuid().optional(),
  /** L'heure de la vente, quand elle a attendu le réseau dans le téléphone. */
  faiteLe: z.number().int().positive().optional(),
});

/**
 * Enregistre une vente faite de la main à la main. Le bijou est déjà parti avec son acheteur :
 * si le stock disait zéro, c'est le stock qui avait tort, et la vente compte quand même.
 */
export function vendreAuMarche(v: z.output<typeof schemaVente>): CommandeComplete {
  const r = lireReglages();
  const jeton = v.cle?.replace(/-/g, "") ?? jetonAleatoire();
  const deja = v.cle ? commandeParJeton(jeton) : undefined;
  if (deja) return deja;
  return bd().transaction((tx) => {
    const connus = new Map(relireArticles(v.articles.map((a) => ({ genre: "bijou" as const, varianteId: a.varianteId, quantite: a.quantite })), tx).map((l) => [l.varianteId, l]));
    const vendus = v.articles.map((a) => {
      const l = connus.get(a.varianteId);
      // Une fiche effacée pendant que le téléphone attendait le réseau : la vente a bien eu lieu.
      return {
        genre: l ? ("bijou" as const) : ("libre" as const),
        varianteId: l?.varianteId ?? null,
        nom: l ? [l.nom, l.detail].filter(Boolean).join(", ") : a.nom || "Bijou",
        prixCents: a.prixCents ?? l?.prixCents ?? 0,
        quantite: a.quantite,
        photo: l?.photo ?? null,
      };
    });
    const sousTotalCents = vendus.reduce((s, l) => s + l.prixCents * l.quantite, 0) + v.libres.reduce((s, l) => s + l.prixCents, 0);
    if (sousTotalCents === 0) throw new CommandeImpossible("Rien à encaisser.");
    const remiseCents = Math.min(v.remiseCents, sousTotalCents);
    const totalCents = sousTotalCents - remiseCents;
    const maintenant = Date.now();
    // Une horloge de téléphone mal réglée ne doit pas classer la vente l'an prochain.
    const quand = new Date(v.faiteLe && v.faiteLe < maintenant && v.faiteLe > maintenant - 15 * 86_400_000 ? v.faiteLe : maintenant);
    const c = tx
      .insert(t.commandes)
      .values({
        jeton,
        numero: numeroSuivant(tx),
        statut: "livree",
        canal: "marche",
        paiement: v.paiement,
        modeLivraison: "sur_place",
        sousTotalCents,
        remiseCents,
        totalCents,
        tauxTva: r.tva.taux,
        tvaCents: tvaComprise(totalCents, r.tva.taux),
        creeLe: quand,
        payeeLe: quand,
        livreeLe: quand,
      })
      .returning()
      .get();
    tx.insert(t.lignes)
      .values([
        ...vendus.map((l) => ({ commandeId: c.id, ...l })),
        ...v.libres.map((l) => ({ commandeId: c.id, genre: "libre" as const, nom: l.nom, prixCents: l.prixCents, quantite: 1 })),
      ])
      .run();
    for (const b of regrouper(vendus.flatMap((l) => (l.varianteId ? [{ varianteId: l.varianteId, quantite: l.quantite }] : [])))) {
      if (!("varianteId" in b)) continue;
      const reste = tx.select({ s: t.variantes.stock }).from(t.variantes).where(eq(t.variantes.id, b.varianteId)).get()?.s ?? 0;
      retirer(tx, [{ ...b, quantite: Math.min(b.quantite, reste) }], "vente_marche", c.id);
    }
    return lire(tx, c.id)!;
  });
}

/** Annule une vente encodée par erreur au marché : ce qui était sorti du stock y revient. */
export function annulerVenteMarche(id: number) {
  return bd().transaction((tx) => {
    const c = lire(tx, id);
    if (!c || c.canal !== "marche" || c.statut !== "livree") return false;
    tx.update(t.commandes).set({ statut: "annulee" }).where(eq(t.commandes.id, id)).run();
    const sortis = tx.select().from(t.mouvements).where(and(eq(t.mouvements.commandeId, id), eq(t.mouvements.raison, "vente_marche"))).all();
    remettre(tx, sortis.flatMap((m) => (m.varianteId ? [{ varianteId: m.varianteId, quantite: -m.delta }] : [])), "annulation", id);
    return true;
  });
}

/* ---------- Commandes d'essai ---------- */

const essais = eq(t.commandes.paiement, "demonstration");

/** Combien de commandes d'essai sont allées jusqu'au paiement. */
export const nombreEssais = () => bd().select({ n: count() }).from(t.commandes).where(and(essais, sql`${t.commandes.numero} is not null`)).get()!.n;

/**
 * Ce que la commande a pris au stock et n'a pas rendu. Une pièce recomptée depuis porte déjà
 * le bon chiffre : on n'y touche pas.
 */
function resteSorti(tx: Transaction, commandeId: number): Besoin[] {
  const mouvements = tx.select().from(t.mouvements).where(eq(t.mouvements.commandeId, commandeId)).all();
  return [...Map.groupBy(mouvements, (m) => `${m.varianteId}/${m.fournitureId}`).values()].flatMap((liste): Besoin[] => {
    const { varianteId, fournitureId } = liste[0]!;
    const quantite = -liste.reduce((s, m) => s + m.delta, 0);
    const piece = varianteId !== null ? eq(t.mouvements.varianteId, varianteId) : eq(t.mouvements.fournitureId, fournitureId ?? 0);
    const recomptee = tx
      .select({ id: t.mouvements.id })
      .from(t.mouvements)
      .where(and(piece, eq(t.mouvements.raison, "ajustement"), gt(t.mouvements.id, Math.max(...liste.map((m) => m.id)))))
      .get();
    if (quantite <= 0 || recomptee) return [];
    if (varianteId !== null) return [{ varianteId, quantite }];
    return fournitureId !== null ? [{ fournitureId, quantite }] : [];
  });
}

/** Efface les commandes d'essai et leurs factures, et rend leurs pièces au stock. Renvoie les commandes parties. */
export function effacerEssais() {
  return bd().transaction((tx) => {
    const parties = tx.select({ id: t.commandes.id, numero: t.commandes.numero }).from(t.commandes).where(essais).all();
    for (const { id } of parties) {
      remettre(tx, resteSorti(tx, id), "annulation", id);
      tx.delete(t.factures).where(eq(t.factures.commandeId, id)).run();
      tx.delete(t.commandes).where(eq(t.commandes.id, id)).run();
    }
    return parties;
  });
}

/* ---------- Listes pour l'espace de gestion ---------- */

export type Filtre = "a_preparer" | "en_route" | "terminees" | "marche" | "toutes";

export function listerCommandes(filtre: Filtre, limite = 100) {
  const conditions = {
    a_preparer: and(eq(t.commandes.canal, "site"), inArray(t.commandes.statut, ["payee", "prete"])),
    en_route: and(eq(t.commandes.canal, "site"), eq(t.commandes.statut, "expediee")),
    terminees: and(eq(t.commandes.canal, "site"), inArray(t.commandes.statut, ["livree", "remboursee"])),
    marche: and(eq(t.commandes.canal, "marche"), eq(t.commandes.statut, "livree")),
    toutes: and(sql`${t.commandes.numero} is not null`, ne(t.commandes.statut, "annulee")),
  } as const;
  const commandes = bd()
    .select()
    .from(t.commandes)
    .where(conditions[filtre])
    // À préparer : la plus ancienne d'abord, c'est la prochaine à faire.
    .orderBy(filtre === "a_preparer" ? asc(t.commandes.payeeLe) : desc(t.commandes.payeeLe))
    .limit(limite)
    .all();
  if (commandes.length === 0) return [];
  const lignes = Map.groupBy(
    bd().select().from(t.lignes).where(inArray(t.lignes.commandeId, commandes.map((c) => c.id))).all(),
    (l) => l.commandeId,
  );
  return commandes.map((c) => ({ ...c, lignes: lignes.get(c.id) ?? [] }));
}

export const nombreAPreparer = () =>
  bd()
    .select({ n: sql<number>`count(*)` })
    .from(t.commandes)
    .where(and(eq(t.commandes.canal, "site"), inArray(t.commandes.statut, ["payee", "prete"])))
    .get()!.n;
