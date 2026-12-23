import "server-only";
import { enumerer, NOMS_PAYS, pluriel } from "@/outils/format";
import type { Phrase } from "@/outils/types";
import { lireReglages } from "./reglages";

export type Article = { titre: string; paragraphes: Phrase[] };

/**
 * Les conditions de vente, écrites une seule fois : la page du site et le document joint à la confirmation
 * disent la même chose. La loi veut que le client les reçoive, un lien vers une page qui peut changer ne suffit pas.
 */
export function conditionsDeVente() {
  const r = lireReglages();
  const e = r.entreprise;
  const adresse = [e.rue, `${e.codePostal} ${e.ville}`.trim(), "Belgique"].filter(Boolean).join(", ");
  const pays = enumerer(r.livraison.zones.filter((z) => z.actif).map((z) => NOMS_PAYS[z.pays]!));
  const articles: Article[] = [
    {
      titre: "Qui vend",
      paragraphes: [
        [
          `${[e.nom, e.gerante, adresse].filter(Boolean).join(", ")}.`,
          e.bce && `Numéro d’entreprise et de TVA\u00a0: BE\u00a0${e.bce}.`,
          e.email && `Mail\u00a0: ${e.email}.`,
          e.telephone && `Téléphone\u00a0: ${e.telephone}.`,
        ]
          .filter(Boolean)
          .join(" "),
      ],
    },
    {
      titre: "Les bijoux",
      paragraphes: [
        "Chaque collier est monté à la main. De petites différences de couleur, de taille ou de place d’une perle à l’autre sont normales, et les photos ou la 3D ne rendent pas toujours la couleur exacte. Les perles sont petites\u00a0: ces bijoux ne sont pas des jouets et ne conviennent pas aux enfants de moins de trois ans.",
      ],
    },
    {
      titre: "Les prix",
      paragraphes: [
        `Les prix sont en euros, toutes taxes comprises${r.tva.taux > 0 ? ` (TVA de ${r.tva.taux / 100}\u00a0%)` : ""}. Les frais de livraison s’affichent dans le panier, avant de payer. Le prix qui compte est celui affiché au moment de la commande.`,
      ],
    },
    {
      titre: "La commande",
      paragraphes: [
        "Vous choisissez vos articles, vous vérifiez votre panier, vous remplissez vos coordonnées puis vous touchez «\u00a0Commander et payer\u00a0». Ce bouton vous engage à payer. La vente est conclue quand le paiement est accepté, et vous recevez aussitôt une confirmation, une facture et ces conditions par mail. Si une pièce manque malgré tout, on vous prévient et on vous rembourse sans attendre.",
      ],
    },
    {
      titre: "Le paiement",
      paragraphes: ["Il se fait en une fois, en ligne, par Bancontact ou par carte, sur la page sécurisée de Stripe. Ce site ne voit jamais votre numéro de carte."],
    },
    {
      titre: "La livraison",
      paragraphes: [
        `${pays ? `Nous livrons dans ces pays\u00a0: ${pays}. ` : ""}${r.livraison.retrait ? "Vous pouvez aussi venir chercher votre commande à l’atelier. " : ""}Une commande est postée sous ${pluriel(Math.max(1, r.boutique.delaiJours), "jour ouvrable", "jours ouvrables")} environ, et au plus tard trente jours après l’achat. Le risque de perte ou de casse passe chez vous quand vous recevez le colis, pas avant. Si le colis n’arrive pas ou arrive abîmé, écrivez-nous\u00a0: c’est à nous de régler le problème.`,
      ],
    },
    {
      titre: "Changer d’avis",
      paragraphes: [
        [
          "Vous avez quatorze jours pour vous rétracter, sans donner de raison et sans pénalité. Le délai commence le lendemain du jour où vous, ou la personne que vous avez désignée, recevez le dernier article de la commande. Pour cela, utilisez ",
          { mot: "le formulaire de rétractation en ligne", lien: "/retractation" },
          ", le modèle qui se trouve à la fin de ces conditions, ou dites-le nous clairement par mail ou par courrier. Un message envoyé avant la fin du délai suffit.",
        ],
        "Renvoyez ensuite les bijoux dans les quatorze jours, à l’adresse de l’atelier. Les frais de renvoi sont à votre charge. Nous vous remboursons tout ce que vous avez payé, y compris la livraison normale à l’aller, au plus tard quatorze jours après votre message, par le même moyen de paiement. Nous pouvons attendre d’avoir reçu les bijoux, ou la preuve de leur envoi. Un bijou abîmé ou porté plus que pour l’essayer peut être remboursé en partie seulement.",
        ...(r.creation.retractable
          ? []
          : [
              "Un collier que vous avez composé vous-même est fabriqué selon vos choix et nettement personnalisé. Le droit de rétractation ne s’y applique pas (article VI.53, 3°, du Code de droit économique).",
            ]),
      ],
    },
    {
      titre: "La garantie",
      paragraphes: [
        "Tous les bijoux sont couverts par la garantie légale de conformité\u00a0: deux ans à partir de la livraison. En cas de défaut, écrivez-nous avec une photo. Nous réparons, nous remplaçons ou, si ce n’est pas possible, nous remboursons, sans frais pour vous. La garantie ne couvre pas l’usure normale, les chocs, l’eau, les produits ou un fil tiré trop fort.",
      ],
    },
    {
      titre: "Les codes de réduction",
      paragraphes: ["Un code s’utilise une fois par personne, sauf mention contraire, jusqu’à la date écrite sur la carte. Un seul code par commande. Il ne s’échange pas contre de l’argent."],
    },
    {
      titre: "Une plainte, un désaccord",
      paragraphes: [
        [
          "Écrivez-nous d’abord, on trouve presque toujours une solution. Sinon, le Service de médiation pour le consommateur vous aide gratuitement\u00a0: ",
          { mot: "mediationconsommateur.be", lien: "https://mediationconsommateur.be" },
          ", boulevard du Roi Albert II 8, boîte 1, 1000 Bruxelles. Le droit belge s’applique. Si vous habitez un autre pays de l’Union européenne, vous gardez la protection des règles impératives de votre pays.",
        ],
      ],
    },
  ];
  return {
    intro: "Elles s’appliquent à toute commande passée sur ce site par un particulier. On a essayé de les écrire simplement.",
    articles: articles.map((a, i) => ({ ...a, titre: `${i + 1}. ${a.titre}` })),
    /** Le modèle officiel, tel que la loi le donne. */
    formulaire: {
      titre: "Modèle de formulaire de rétractation",
      consigne: "À compléter et à renvoyer seulement si vous voulez vous rétracter.",
      lignes: [
        `À l’attention de ${[e.nom, adresse, e.email].filter(Boolean).join(", ")}\u00a0:`,
        "Je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien ci-dessous\u00a0:",
        "Commandé le / reçu le\u00a0:",
        "Nom du consommateur\u00a0:",
        "Adresse du consommateur\u00a0:",
        "Signature du consommateur (uniquement si ce formulaire est envoyé sur papier)\u00a0:",
        "Date\u00a0:",
      ],
    },
  };
}
