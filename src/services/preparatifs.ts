import "server-only";
import { and, count, eq } from "drizzle-orm";
import { bd, t } from "@/db";
import { nombreEssais } from "@/metier/commandes";
import { lireReglages } from "@/metier/reglages";
import { smtpRegle } from "./courriels/file";
import { sendcloudBranche } from "./envois";
import { exemplesPresents } from "./exemples/installer";
import { appareilsAbonnes } from "./notifications";
import { stripeBranche, stripeEnTest } from "./paiement";

export type Preparatif = { cle: string; fait: boolean; titre: string; aide: string; lien: string };

/** Au moins autant de perles photographiées pour que composer un collier ait du sens. */
const PERLES_POUR_COMMENCER = 8;

/**
 * Ce qu'il reste à faire avant d'ouvrir. Chaque point se coche tout seul :
 * personne ne doit tenir une liste à jour.
 */
export function preparatifs(utilisateurId: number): Preparatif[] {
  const r = lireReglages();
  const vusUneFois = new Set(bd().select({ cle: t.reglages.cle }).from(t.reglages).all().map((l) => l.cle));
  const bijoux = bd().select({ n: count() }).from(t.bijoux).where(and(eq(t.bijoux.exemple, false), eq(t.bijoux.statut, "en_ligne"))).get()!.n;
  const perles = bd().select({ n: count() }).from(t.fournitures).where(and(eq(t.fournitures.exemple, false), eq(t.fournitures.type, "perle"))).get()!.n;
  const cartes = bd().select({ n: count() }).from(t.campagnes).get()!.n;
  return [
    {
      cle: "telephone",
      fait: appareilsAbonnes().some((a) => a.utilisateurId === utilisateurId),
      titre: "Mettre la boutique sur votre téléphone",
      aide: "Il sonnera à chaque commande.",
      lien: "/admin/telephone",
    },
    {
      cle: "entreprise",
      fait: Boolean(r.entreprise.rue && r.entreprise.bce && r.entreprise.email),
      titre: "Compléter vos coordonnées",
      aide: "Adresse, mail et numéro d’entreprise\u00a0: ils doivent figurer sur le site et les factures.",
      lien: "/admin/reglages/entreprise",
    },
    { cle: "bijoux", fait: bijoux > 0, titre: "Mettre un premier bijou en ligne", aide: "Une photo, un nom, un prix.", lien: "/admin/bijoux/nouveau" },
    {
      cle: "perles",
      fait: perles >= PERLES_POUR_COMMENCER || !r.creation.active,
      titre: "Photographier vos perles",
      aide: perles > 0 ? `${perles} sur ${PERLES_POUR_COMMENCER} pour commencer.` : "Pour que les clients composent leur collier avec les vôtres.",
      lien: "/admin/perles",
    },
    { cle: "histoire", fait: Boolean(r.histoire.photo) && vusUneFois.has("histoire"), titre: "Vous présenter", aide: "Relire le petit texte, et ajouter une photo de vous à l’ouvrage.", lien: "/admin/reglages/histoire" },
    { cle: "livraison", fait: vusUneFois.has("livraison"), titre: "Vérifier les prix de livraison", aide: "Ceux du départ sont des exemples.", lien: "/admin/reglages/livraison" },
    { cle: "cartes", fait: cartes > 0, titre: "Préparer la carte à glisser dans les colis", aide: "Un QR code et une réduction pour la prochaine fois.", lien: "/admin/cartes" },
    { cle: "exemples", fait: !exemplesPresents(), titre: "Effacer les exemples", aide: "Les bijoux et les perles qui ne sont pas à vous.", lien: "/admin/reglages/exemples" },
    { cle: "essais", fait: nombreEssais() === 0, titre: "Effacer les commandes d’essai", aide: "Passées pour essayer, elles comptent encore dans vos chiffres.", lien: "/admin/reglages/exemples#essais" },
    {
      cle: "paiement",
      fait: stripeBranche() && !stripeEnTest(),
      titre: "Brancher les paiements",
      aide: stripeEnTest() ? "Stripe est branché, mais en mode test." : "Avec Stripe. C’est le travail de Hugo.",
      lien: "/admin/reglages/branchements",
    },
    { cle: "mails", fait: smtpRegle(), titre: "Brancher les mails", aide: "Pour prévenir les clients, et vous. C’est le travail de Hugo.", lien: "/admin/reglages/branchements" },
    { cle: "envois", fait: sendcloudBranche(), titre: "Brancher Sendcloud", aide: "Pour imprimer les étiquettes d’ici. C’est le travail de Hugo.", lien: "/admin/reglages/branchements" },
  ];
}
