"use server";

import { and, eq } from "drizzle-orm";
import { bd, t } from "@/db";
import { commandeParId, commandeParJeton, type CommandeComplete } from "@/metier/commandes";
import { lireReglages } from "@/metier/reglages";
import { enregistrerRetractation, retractationPossible, retractationsDe } from "@/metier/relations";
import { champEmail } from "@/outils/champs";
import { dateHeure } from "@/outils/format";
import { adresseIp, autoriser, HEURE } from "@/securite/limites";
import { annoncerRetractation } from "@/services/evenements";

export type LigneRendable = { id: number; nom: string; quantite: number; refus: string };
export type EtatRetractation =
  | null
  | { etape: "recherche"; erreur: string; numero: string; email: string }
  | { etape: "choix"; jeton: string; numero: number; nom: string; email: string; lignes: LigneRendable[]; erreur?: string }
  /** `parti` : le colis a quitté l'atelier. `tout` : la commande entière est rendue, donc la livraison aussi. */
  | { etape: "faite"; numero: number; quand: string; email: string; parti: boolean; tout: boolean };

type Choix = Extract<EtatRetractation, { etape: "choix" }>;

/** Ce qui peut encore être rendu dans cette commande, ou la raison pour laquelle c'est trop tard. */
function preparer(c: CommandeComplete): Choix | string {
  if (!retractationPossible(c)) return "Le délai de 14 jours est passé pour cette commande. Écrivez à Sylvie, elle cherchera une solution avec vous.";
  const { creation } = lireReglages();
  const rendues = new Set(retractationsDe(c.id).flatMap((r) => r.lignes.map((l) => l.ligneId)));
  return {
    etape: "choix",
    jeton: c.jeton,
    numero: c.numero!,
    nom: `${c.prenom} ${c.nom}`.trim(),
    email: c.email,
    lignes: c.lignes.map((l) => ({
      id: l.id,
      nom: l.nom,
      quantite: l.quantite,
      refus: rendues.has(l.id)
        ? "Rétractation déjà reçue."
        : l.genre === "creation" && !creation.retractable
          ? "Vous l’avez composé vous-même\u00a0: il est fait rien que pour vous et ne peut pas être rendu."
          : "",
    })),
  };
}

export async function retractationDe(jeton: string): Promise<EtatRetractation> {
  const c = commandeParJeton(jeton);
  if (!c?.numero) return null;
  const lu = preparer(c);
  return typeof lu === "string" ? { etape: "recherche", erreur: lu, numero: String(c.numero), email: c.email } : lu;
}

export async function seRetracter(avant: EtatRetractation, f: FormData): Promise<EtatRetractation> {
  if (!autoriser(`retractation:${await adresseIp()}`, 15, HEURE))
    return { etape: "recherche", erreur: "Trop d’essais d’un coup. Réessayez dans une heure, ou écrivez à Sylvie.", numero: "", email: "" };

  if (avant?.etape !== "choix") {
    const numero = String(f.get("numero") ?? "").replace(/\D/g, "");
    const email = champEmail.safeParse(f.get("email"));
    const c =
      numero && email.success
        ? bd()
            .select({ id: t.commandes.id })
            .from(t.commandes)
            .where(and(eq(t.commandes.numero, Number(numero)), eq(t.commandes.email, email.data)))
            .get()
        : undefined;
    const saisie = { numero, email: String(f.get("email") ?? "") };
    if (!c) return { etape: "recherche", erreur: "Aucune commande avec ce numéro et cette adresse mail. Les deux sont dans votre mail de confirmation.", ...saisie };
    const lu = preparer(commandeParId(c.id)!);
    // L'état revient au navigateur : on n'y met pas le lien secret de la commande.
    return typeof lu === "string" ? { etape: "recherche", erreur: lu, ...saisie } : { ...lu, jeton: "" };
  }

  // L'état vient du navigateur : on relit tout en base avant d'enregistrer.
  const c = avant.jeton
    ? commandeParJeton(avant.jeton)
    : (() => {
        const l = bd()
          .select({ id: t.commandes.id })
          .from(t.commandes)
          .where(and(eq(t.commandes.numero, avant.numero), eq(t.commandes.email, avant.email)))
          .get();
        return l && commandeParId(l.id);
      })();
  const lu = c ? preparer(c) : "Cette commande n’existe plus.";
  if (typeof lu === "string" || !c) return { etape: "recherche", erreur: typeof lu === "string" ? lu : "", numero: String(avant.numero), email: avant.email };

  const voulues = new Set(f.getAll("ligne").map(Number));
  const lignes = lu.lignes.filter((l) => voulues.has(l.id) && !l.refus).map((l) => ({ ligneId: l.id, nom: l.nom, quantite: l.quantite }));
  if (lignes.length === 0) return { ...avant, lignes: lu.lignes, erreur: "Cochez au moins un article." };
  const r = enregistrerRetractation({ commandeId: c.id, nom: lu.nom, email: c.email, lignes, motif: String(f.get("motif") ?? "").trim().slice(0, 1000) });
  annoncerRetractation(r);
  return { etape: "faite", numero: c.numero!, quand: dateHeure(r.recueLe), email: c.email, parti: !["payee", "prete"].includes(c.statut), tout: lignes.length === c.lignes.length };
}
