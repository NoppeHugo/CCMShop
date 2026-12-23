import { bd, t } from "@/db";
import type { DemandeCommande } from "@/metier/commandes";
import type { Composition } from "@/outils/types";

/** Petites fabriques : chaque test ne dit que ce qui compte pour lui. */

export function creerBijou({ nom = "Collier Soleil", prixCents = 3500, stock = 3, statut = "en_ligne" as const, ...reste }: Partial<typeof t.bijoux.$inferInsert> & { stock?: number } = {}) {
  const bijou = bd()
    .insert(t.bijoux)
    .values({ nom, slug: `bijou-${Math.random().toString(36).slice(2)}`, prixCents, statut, publieLe: new Date(), ...reste })
    .returning()
    .get();
  const variante = bd().insert(t.variantes).values({ bijouId: bijou.id, stock }).returning().get();
  return { bijou, variante };
}

export function creerAtelier() {
  const ajouter = (v: typeof t.fournitures.$inferInsert) => bd().insert(t.fournitures).values(v).returning().get();
  return {
    rouge: ajouter({ type: "perle", nom: "Rouge fraise", forme: "ronde", tailleMm: 10, longueurMm: 10, prixCents: 60, stock: 50 }),
    nacre: ajouter({ type: "perle", nom: "Nacre", forme: "olive", tailleMm: 8, longueurMm: 12, prixCents: 90, stock: 5 }),
    fil: ajouter({ type: "fil", nom: "Coton ciré", forme: "cordon", tailleMm: 1, longueurMm: 0, prixCents: 300, stock: 200 }),
    fermoir: ajouter({ type: "fermoir", nom: "Mousqueton", forme: "mousqueton", finition: "metal", prixCents: 150, stock: 4 }),
    coeur: ajouter({ type: "pendentif", nom: "Cœur", forme: "coeur", tailleMm: 22, longueurMm: 6, prixCents: 500, stock: 1 }),
  };
}

export const composition = (a: ReturnType<typeof creerAtelier>, valeurs: Partial<Composition> = {}): Composition => ({
  v: 1,
  longueurCm: 45,
  filId: a.fil.id,
  fermoirId: a.fermoir.id,
  perles: [a.rouge.id, a.rouge.id, a.nacre.id, a.rouge.id],
  pendentifId: null,
  ...valeurs,
});

export const demande = (valeurs: Partial<DemandeCommande> & Pick<DemandeCommande, "articles">): DemandeCommande => ({
  prenom: "Aline",
  nom: "Dupont",
  email: "aline@exemple.be",
  telephone: "",
  mode: "domicile",
  adresse: { rue: "Rue du Test", numero: "12", codePostal: "7700", ville: "Mouscron", pays: "BE" },
  relais: null,
  emballage: false,
  messageCadeau: "",
  note: "",
  conditions: true,
  nouvelles: false,
  ...valeurs,
});
