/**
 * De quoi remplir une boutique vide pour la visiter : perles, fils, fermoirs, colliers et modèles.
 * Tout ce qui est créé d'ici porte la mention « exemple » et s'efface d'un geste dans les réglages.
 * Les noms, prix et stocks sont inventés.
 */
import type { Fourniture } from "@/metier/composition";
import type { Composition } from "@/outils/types";

type Piece = Omit<Fourniture, "id" | "photo" | "couleur2" | "couleur3"> & Partial<Pick<Fourniture, "couleur2" | "couleur3">>;

const perle = (nom: string, famille: string, couleur1: string, tailleMm: number, prixCents: number, v: Partial<Piece> = {}): Piece => ({
  type: "perle",
  nom,
  famille,
  forme: "ronde",
  finition: "brillant",
  motif: "uni",
  couleur1,
  tailleMm,
  longueurMm: tailleMm,
  prixCents,
  stock: 80,
  ...v,
});

const autre = (type: Piece["type"], nom: string, forme: Piece["forme"], couleur1: string, tailleMm: number, prixCents: number, v: Partial<Piece> = {}): Piece => ({
  type,
  nom,
  famille: "",
  forme,
  finition: "metal",
  motif: "uni",
  couleur1,
  tailleMm,
  longueurMm: 5,
  prixCents,
  stock: 20,
  ...v,
});

