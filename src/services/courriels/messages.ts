import "server-only";
import type { Campagne } from "@/metier/campagnes";
import { decrireConditions, decrireRemise } from "@/outils/offre";
import type { StockBas } from "@/metier/catalogue";
import type { CommandeComplete, Ligne } from "@/metier/commandes";
import { lignesAdresse, lignesRelais, nomSurColis, type Facture } from "@/metier/factures";
import { lireReglages } from "@/metier/reglages";
import { DELAI_RETRACTATION_JOURS, jetonDeRefus, nommerRappel, type Abonne, type Message, type Rappel, type Retractation } from "@/metier/relations";
import { dateHeure, dateHeureComplete, dateLongue, enFrancais, jourAnnuel, nommer, pluriel, prix, prixExact } from "@/outils/format";
import { cheminPartage } from "@/outils/photo";
import { lienAbsolu } from "@/outils/site";
import type { DetailsCreation } from "@/outils/types";
import { adressesAtelier, mettreEnFile } from "./file";
import { composer, type Bloc, type Pied } from "./gabarit";

const lienCommande = (c: { jeton: string }) => lienAbsolu(`/commande/${c.jeton}`);
const lienDesinscription = (jeton: string) => lienAbsolu(`/desinscription/${jeton}`);

function pied(desinscription?: string): Pied {
  const { entreprise: e } = lireReglages();
  return {
    lignes: [
      `${e.nom}, ${e.gerante}`,
      [e.rue, `${e.codePostal} ${e.ville}`].filter((l) => l.trim()).join(", "),
      ...(e.bce ? [`TVA BE\u00a0${e.bce}`] : []),
    ],
    desinscription,
  };
}

const PIED_ATELIER = { lignes: ["Message automatique de votre boutique."] };

/** « 3 × Rouge, Nacre » : l'ordre exact des perles, de gauche à droite. */
const decrireSuite = (d: DetailsCreation) => d.suite.map((s) => nommer(s.nombre, s.nom)).join(", ");

const articles = (lignes: Ligne[], { recette = false } = {}) => ({
  articles: lignes.map((l) => ({
    nom: nommer(l.quantite, l.nom),
    recette:
      recette && l.details
        ? `Fil\u00a0: ${l.details.fil}\nFermoir\u00a0: ${l.details.fermoir}${l.details.pendentif ? `\nPendentif\u00a0: ${l.details.pendentif}` : ""}\nDe gauche à droite\u00a0: ${decrireSuite(l.details)}`
        : undefined,
    montant: prix(l.prixCents * l.quantite),
    photo: l.photo ? lienAbsolu(cheminPartage(l.photo)) : null,
  })),
});

const totaux = (c: CommandeComplete) => ({
  totaux: [
    ...(c.remiseCents > 0 ? [{ libelle: `Remise ${c.code ?? ""}`.trim(), montant: `−${prix(c.remiseCents)}` }] : []),
    ...(c.emballageCents > 0 ? [{ libelle: "Emballage cadeau", montant: prix(c.emballageCents) }] : []),
    { libelle: c.modeLivraison === "retrait" ? "Retrait à l’atelier" : "Livraison", montant: c.livraisonCents ? prix(c.livraisonCents) : "offerte" },
    { libelle: "Total", montant: prixExact(c.totalCents), fort: true },
    { libelle: `dont TVA ${c.tauxTva / 100} %`, montant: prixExact(c.tvaCents) },
  ],
});

function blocLivraison(c: CommandeComplete): Bloc {
  if (c.modeLivraison === "retrait") return { encadre: "À retirer à l’atelier", lignes: [lireReglages().livraison.retraitTexte] };
  if (c.modeLivraison === "relais") return { encadre: `En point relais (${c.relais?.transporteur ?? ""})`, lignes: lignesRelais(c.relais) };
  return { encadre: "Livraison à", lignes: [nomSurColis(c), ...lignesAdresse(c.adresse)] };
}

/* ---------- Pour les clients ---------- */

