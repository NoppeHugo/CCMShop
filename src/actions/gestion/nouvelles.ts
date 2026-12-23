"use server";

import { z } from "@/outils/zod";
import { campagneParId, etatCampagne } from "@/metier/campagnes";
import { bijouParId } from "@/metier/catalogue";
import { abonneParId, abonner, abonnesActifs, noterNouvelle, refuserTout, schemaAbonne } from "@/metier/relations";
import { DESTINATIONS, manquesDeLettre, type SaisieNouvelle } from "@/outils/nouvelle";
import { pluriel } from "@/outils/format";
import { smtpRegle } from "@/services/courriels/file";
import { mailNouvelle, type Nouvelle } from "@/services/courriels/messages";
import { modeDemonstration } from "@/services/paiement";
import { gerer, refus, Souci, verifier } from "./commun";

const numero = z.number().int().positive();

const schemaNouvelle = z
  .object({
    sujet: z.string().trim().max(90, "90 signes au maximum."),
    texte: z.string().trim().max(6000, "C’est trop long pour un mail."),
    bijoux: z.array(numero).max(6),
    campagneId: numero.nullable(),
    bouton: z.enum(["boutique", "atelier", "marches", "aucun"]),
  })
  .superRefine((v, ctx) => {
    for (const [champ, message] of Object.entries(manquesDeLettre(v))) ctx.addIssue({ code: "custom", path: [champ], message });
  });

function preparer(v: z.output<typeof schemaNouvelle>): Nouvelle {
  if (!smtpRegle() && !modeDemonstration()) throw new Souci("Les mails ne sont pas encore branchés. Demandez à Hugo.");
  const campagne = v.campagneId === null ? null : (campagneParId(v.campagneId) ?? null);
  if (campagne && etatCampagne(campagne) !== "active") throw new Souci("Cette réduction n’est plus en cours. Choisissez-en une autre, ou aucune.");
  return {
    sujet: v.sujet,
    texte: v.texte,
    campagne,
    bijoux: v.bijoux.flatMap((id) => {
      const b = bijouParId(id);
      return b?.statut === "en_ligne" ? [{ nom: b.nom, slug: b.slug, prixCents: b.prixCents, photo: b.photos[0]?.fichier ?? null }] : [];
    }),
    // Avec une réduction, le bouton la pose tout de suite dans le panier.
    bouton: campagne ? { mot: "J’en profite", lien: `/c/${campagne.slug}` } : v.bouton === "aucun" ? null : DESTINATIONS[v.bouton],
  };
}

/** Le vrai mail, mais seulement chez soi. */
export const essayerNouvelle = async (saisie: SaisieNouvelle) =>
  gerer((u) => {
    const lu = verifier(schemaNouvelle, saisie);
    if (!lu.ok) return lu.retour;
    mailNouvelle(preparer(lu.v), [{ email: u.email, jeton: "essai", prenom: u.nom }]);
    return { ok: true, message: `Un essai est parti vers ${u.email}. Ouvrez-le avant d’envoyer le vrai.` };
  });

export const envoyerNouvelle = async (cle: string, saisie: SaisieNouvelle) =>
  gerer(() => {
    const lu = verifier(schemaNouvelle, saisie);
    if (!lu.ok) return lu.retour;
    const mail = preparer(lu.v);
    const abonnes = abonnesActifs();
    if (abonnes.length === 0) return refus("Personne n’a encore laissé son adresse.");
    if (!noterNouvelle({ cle: z.string().min(8).max(60).parse(cle), sujet: mail.sujet, texte: mail.texte, destinataires: abonnes.length })) return refus("Ce mail est déjà parti.");
    mailNouvelle(mail, abonnes);
    return { ok: true, message: `C’est parti, vers ${pluriel(abonnes.length, "personne")}.`, vers: "/admin/nouvelles" };
  });

/* ---------- Les inscrits ---------- */

export const ajouterInscrit = async (f: FormData) =>
  gerer(() => {
    const lu = verifier(schemaAbonne, { email: f.get("email"), prenom: f.get("prenom") ?? "", origine: "marche" });
    if (!lu.ok) return lu.retour;
    abonner(lu.v);
    return { ok: true, message: `${lu.v.prenom || lu.v.email} recevra vos nouvelles.` };
  });

export const retirerInscrit = async (id: number) =>
  gerer(() => {
    const a = abonneParId(numero.parse(id));
    if (!a) return refus("Cette personne n’est plus dans la liste.");
    refuserTout(a.jeton);
    return { ok: true, message: `${a.email} ne recevra plus rien.` };
  });