export const FOURNITURES = {
  fraise: perle("Fraise", "Unies", "#E8321F", 12, 80),
  fraisette: perle("Fraisette", "Unies", "#E8321F", 8, 50, { stock: 140 }),
  framboise: perle("Framboise", "Unies", "#C8175A", 10, 70, { finition: "satine" }),
  mirabelle: perle("Mirabelle", "Unies", "#FFC21A", 10, 70),
  pistache: perle("Pistache", "Unies", "#A9C23F", 10, 70, { finition: "satine" }),
  ciel: perle("Ciel du matin", "Unies", "#6FB7DE", 9, 60),
  reglisse: perle("Réglisse", "Unies", "#2B0F1E", 10, 40, { forme: "disque", finition: "mat", longueurMm: 4, stock: 160 }),
  corail: perle("Corail", "Unies", "#F0603A", 7, 90, { forme: "tube", finition: "satine", longueurMm: 19 }),

  nacre: perle("Petite nacre", "Nacres", "#F6EFE8", 8, 90, { finition: "nacre", stock: 120 }),
  nacrine: perle("Grosse nacre", "Nacres", "#F6EFE8", 14, 190, { finition: "nacre", stock: 24 }),
  nacrose: perle("Nacre rose", "Nacres", "#F4C6D2", 11, 150, { finition: "nacre", stock: 40 }),

  menthe: perle("Verre menthe", "Verres", "#3FB8A6", 12, 140, { finition: "verre" }),
  lagon: perle("Verre lagon", "Verres", "#1E8FB8", 14, 170, { finition: "verre", stock: 30 }),
  violette: perle("Violette", "Verres", "#7A5BD0", 8, 80, { forme: "toupie", finition: "verre" }),
  grenadine: perle("Grenadine", "Verres", "#D2214F", 9, 90, { forme: "facettes", finition: "verre" }),
  caramel: perle("Caramel", "Verres", "#D97A2B", 11, 110, { forme: "facettes" }),

  myrtille: perle("Myrtille à pois", "Motifs", "#3A3FA8", 15, 220, { motif: "pois", couleur2: "#FFFFFF", stock: 18 }),
  guimauve: perle("Guimauve", "Motifs", "#FFFFFF", 14, 200, { motif: "raye", couleur2: "#E8321F", stock: 22 }),
  prefleuri: perle("Pré fleuri", "Motifs", "#C8175A", 16, 260, { motif: "fleurs", couleur2: "#FFFFFF", couleur3: "#FFC21A", stock: 14 }),
  reineclaude: perle("Reine-claude", "Motifs", "#A9B41A", 11, 180, { forme: "olive", motif: "marbre", couleur2: "#F3F6C6", couleur3: "#6E7A12", longueurMm: 16, stock: 26 }),
  confetti: perle("Confetti", "Motifs", "#FFFFFF", 10, 130, { forme: "cube", motif: "mouchete", couleur2: "#C8175A", couleur3: "#FFC21A" }),

  noisette: perle("Noisette", "Bois", "#B9774A", 14, 100, { finition: "bois" }),
  copeau: perle("Copeau", "Bois", "#8A5332", 13, 60, { forme: "disque", finition: "bois", longueurMm: 5, stock: 120 }),

  galetmenthe: perle("Galet d’eau", "Galets", "#8CCDB8", 14, 160, { forme: "galet", finition: "satine", longueurMm: 18, stock: 28 }),
  galetsable: perle("Galet de sable", "Galets", "#E9D8BE", 14, 160, { forme: "galet", motif: "mouchete", finition: "mat", couleur2: "#8A5332", couleur3: "#FFFFFF", longueurMm: 17, stock: 28 }),

  doree: perle("Petite dorée", "Métal", "#E2B23C", 5, 40, { finition: "metal", stock: 200 }),
  argentee: perle("Petite argentée", "Métal", "#D3D6DB", 5, 40, { finition: "metal", stock: 200 }),

  semoulerouge: perle("Semoule rouge", "Rocailles", "#E8321F", 4, 10, { forme: "rocaille", longueurMm: 3, stock: 600 }),
  semouleblanche: perle("Semoule blanche", "Rocailles", "#FFFFFF", 4, 10, { forme: "rocaille", longueurMm: 3, stock: 600 }),
  semoulebleue: perle("Semoule bleue", "Rocailles", "#3A3FA8", 4, 10, { forme: "rocaille", longueurMm: 3, stock: 600 }),

  etoile: perle("Étoile", "Petites formes", "#FFC21A", 15, 150, { forme: "etoile", finition: "satine", longueurMm: 13, stock: 25 }),
  coeur: perle("Petit cœur", "Petites formes", "#C8175A", 13, 150, { forme: "coeur", longueurMm: 13, stock: 25 }),

  grandcoeur: autre("pendentif", "Grand cœur", "coeur", "#C8175A", 30, 650, { finition: "brillant", stock: 6 }),
  medaille: autre("pendentif", "Médaille dorée", "medaille", "#E2B23C", 24, 720, { stock: 8 }),
  marguerite: autre("pendentif", "Marguerite", "fleur", "#FFFFFF", 30, 580, { finition: "satine", stock: 7 }),
  pluie: autre("pendentif", "Goutte de pluie", "goutte", "#1E8FB8", 30, 620, { finition: "verre", stock: 9 }),
  croissant: autre("pendentif", "Croissant de lune", "lune", "#D3D6DB", 27, 690, { stock: 5 }),

  cotonmure: autre("fil", "Coton ciré prune", "cordon", "#2B0F1E", 1.5, 220, { finition: "mat", longueurMm: 0, stock: 2400 }),
  cotonrouge: autre("fil", "Coton ciré rouge", "cordon", "#D42B1B", 1.5, 220, { finition: "mat", longueurMm: 0, stock: 1800 }),
  cotonecru: autre("fil", "Coton ciré écru", "cordon", "#E9DFCB", 1.5, 220, { finition: "mat", longueurMm: 0, stock: 1500 }),
  cable: autre("fil", "Câble acier", "cable", "#C9CCD2", 0.8, 180, { longueurMm: 0, stock: 3000 }),
  chainedoree: autre("fil", "Chaîne dorée", "chaine", "#E2B23C", 3, 900, { longueurMm: 0, stock: 900 }),
  chaineargent: autre("fil", "Chaîne argentée", "chaine", "#D3D6DB", 3, 900, { longueurMm: 0, stock: 700 }),

  mousqueton: autre("fermoir", "Mousqueton doré", "mousqueton", "#E2B23C", 12, 180, { stock: 40 }),
  mousquetonargent: autre("fermoir", "Mousqueton argenté", "mousqueton", "#D3D6DB", 12, 180, { stock: 40 }),
  toggle: autre("fermoir", "Barre et anneau", "toggle", "#E2B23C", 12, 260, { stock: 18 }),
  aimant: autre("fermoir", "Aimant, facile à fermer", "aimant", "#D3D6DB", 6, 320, { stock: 15 }),
} satisfies Record<string, Piece>;

export type CleFourniture = keyof typeof FOURNITURES;

export type CompositionCles = {
  longueurCm: number;
  fil: CleFourniture;
  fermoir: CleFourniture;
  perles: CleFourniture[];
  pendentif?: CleFourniture;
};

/** Répète la moitié gauche à droite, en miroir, autour d'une perle centrale. */
const miroir = (cote: CleFourniture[], ...centre: CleFourniture[]) => [...cote, ...centre, ...[...cote].reverse()];
const repeter = (n: number, ...motif: CleFourniture[]) => Array.from({ length: n }, () => motif).flat();