export function mailConfirmation(c: CommandeComplete) {
  const r = lireReglages();
  const facture = c.factures.find((f) => f.type === "facture");
  const surMesure = c.lignes.some((l) => l.genre === "creation");
  mettreEnFile(
    c.email,
    composer({
      sujet: `Commande n°\u00a0${c.numero} bien reçue`,
      titre: `Merci ${c.prenom}\u00a0!`,
      apercu: `Sylvie prépare votre commande n°\u00a0${c.numero}.`,
      blocs: [
        {
          p: r.boutique.vacances
            ? r.boutique.vacancesMessage
            : `Votre commande n°\u00a0${c.numero} est arrivée à l’atelier. ${surMesure ? "Sylvie monte votre collier, puis" : "Sylvie l’emballe et"} ${c.modeLivraison === "retrait" ? "vous écrit dès qu’elle est prête" : "l’envoie"}, en général sous ${pluriel(r.boutique.delaiJours, "jour ouvrable", "jours ouvrables")}.`,
        },
        articles(c.lignes),
        totaux(c),
        blocLivraison(c),
        ...(c.messageCadeau ? [{ sousTitre: "Votre mot, recopié à la main" }, { citation: c.messageCadeau }] : []),
        { bouton: "Suivre ma commande", lien: lienCommande(c) },
        ...(facture ? [{ p: "Votre facture et les conditions de vente sont jointes à ce mail." }] : []),
        {
          petit: [`Vous changez d’avis\u00a0? Vous avez ${DELAI_RETRACTATION_JOURS} jours après la réception pour `, { mot: "vous rétracter", lien: lienAbsolu("/retractation") }, ", sans donner de raison."],
        },
        ...(r.marketing.merciActif
          ? [{ petit: ["Sylvie vous écrira une dernière fois, une dizaine de jours après la livraison, avec un petit cadeau. ", { mot: "Je n’en veux pas", lien: lienDesinscription(jetonDeRefus(c.email).jeton) }, "."] }]
          : []),
      ],
      pied: pied(),
    }),
    { commandeId: c.id, factureId: facture?.id },
  );
}

export function mailExpedition(c: CommandeComplete) {
  mettreEnFile(
    c.email,
    composer({
      sujet: `Votre colis est parti (commande n°\u00a0${c.numero})`,
      titre: "C’est parti\u00a0!",
      apercu: c.modeLivraison === "relais" ? "Il vous attend bientôt au point relais." : "Il arrive bientôt chez vous.",
      blocs: [
        { p: `Bonjour ${c.prenom}, votre commande n°\u00a0${c.numero} vient de quitter l’atelier.` },
        blocLivraison(c),
        ...(c.numeroSuivi ? [{ p: `Numéro de suivi${c.transporteur ? ` (${c.transporteur})` : ""}\u00a0: ${c.numeroSuivi}` }] : []),
        c.lienSuivi ? { bouton: "Suivre le colis", lien: c.lienSuivi } : { bouton: "Voir ma commande", lien: lienCommande(c) },
        { p: "Un collier se garde longtemps s’il évite l’eau, le parfum et les nœuds. Le mieux\u00a0: le poser à plat ou le suspendre." },
      ],
      pied: pied(),
    }),
    { commandeId: c.id },
  );
}

export function mailPrete(c: CommandeComplete) {
  const { livraison, entreprise } = lireReglages();
  mettreEnFile(
    c.email,
    composer({
      sujet: `Votre commande n°\u00a0${c.numero} vous attend`,
      titre: "C’est prêt\u00a0!",
      apercu: "Vous pouvez passer la chercher.",
      blocs: [
        { p: `Bonjour ${c.prenom}, votre commande n°\u00a0${c.numero} est prête.` },
        { encadre: "Pour venir la chercher", lignes: [livraison.retraitTexte, ...(entreprise.telephone ? [`Téléphone\u00a0: ${entreprise.telephone}`] : [])] },
        { p: "Répondez à ce mail pour convenir d’un moment avec Sylvie." },
        { bouton: "Voir ma commande", lien: lienCommande(c) },
      ],
      pied: pied(),
    }),
    { commandeId: c.id },
  );
}

export function mailRemboursement(c: CommandeComplete, montantCents: number, note: Facture | null) {
  mettreEnFile(
    c.email,
    composer({
      sujet: `Remboursement de ${prix(montantCents)} (commande n°\u00a0${c.numero})`,
      titre: "Votre remboursement est parti",
      apercu: `${prix(montantCents)} repartent vers votre moyen de paiement.`,
      blocs: [
        { p: `Bonjour ${c.prenom}, nous venons de vous rembourser ${prixExact(montantCents)} pour la commande n°\u00a0${c.numero}. L’argent revient sur le moyen de paiement utilisé à l’achat, en général sous cinq à dix jours ouvrables.` },
        ...(note ? [{ p: `La note de crédit ${note.numero} est jointe à ce mail.` }] : []),
        { bouton: "Voir ma commande", lien: lienCommande(c) },
      ],
      pied: pied(),
    }),
    { commandeId: c.id, factureId: note?.id },
  );
}

