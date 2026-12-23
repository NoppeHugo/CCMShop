import type { NomIcone } from "@/ui/icones";

export type Recette = { cle: string; icone: NomIcone; titre: string; ou: { href: string; nom: string }; etapes: React.ReactNode[] };

/** Chaque geste de la boutique, en quelques phrases. Les mots en gras sont ceux des boutons. */
export const recettes = ({ sendcloud }: { sendcloud: boolean }): Recette[] => [
  {
    cle: "commande",
    icone: "colis",
    titre: "Une commande arrive",
    ou: { href: "/admin/commandes", nom: "Voir les commandes" },
    etapes: [
      <>Votre téléphone sonne, et un mail arrive. Ouvrez la commande&nbsp;: elle attend aussi dans <strong>Commandes</strong>.</>,
      <>Cochez chaque bijou en le mettant dans la boîte. Pour un collier composé par un client, la page montre ses perles une par une, dans l’ordre.</>,
      <>Si c’est un cadeau, la page le dit&nbsp;: l’emballage, le mot à recopier, et pas de prix dans la boîte.</>,
      <>Glissez-y une carte avec son QR code. C’est elle qui fait revenir les gens.</>,
      sendcloud ? (
        <>Touchez <strong>Faire l’étiquette</strong>, imprimez-la, collez-la, et déposez le colis.</>
      ) : (
        <>Postez le colis, et recopiez le numéro de suivi qui est sur le reçu.</>
      ),
      <>Touchez <strong>C’est parti</strong>. Le client reçoit un mail pour suivre son colis.</>,
    ],
  },
  {
    cle: "corriger",
    icone: "crayon",
    titre: "Un client s’est trompé",
    ou: { href: "/admin/commandes", nom: "Voir les commandes" },
    etapes: [
      <>Son adresse est fausse&nbsp;? Ouvrez sa commande, et sous son nom, touchez <strong>Corriger l’adresse, le mail ou le téléphone</strong>.</>,
      ...(sendcloud ? [<>L’étiquette est déjà faite&nbsp;? Touchez d’abord <strong>Annuler l’étiquette</strong>. Corrigez, puis refaites-la.</>] : []),
      <>Il n’a rien reçu par mail&nbsp;? Corrigez son adresse mail au même endroit. La confirmation et la facture repartent toutes seules.</>,
      <>Le transporteur vous rapporte le colis&nbsp;? Tout en bas de la commande, touchez <strong>Le colis est revenu, je le renvoie</strong>, et corrigez l’adresse avant de le reposter.</>,
    ],
  },
  {
    cle: "bijou",
    icone: "photo",
    titre: "Mettre un bijou en vente",
    ou: { href: "/admin/bijoux/nouveau", nom: "Ajouter un bijou" },
    etapes: [
      <>Posez-le près d’une fenêtre, sans flash. Deux ou trois photos suffisent&nbsp;: en entier, de près, porté.</>,
      <>Dans <strong>Bijoux</strong>, touchez <strong>Ajouter</strong> et choisissez vos photos. La première est celle qu’on voit dans la boutique.</>,
      <>Donnez-lui un nom et un prix. Il n’y en a qu’un&nbsp;? Allumez <strong>Pièce unique</strong>. Il existe en rouge et en bleu&nbsp;? Chaque couleur a son propre stock.</>,
      <>Touchez <strong>Mettre en ligne</strong>. Pas fini&nbsp;? <strong>Plus tard</strong> le garde pour vous, et personne d’autre ne le voit.</>,
    ],
  },
  {
    cle: "marche",
    icone: "caisse",
    titre: "Vendre au marché",
    ou: { href: "/admin/marche", nom: "Ouvrir la caisse" },
    etapes: [
      <>Avant de partir, ouvrez <strong>Marché</strong> une fois à la maison. Tout en bas, il doit être écrit «&nbsp;Prête à marcher sans réseau&nbsp;».</>,
      <>Sur l’étal, touchez les bijoux vendus, puis <strong>Encaisser</strong>. Le stock se met à jour tout seul, sur le site aussi.</>,
      <>Par carte, encaissez d’abord avec votre terminal habituel. Ici, on note seulement que c’est payé.</>,
      <>Un objet qui n’est pas dans la boutique&nbsp;? Touchez <strong>Autre chose</strong> et écrivez son prix.</>,
      <>Plus de réseau&nbsp;? Continuez. Les ventes attendent dans le téléphone, et partent toutes seules quand il revient.</>,
    ],
  },
  {
    cle: "stock",
    icone: "liste",
    titre: "Compter le stock",
    ou: { href: "/admin/stock", nom: "Ouvrir le stock" },
    etapes: [
      <>Dans <strong>Le stock</strong>, touchez + ou −, ou écrivez le nombre que vous avez compté. C’est enregistré tout de suite.</>,
      <>Trop de petites perles&nbsp;? Pesez-en dix, puis tout le sachet. Le poids du sachet, divisé par celui des dix, multiplié par dix&nbsp;: voilà le compte.</>,
      <>Quand il n’en reste presque plus, la boutique vous prévient. Sur chaque fiche, vous choisissez à partir de combien.</>,
    ],
  },
  {
    cle: "perle",
    icone: "bocal",
    titre: "Photographier une perle",
    ou: { href: "/admin/perles/nouveau?type=perle", nom: "Ajouter une perle" },
    etapes: [
      <>Posez une seule perle sur une feuille blanche, près d’une fenêtre, sans flash. Son trou doit être à l’horizontale, comme sur un fil.</>,
      <>Dans <strong>Perles et fournitures</strong>, touchez <strong>Ajouter une perle</strong> et prenez la photo de tout près.</>,
      <>La boutique la cadre et lit ses couleurs. Regardez-la tourner, et changez sa forme ou sa matière si ce n’est pas ça.</>,
      <>Mesurez-la avec une latte, d’un trou à l’autre, et dites combien vous en avez.</>,
      <>La même existe en vert&nbsp;? Sur sa fiche, touchez <strong>La même, dans une autre couleur</strong>. Il n’y a plus que la photo à changer.</>,
    ],
  },
  {
    cle: "3d",
    icone: "tourner",
    titre: "Montrer un collier en 3D",
    ou: { href: "/admin/bijoux", nom: "Choisir un bijou" },
    etapes: [
      <>Encodez d’abord ses perles, son fil et son fermoir.</>,
      <>Sur la fiche du bijou, touchez <strong>Le refaire en 3D</strong>. Sa photo reste dans un coin&nbsp;: touchez-la pour la voir en grand.</>,
      <>Enfilez les mêmes perles, en commençant par le milieu. <strong>Miroir</strong> remplit les deux côtés à la fois.</>,
      <>Enregistrez. Les clients peuvent le faire tourner, le voir porté, et partir de lui pour composer le leur.</>,
    ],
  },
  {
    cle: "carte",
    icone: "qr",
    titre: "Préparer des cartes",
    ou: { href: "/admin/cartes", nom: "Voir les cartes" },
    etapes: [
      <>Il en faut deux&nbsp;: une à donner au marché, une à glisser dans les colis. Dans <strong>Cartes et codes</strong>, elles sont déjà à moitié écrites.</>,
      <>Choisissez la réduction et sa date de fin. Le QR code se fait tout seul.</>,
      <>Imprimez-les chez vous, dix par feuille, ou envoyez le fichier à un imprimeur.</>,
      <>Avant d’en imprimer cent, visez-en une avec votre téléphone, pour être sûre qu’elle ouvre la boutique.</>,
      <>La page de la carte compte les visites et les commandes qu’elle amène.</>,
    ],
  },
  {
    cle: "retour",
    icone: "retour",
    titre: "Un client rend un bijou",
    ou: { href: "/admin/commandes", nom: "Voir les commandes" },
    etapes: [
      <>Il a quatorze jours pour changer d’avis, sans dire pourquoi. Il le fait sur le site, et votre téléphone sonne.</>,
      <>Quand le colis est revenu, ouvrez la commande. Le montant à rendre est déjà calculé.</>,
      <>Le bijou est en bon état&nbsp;? Laissez la case cochée, il retourne dans le stock. Puis touchez <strong>Rendre l’argent</strong>&nbsp;: il repart tout seul sur la carte du client.</>,
      <>Vous voulez rendre de l’argent pour une autre raison&nbsp;? C’est tout en bas de chaque commande.</>,
    ],
  },
  {
    cle: "vacances",
    icone: "calendrier",
    titre: "Partir en vacances",
    ou: { href: "/admin/reglages/boutique", nom: "Ouverture et vacances" },
    etapes: [
      <>Dans <strong>Réglages</strong>, puis <strong>Ouverture et vacances</strong>, allumez <strong>Je suis en vacances</strong> et écrivez quand vous revenez.</>,
      <>On peut encore commander, mais tout le monde voit que ça partira plus tard.</>,
      <>Vous préférez ne rien recevoir du tout&nbsp;? Éteignez <strong>La boutique est ouverte</strong>.</>,
    ],
  },
  {
    cle: "sonnerie",
    icone: "cloche",
    titre: "Le téléphone ne sonne plus",
    ou: { href: "/admin/telephone", nom: "Sur le téléphone" },
    etapes: [
      <>Dans <strong>Sur le téléphone</strong>, touchez <strong>Faire un essai</strong>.</>,
      <>Rien ne vient&nbsp;? Regardez s’il n’est pas en silencieux ou en «&nbsp;Ne pas déranger&nbsp;». Sinon, touchez <strong>Ne plus sonner ici</strong>, et rallumez les notifications.</>,
      <>Vous n’avez rien raté&nbsp;: chaque commande arrive aussi par mail, et reste dans <strong>Commandes</strong>.</>,
    ],
  },
  {
    cle: "appareil",
    icone: "telephone",
    titre: "Changer de téléphone, ou le perdre",
    ou: { href: "/admin/reglages/acces", nom: "Qui a accès" },
    etapes: [
      <>Sur le nouveau, ouvrez l’adresse de la boutique suivie de <strong>/admin</strong>, et connectez-vous. La page <strong>Sur le téléphone</strong> fait le reste.</>,
      <>Dans <strong>Réglages</strong>, puis <strong>Qui a accès</strong>, déconnectez l’ancien. Il ne voit plus rien et ne sonne plus.</>,
      <>Mot de passe oublié&nbsp;? La page de connexion vous envoie un mail pour en choisir un autre.</>,
    ],
  },
];