export type BijouExemple = {
  cle: string;
  nom: string;
  categorie: string;
  prixCents: number;
  stock: number;
  pieceUnique?: boolean;
  vedette?: boolean;
  description: string;
  matieres: string;
  poidsGrammes: number;
  composition: CompositionCles;
  /** Prises de vue : couleur du papier et réglages de l'appareil. */
  photos: { fond: string; vue: "plat" | "porte"; peau?: string; reglage?: { azimut?: number; hauteur?: number; distance?: number; cible?: [number, number, number] } }[];
};

export const CATEGORIES = ["Ras-de-cou", "Colliers", "Sautoirs"];

export const BIJOUX: BijouExemple[] = [
  {
    cle: "fraises-des-bois",
    nom: "Fraises des bois",
    categorie: "Colliers",
    prixCents: 3400,
    stock: 3,
    vedette: true,
    description: "Des perles rouges, une à pois au milieu, et de la nacre pour laisser respirer le tout. Il se porte aussi bien sur un t-shirt que sur une robe.",
    matieres: "Perles rouges brillantes, perles nacrées, une perle à pois, coton ciré prune, fermoir doré",
    poidsGrammes: 38,
    composition: { longueurCm: 45, fil: "cotonmure", fermoir: "mousqueton", perles: miroir(["mirabelle", "nacre", "fraise", "nacre"], "myrtille") },
    photos: [
      { fond: "#D3DC2B", vue: "plat", reglage: { distance: 25, cible: [0.6, 0, 5.6], azimut: 0.42, hauteur: 0.92 } },
      { fond: "#FFC21A", vue: "porte" },
    ],
  },
  {
    cle: "bonbon-anglais",
    nom: "Bonbon anglais",
    categorie: "Ras-de-cou",
    prixCents: 3900,
    stock: 1,
    pieceUnique: true,
    vedette: true,
    description: "Rayures, fleurs, pois\u00a0: toutes les perles qui d’habitude restent seules dans leur bocal, enfin réunies.",
    matieres: "Perles rayées, fleuries, à pois et mouchetées, câble acier, fermoir argenté",
    poidsGrammes: 52,
    composition: {
      longueurCm: 40,
      fil: "cable",
      fermoir: "mousquetonargent",
      perles: miroir(["semouleblanche", "caramel", "reglisse", "confetti", "guimauve", "semoulebleue", "myrtille"], "prefleuri"),
    },
    photos: [
      { fond: "#FFC9D9", vue: "plat", reglage: { distance: 24, cible: [-0.6, 0, 5], azimut: -0.38, hauteur: 0.98 } },
      { fond: "#6FB7DE", vue: "porte" },
    ],
  },
  {
    cle: "coeur-de-luingne",
    nom: "Gros cœur",
    categorie: "Colliers",
    prixCents: 2900,
    stock: 4,
    vedette: true,
    description: "Un cœur framboise sur une chaîne dorée. Le genre de collier qu’on offre sans se tromper.",
    matieres: "Pendentif cœur laqué, chaîne et fermoir dorés",
    poidsGrammes: 24,
    composition: { longueurCm: 50, fil: "chainedoree", fermoir: "mousqueton", perles: [], pendentif: "grandcoeur" },
    photos: [
      { fond: "#F7C9D6", vue: "porte" },
      { fond: "#E8321F", vue: "plat" },
    ],
  },
  {
    cle: "sautoir-rhubarbe",
    nom: "Sautoir rhubarbe",
    categorie: "Sautoirs",
    prixCents: 4800,
    stock: 2,
    vedette: true,
    description: "Long, léger, rose et vert. On le porte une fois, ou on le noue devant.",
    matieres: "Nacre rose, perles vertes satinées et marbrées, coton ciré écru, fermoir doré",
    poidsGrammes: 61,
    composition: { longueurCm: 80, fil: "cotonecru", fermoir: "mousqueton", perles: miroir(repeter(4, "pistache", "nacrose", "doree", "reineclaude", "doree", "nacrose"), "pistache") },
    photos: [
      { fond: "#C8175A", vue: "porte" },
      { fond: "#D3DC2B", vue: "plat", reglage: { distance: 40, cible: [2, 0, 7], azimut: 0.5, hauteur: 0.86 } },
    ],
  },
  {
    cle: "retour-de-plage",
    nom: "Retour de plage",
    categorie: "Colliers",
    prixCents: 3600,
    stock: 5,
    description: "Des galets couleur sable et menthe, du bois, et une goutte de verre bleu au milieu.",
    matieres: "Perles galets, perles de bois, pendentif en verre, coton ciré écru, fermoir argenté",
    poidsGrammes: 47,
    composition: { longueurCm: 50, fil: "cotonecru", fermoir: "mousquetonargent", perles: miroir(["copeau", "galetsable", "copeau", "galetmenthe", "copeau"]), pendentif: "pluie" },
    photos: [
      { fond: "#F3D9A4", vue: "plat", reglage: { distance: 27, cible: [0, 0, 7.4], azimut: -0.3, hauteur: 1.05 } },
      { fond: "#3FB8A6", vue: "porte" },
    ],
  },
  {
    cle: "premiere-communion",
    nom: "Dimanche",
    categorie: "Ras-de-cou",
    prixCents: 3200,
    stock: 6,
    description: "Tout en nacre, avec un grain doré entre chaque perle. Sage, mais pas trop.",
    matieres: "Perles nacrées, petites perles dorées, câble acier, fermoir doré",
    poidsGrammes: 41,
    composition: { longueurCm: 45, fil: "cable", fermoir: "mousqueton", perles: miroir(repeter(9, "nacre", "doree"), "nacrine") },
    photos: [
      { fond: "#3A3FA8", vue: "plat" },
      { fond: "#F7C9D6", vue: "porte" },
    ],
  },
  {
    cle: "gelee-de-groseille",
    nom: "Gelée de groseille",
    categorie: "Colliers",
    prixCents: 3700,
    stock: 0,
    pieceUnique: true,
    description: "Du verre taillé qui attrape la lumière, comme un pot de gelée devant la fenêtre.",
    matieres: "Perles de verre taillé, petites perles dorées, câble acier, fermoir doré",
    poidsGrammes: 44,
    composition: { longueurCm: 45, fil: "cable", fermoir: "mousqueton", perles: miroir(repeter(7, "grenadine", "doree", "grenadine")) },
    photos: [
      { fond: "#FFC21A", vue: "plat", reglage: { distance: 26, cible: [-1.5, 0, 4.4], azimut: -0.55, hauteur: 0.85 } },
      { fond: "#FFFFFF", vue: "porte" },
    ],
  },
  {
    cle: "sous-la-lune",
    nom: "Sous la lune",
    categorie: "Sautoirs",
    prixCents: 3300,
    stock: 3,
    description: "Une lune argentée sur sa chaîne, deux toupies violettes pour l’accompagner.",
    matieres: "Pendentif et chaîne argentés, perles de verre violettes, fermoir argenté",
    poidsGrammes: 27,
    composition: { longueurCm: 60, fil: "chaineargent", fermoir: "mousquetonargent", perles: ["violette", "argentee", "argentee", "violette"], pendentif: "croissant" },
    photos: [
      { fond: "#6B2A4C", vue: "plat", reglage: { distance: 30, cible: [0.8, 0, 9], azimut: 0.35, hauteur: 1 } },
      { fond: "#7A5BD0", vue: "porte" },
    ],
  },
];

