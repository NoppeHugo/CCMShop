import type { NomIcone } from "@/ui/icones";

export type Entree = { href: string; nom: string; icone: NomIcone; aide: string };

/** Les cinq onglets du bas de l'écran. Tout le reste est dans « Plus ». */
export const ONGLETS: Entree[] = [
  { href: "/admin", nom: "Aujourd'hui", icone: "maison", aide: "Ce qu'il y a à faire" },
  { href: "/admin/commandes", nom: "Commandes", icone: "colis", aide: "À préparer, en route, terminées" },
  { href: "/admin/bijoux", nom: "Bijoux", icone: "collier", aide: "Photos, prix, couleurs" },
  { href: "/admin/marche", nom: "Marché", icone: "caisse", aide: "Encaisser sur un marché" },
  { href: "/admin/plus", nom: "Plus", icone: "points", aide: "Tout le reste" },
];

export const TIROIRS: { nom: string; entrees: Entree[] }[] = [
  {
    nom: "Au garde-manger",
    entrees: [
      { href: "/admin/stock", nom: "Le stock", icone: "liste", aide: "Compter, ajouter, enlever" },
      { href: "/admin/perles", nom: "Perles et fournitures", icone: "bocal", aide: "Ce que les clients peuvent enfiler" },
      { href: "/admin/modeles", nom: "Idées de départ", icone: "des", aide: "Les modèles de l'atelier 3D" },
    ],
  },
  {
    nom: "Faire revenir les gens",
    entrees: [
      { href: "/admin/cartes", nom: "Cartes et codes", icone: "qr", aide: "QR codes et réductions" },
      { href: "/admin/marches", nom: "Dates des marchés", icone: "calendrier", aide: "Où et quand vous trouver" },
      { href: "/admin/nouvelles", nom: "Écrire aux clients", icone: "enveloppe", aide: "Un mail à tous les inscrits" },
    ],
  },
  {
    nom: "Le bureau",
    entrees: [
      { href: "/admin/messages", nom: "Messages reçus", icone: "message", aide: "Les questions des clients" },
      { href: "/admin/chiffres", nom: "Les chiffres", icone: "graphique", aide: "Ventes et comptabilité" },
      { href: "/admin/reglages", nom: "Réglages", icone: "reglage", aide: "Livraison, vacances, textes" },
      { href: "/admin/telephone", nom: "Sur le téléphone", icone: "cloche", aide: "Application et notifications" },
      { href: "/admin/aide", nom: "Mode d'emploi", icone: "aide", aide: "Comment faire quoi" },
    ],
  },
];
