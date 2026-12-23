"use server";

import { eq } from "drizzle-orm";
import { z } from "@/outils/zod";
import { bd, t } from "@/db";
import { annulerVenteMarche, commandeParId, marquerLivree, remettreAPreparer } from "@/metier/commandes";
import { retractationParId, traiterRetractation } from "@/metier/relations";
import { lirePrix, prix } from "@/outils/format";
import { annulerEtiquette, creerEtiquette, EnvoiRefuse } from "@/services/envois";
import { annoncerExpedition, annoncerPrete, annoncerRemboursement } from "@/services/evenements";
import { rembourser } from "@/services/paiement";
import { gerer, refus, Souci, verifier, type Retour } from "./commun";

const numero = z.number().int().positive();
const DEJA_FAIT = "C’est déjà fait. Rechargez la page.";

function commande(id: number) {
  const c = commandeParId(numero.parse(id));
  if (!c) throw new Souci("Cette commande n’existe plus.");
  return c;
}

export const direPrete = async (id: number) =>
  gerer(() => {
    const c = annoncerPrete(commande(id).id);
    if (!c) return refus(DEJA_FAIT);
    return { ok: true, message: c.modeLivraison === "retrait" ? `C’est prêt. ${c.prenom} vient de recevoir un mail pour venir la chercher.` : "C’est emballé. Il reste à l’envoyer." };
  });

export const expedier = async (id: number, f: FormData) =>
  gerer(() => {
    const court = z.string().trim().max(200).default("");
    const lu = verifier(
      z.object({
        transporteur: court,
        numeroSuivi: court,
        lienSuivi: court.refine((l) => !l || /^https:\/\/\S+$/.test(l), "Le lien doit commencer par https://"),
      }),
      Object.fromEntries(f),
    );
    if (!lu.ok) return lu.retour;
    const c = annoncerExpedition(commande(id).id, lu.v);
    return c ? { ok: true, message: `C’est parti\u00a0! ${c.prenom} vient de recevoir un mail.` } : refus(DEJA_FAIT);
  });

/** Le client est venu chercher sa commande, ou le colis est arrivé. */
export const remettre = async (id: number) =>
  gerer(() => {
    const c = marquerLivree(commande(id).id);
    return c ? { ok: true, message: "Voilà une commande terminée." } : refus(DEJA_FAIT);
  });

export const revenirEnArriere = async (id: number) =>
  gerer(() => (remettreAPreparer(commande(id).id) ? { ok: true, message: "Elle est de nouveau à préparer." } : refus(DEJA_FAIT)));

/* ---------- L'étiquette du colis ---------- */

async function avecSendcloud(travail: () => Promise<Retour>): Promise<Retour> {
  try {
    return await travail();
  } catch (e) {
    if (e instanceof EnvoiRefuse) return refus(e.message);
    throw e;
  }
}

export const faireEtiquette = async (id: number) =>
  gerer(() =>
    avecSendcloud(async () => {
      await creerEtiquette(commande(id).id);
      return { ok: true, message: "L’étiquette est prête. Imprimez-la et collez-la sur le colis." };
    }),
  );

export const jeterEtiquette = async (id: number) =>
  gerer(() =>
    avecSendcloud(async () => {
      const c = commande(id);
      if (!["payee", "prete"].includes(c.statut)) return refus("Le colis est déjà parti.");
      await annulerEtiquette(c);
      return { ok: true, message: "L’étiquette est annulée." };
    }),
  );

/* ---------- Rendre l'argent ---------- */

export const rendreArgent = async (id: number, f: FormData) =>
  gerer(async () => {
    const c = commande(id);
    const lu = verifier(
      z.object({
        montant: z.string().transform((v, ctx) => {
          const cents = lirePrix(v);
          if (cents === null || cents === 0) ctx.addIssue({ code: "custom", message: "Écrivez un montant, par exemple 34,50." });
          else if (cents > c.totalCents - c.rembourseCents) ctx.addIssue({ code: "custom", message: `Au maximum ${prix(c.totalCents - c.rembourseCents)}.` });
          return cents ?? 0;
        }),
        motif: z.string().trim().max(200).default(""),
        retour: z.string().optional(),
        lignes: z.string().optional(),
        retractation: z.coerce.number().int().positive().optional(),
      }),
      Object.fromEntries(f),
    );
    if (!lu.ok) return lu.retour;
    const { montant, motif, retour, lignes, retractation } = lu.v;
    if (!c.numero || c.statut === "en_attente" || c.statut === "annulee") return refus("Cette commande n’a pas été payée.");
    try {
      await rembourser(c, montant, () =>
        annoncerRemboursement(c.id, montant, { motif, remettreEnStock: Boolean(retour), lignes: lignes ? lignes.split(",").map(Number) : undefined }),
      );
    } catch (e) {
      console.error(`Remboursement de la commande ${c.numero}\u00a0:`, e);
      return refus("Stripe n’a pas pu rendre l’argent. Rien n’est noté. Réessayez, ou faites-le depuis votre compte Stripe.");
    }
    if (retractation && retractationParId(retractation)?.commandeId === c.id) traiterRetractation(retractation);
    return { ok: true, message: `${prix(montant)} rendus à ${c.prenom}. La note de crédit part par mail.` };
  });

/** La rétractation est réglée autrement : un échange, ou le client a changé d'avis. */
export const classerRetractation = async (id: number) =>
  gerer(() => {
    traiterRetractation(numero.parse(id));
    return { ok: true, message: "C’est classé." };
  });

export const annulerVente = async (id: number, vers = "/admin/commandes?liste=marche") =>
  gerer(() => (annulerVenteMarche(numero.parse(id)) ? { ok: true, message: "La vente est annulée, le stock est revenu.", vers: vers.startsWith("/admin/") ? vers : undefined } : refus(DEJA_FAIT)));

export const noterPourMoi = async (id: number, f: FormData) =>
  gerer(() => {
    bd().update(t.commandes).set({ noteInterne: z.string().trim().max(2000).parse(f.get("note") ?? "") }).where(eq(t.commandes.id, commande(id).id)).run();
    return { ok: true, message: "C’est noté." };
  });