/** Idées de départ dans l'atelier : on les ouvre, on change une perle, c'est le sien. */
export const MODELES: { nom: string; composition: CompositionCles }[] = [
  { nom: "Tarte aux fraises", composition: { longueurCm: 45, fil: "cotonrouge", fermoir: "mousqueton", perles: miroir(["nacre", "fraise", "nacre", "coeur", "nacre"], "fraise") } },
  { nom: "Bocal de bonbons", composition: { longueurCm: 45, fil: "cotonmure", fermoir: "mousqueton", perles: miroir(["mirabelle", "confetti", "ciel", "guimauve", "pistache"], "prefleuri") } },
  { nom: "Marguerite", composition: { longueurCm: 50, fil: "chainedoree", fermoir: "mousqueton", perles: ["mirabelle", "nacre", "nacre", "mirabelle"], pendentif: "marguerite" } },
  { nom: "Bord de mer", composition: { longueurCm: 50, fil: "cotonecru", fermoir: "mousquetonargent", perles: miroir(["semouleblanche", "galetsable", "semouleblanche", "galetmenthe", "semouleblanche"], "lagon") } },
];

/** Passe des clés lisibles aux identifiants de la base. */
export const enComposition = (c: CompositionCles, id: (cle: CleFourniture) => number): Composition => ({
  v: 1,
  longueurCm: c.longueurCm,
  filId: id(c.fil),
  fermoirId: id(c.fermoir),
  perles: c.perles.map(id),
  pendentifId: c.pendentif ? id(c.pendentif) : null,
});