/** Accusé de réception prévu par la loi : contenu, date et heure de la rétractation. */
export function mailAccuseRetractation(r: Retractation, c: CommandeComplete) {
  const { entreprise: e } = lireReglages();
  mettreEnFile(
    r.email,
    composer({
      sujet: `Rétractation enregistrée (commande n°\u00a0${c.numero})`,
      titre: "Votre rétractation est enregistrée",
      apercu: `Reçue le ${dateHeureComplete(r.recueLe)}.`,
      blocs: [
        { p: `Bonjour ${r.nom}, nous confirmons la réception de votre rétractation pour la commande n°\u00a0${c.numero}, le ${dateHeureComplete(r.recueLe)} (heure de Bruxelles).` },
        { encadre: "Articles concernés", lignes: r.lignes.map((l) => nommer(l.quantite, l.nom)) },
        ...(["payee", "prete"].includes(c.statut)
          ? [{ p: "Le colis n’est pas encore parti\u00a0: vous n’avez rien à renvoyer." }]
          : [
              { p: "Renvoyez les articles dans les 14 jours, bien protégés, à cette adresse\u00a0:" },
              { encadre: e.nom, lignes: [e.gerante, e.rue, `${e.codePostal} ${e.ville}`, "Belgique"].filter((l) => l.trim()) },
              { p: "Les frais de retour sont à votre charge." },
            ]),
        { p: "Le remboursement part dans les 14 jours, frais de livraison standard compris si vous rendez toute la commande. Nous pouvons attendre d’avoir reçu les articles, ou la preuve de leur envoi." },
      ],
      pied: pied(),
    }),
    { commandeId: c.id },
  );
}

export function mailMerci(c: CommandeComplete, campagne: Campagne | null) {
  const { jeton } = jetonDeRefus(c.email);
  mettreEnFile(
    c.email,
    composer({
      sujet: "Il vous va bien\u00a0?",
      titre: `Alors ${c.prenom}, il vous va bien\u00a0?`,
      apercu: campagne ? `${decrireRemise(campagne)} sur la prochaine commande.` : "Un mot de Sylvie.",
      blocs: [
        { p: "Votre collier est arrivé il y a quelques jours. S’il vous plaît, dites-le à Sylvie en répondant à ce mail, ça lui fait toujours plaisir. S’il y a le moindre souci, dites-le aussi\u00a0: elle répare." },
        ...(campagne
          ? [
              {
                code: campagne.code,
                offre: decrireRemise(campagne),
                note: ["Sur votre prochaine commande", campagne.finLe ? `jusqu’au ${dateLongue(campagne.finLe)}` : ""].filter(Boolean).join(", "),
              },
              { bouton: "Choisir le prochain", lien: lienAbsolu(`/c/${campagne.slug}`) },
            ]
          : [{ bouton: "Voir les nouveaux colliers", lien: lienAbsolu("/boutique") }]),
        { p: ["C’était pour offrir\u00a0? ", { mot: "Notez la date du prochain anniversaire", lien: lienAbsolu("/cadeaux") }, ", on vous le rappellera deux semaines avant."] },
      ],
      pied: pied(lienDesinscription(jeton)),
    }),
    { commandeId: c.id, desinscription: lienDesinscription(jeton) },
  );
}

export function mailRappelInscrit(r: Rappel) {
  const lien = lienAbsolu(`/cadeaux/${r.jeton}`);
  mettreEnFile(
    r.email,
    composer({
      sujet: `C’est noté\u00a0: ${nommerRappel(r)}`,
      titre: "C’est noté\u00a0!",
      apercu: "On vous écrira deux semaines avant.",
      blocs: [
        { p: `Dans notre carnet, au ${jourAnnuel(r.jour, r.mois)}\u00a0: ${nommerRappel(r)}. On vous écrira deux semaines avant, chaque année. Votre adresse ne sert à rien d’autre.` },
        { p: "Vous n’avez rien demandé, ou vous changez d’avis\u00a0? Un clic suffit pour l’effacer\u00a0:" },
        { bouton: "Effacer ce rappel", lien },
      ],
      pied: pied(),
    }),
  );
}

export function mailRappelCadeau(r: Rappel, date: string) {
  const lien = lienAbsolu(`/cadeaux/${r.jeton}`);
  mettreEnFile(
    r.email,
    composer({
      sujet: `Dans deux semaines\u00a0: ${nommerRappel(r)}`,
      titre: `${r.pourQui}, c’est bientôt`,
      apercu: `${r.occasion}, le ${dateLongue(date)}.`,
      blocs: [
        { p: `Vous nous aviez demandé de vous le rappeler\u00a0: ${nommerRappel(r)}, c’est le ${dateLongue(date)}.` },
        { p: "En commandant cette semaine, le collier arrive à temps, avec un mot écrit à la main si vous voulez." },
        { bouton: "Voir les colliers", lien: lienAbsolu("/boutique") },
        { bouton: "Composer le collier moi-même", lien: lienAbsolu("/composer") },
      ],
      pied: pied(lien),
    }),
    { desinscription: lien },
  );
}

export function mailBienvenueAbonne(a: Abonne) {
  mettreEnFile(
    a.email,
    composer({
      sujet: "Bienvenue à l’atelier",
      titre: "Bienvenue à l’atelier",
      apercu: "Quelques mails par an, pas plus.",
      blocs: [
        { p: "Vous recevrez les nouveaux colliers et les dates des marchés, quelques fois par an." },
        { bouton: "Voir la boutique", lien: lienAbsolu("/boutique") },
        { petit: "Vous n’avez rien demandé\u00a0? Le lien «\u00a0Ne plus recevoir ces mails\u00a0» est juste en dessous." },
      ],
      pied: pied(lienDesinscription(a.jeton)),
    }),
    { desinscription: lienDesinscription(a.jeton) },
  );
}

/** Un mail écrit par Sylvie. Les bijoux et la réduction sont lus au moment de l'envoi, avec leur vrai prix. */
export type Nouvelle = {
  sujet: string;
  texte: string;
  bijoux: { nom: string; slug: string; prixCents: number; photo: string | null }[];
  campagne: Campagne | null;
  bouton: { mot: string; lien: string } | null;
};

export function mailNouvelle(n: Nouvelle, destinataires: Pick<Abonne, "email" | "jeton" | "prenom">[]) {
  for (const a of destinataires) {
    // « Bonjour, » devient « Bonjour Anne, » quand on connaît le prénom.
    const texte = a.prenom ? n.texte.replace(/^Bonjour\s*,/, () => `Bonjour ${a.prenom},`) : n.texte;
    const paragraphes = enFrancais(texte).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    mettreEnFile(
      a.email,
      composer({
        sujet: n.sujet,
        titre: enFrancais(n.sujet),
        apercu: (paragraphes[0] ?? "").replace(/\s+/g, " ").slice(0, 120),
        blocs: [
          ...paragraphes.map((p) => ({ p })),
          ...(n.bijoux.length > 0 ? [{ articles: n.bijoux.map((b) => ({ nom: b.nom, montant: prix(b.prixCents), photo: b.photo ? lienAbsolu(cheminPartage(b.photo)) : null, lien: lienAbsolu(`/boutique/${b.slug}`) })) }] : []),
          ...(n.campagne ? [{ code: n.campagne.code, offre: decrireRemise(n.campagne), note: decrireConditions(n.campagne) }] : []),
          ...(n.bouton ? [{ bouton: n.bouton.mot, lien: lienAbsolu(n.bouton.lien) }] : []),
        ],
        pied: pied(lienDesinscription(a.jeton)),
      }),
      { desinscription: lienDesinscription(a.jeton) },
    );
  }
}

/* ---------- Pour l'atelier ---------- */

export function mailNouvelleCommande(c: CommandeComplete) {
  const pieces = c.lignes.reduce((s, l) => s + l.quantite, 0);
  mettreEnFile(
    adressesAtelier(),
    composer({
      sujet: `Commande n°\u00a0${c.numero}\u00a0: ${pluriel(pieces, "article")}, ${prix(c.totalCents)}`,
      titre: "Une nouvelle commande\u00a0!",
      apercu: `${c.prenom} ${c.nom}, ${c.lignes.map((l) => l.nom).join(", ")}`,
      blocs: [
        { p: `${c.prenom} ${c.nom} vient de commander pour ${prix(c.totalCents)}. C’est payé, vous pouvez préparer.` },
        articles(c.lignes, { recette: true }),
        ...(c.emballageCadeau ? [{ encadre: "Emballage cadeau", lignes: ["À emballer. Ne pas glisser la facture dans le colis."] }] : []),
        ...(c.messageCadeau ? [{ sousTitre: "Mot à recopier" }, { citation: c.messageCadeau }] : []),
        ...(c.noteClient ? [{ sousTitre: "Message du client" }, { citation: c.noteClient }] : []),
        blocLivraison(c),
        { bouton: "Ouvrir la commande", lien: lienAbsolu(`/admin/commandes/${c.id}`) },
        { petit: `Mail\u00a0: ${c.email}${c.telephone ? `\nTéléphone\u00a0: ${c.telephone}` : ""}` },
      ],
      pied: PIED_ATELIER,
    }),
    { commandeId: c.id, repondreA: c.email },
  );
}

export function mailNouveauMessage(m: Message) {
  mettreEnFile(
    adressesAtelier(),
    composer({
      sujet: `Message de ${m.nom}\u00a0: ${m.sujet}`,
      titre: `${m.nom} vous écrit`,
      apercu: m.message.slice(0, 120),
      blocs: [
        { sousTitre: m.sujet },
        { citation: m.message },
        { p: `Répondez simplement à ce mail\u00a0: votre réponse part chez ${m.nom} (${m.email}).` },
      ],
      pied: PIED_ATELIER,
    }),
    { repondreA: m.email },
  );
}

export function mailRetractationRecue(r: Retractation, c: CommandeComplete) {
  mettreEnFile(
    adressesAtelier(),
    composer({
      sujet: `Rétractation sur la commande n°\u00a0${c.numero}`,
      titre: "Un client change d’avis",
      apercu: `Commande n°\u00a0${c.numero}, à rembourser dans les 14 jours.`,
      blocs: [
        { p: `${r.nom} a changé d’avis le ${dateHeure(r.recueLe)} pour la commande n°\u00a0${c.numero}. L’accusé de réception est parti tout seul.` },
        { encadre: "Articles concernés", lignes: r.lignes.map((l) => nommer(l.quantite, l.nom)) },
        ...(r.motif ? [{ sousTitre: "Sa raison" }, { citation: r.motif }] : []),
        { p: "Vous avez 14 jours pour rembourser. Vous pouvez attendre le retour du colis, ou la preuve de son envoi." },
        { bouton: "Ouvrir la commande", lien: lienAbsolu(`/admin/commandes/${c.id}`) },
      ],
      pied: PIED_ATELIER,
    }),
    { commandeId: c.id, repondreA: r.email },
  );
}

export function mailStockBas(liste: StockBas[]) {
  mettreEnFile(
    adressesAtelier(),
    composer({
      sujet: `Stock\u00a0: ${pluriel(liste.length, "chose")} à regarder`,
      titre: "Il en reste peu",
      apercu: liste.slice(0, 4).map((l) => l.nom).join(", "),
      blocs: [
        { articles: liste.slice(0, 30).map((l) => ({ nom: l.nom, detail: l.detail || undefined, montant: l.unite === "cm" ? `${l.reste}\u00a0cm` : String(l.reste) })) },
        { bouton: "Voir le stock", lien: lienAbsolu("/admin/stock") },
      ],
      pied: PIED_ATELIER,
    }),
  );
}

export function mailInvitation(compte: { email: string; nom: string }, lien: string) {
  mettreEnFile(
    compte.email,
    composer({
      sujet: "Votre accès à la boutique",
      titre: `Bonjour ${compte.nom}`,
      apercu: "Choisissez votre mot de passe.",
      blocs: [
        { p: "Voici votre accès à l’espace de gestion de la boutique. Choisissez un mot de passe, puis installez l’application sur votre téléphone\u00a0: tout est expliqué à l’écran." },
        { bouton: "Choisir mon mot de passe", lien },
        { petit: "Ce lien sert une seule fois. Ne le transférez à personne." },
      ],
      pied: PIED_ATELIER,
    }),
  );
}

export function mailMotDePasseOublie(compte: { email: string; nom: string }, lien: string) {
  mettreEnFile(
    compte.email,
    composer({
      sujet: "Choisir un nouveau mot de passe",
      titre: "Un nouveau mot de passe",
      apercu: "Le lien est valable deux heures.",
      blocs: [
        { p: `Bonjour ${compte.nom}, vous avez demandé à changer votre mot de passe.` },
        { bouton: "Choisir un mot de passe", lien },
        { petit: "Ce lien est valable deux heures. Si vous n’avez rien demandé, ne faites rien\u00a0: votre mot de passe actuel reste le bon." },
      ],
      pied: PIED_ATELIER,
    }),
  );
}
