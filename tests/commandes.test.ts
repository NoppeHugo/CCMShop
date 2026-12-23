import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { bd, t } from "@/db";
import {
  annulerEnAttente,
  annulerVenteMarche,
  CommandeImpossible,
  commandesExpirees,
  creerCommande,
  effacerEssais,
  enregistrerRemboursement,
  listerCommandes,
  marquerExpediee,
  marquerLivree,
  marquerPayee,
  nombreEssais,
  schemaCommande,
  vendreAuMarche,
} from "@/metier/commandes";
import { enregistrerCreation } from "@/metier/creations";
import { panierPublic } from "@/metier/panier";
import { ecrireReglages } from "@/metier/reglages";
import { exporterCsv } from "@/metier/statistiques";
import { fixerStock } from "@/metier/stock";
import { composition, creerAtelier, creerBijou, demande } from "./fabrique";

const stockDe = (id: number) => bd().select().from(t.variantes).where(eq(t.variantes.id, id)).get()!.stock;
const fournitureDe = (id: number) => bd().select().from(t.fournitures).where(eq(t.fournitures.id, id)).get()!.stock;
const unBijou = (varianteId: number, quantite = 1) => [{ genre: "bijou" as const, varianteId, quantite }];

function campagne(valeurs: Partial<typeof t.campagnes.$inferInsert> = {}) {
  return bd().insert(t.campagnes).values({ nom: "Noël", code: "NOEL20", slug: "noel", valeur: 20, ...valeurs }).returning().get();
}

describe("commande", () => {
  it("réserve le stock tout de suite et ne prend un numéro qu'au paiement", () => {
    const { variante } = creerBijou({ stock: 3 });
    const c = creerCommande(demande({ articles: unBijou(variante.id, 2) }));
    expect(c.numero).toBeNull();
    expect(c.statut).toBe("en_attente");
    expect(c.totalCents).toBe(7000); // 70 € : livraison offerte
    expect(stockDe(variante.id)).toBe(1);

    const paye = marquerPayee(c.id, { stripePaiement: "pi_1" })!;
    expect(paye.nouvelle).toBe(true);
    expect(paye.commande.numero).toBe(1001);
    expect(paye.commande.factures).toHaveLength(1);
    expect(paye.commande.factures[0]!.numero).toMatch(/^\d{4}-0001$/);
  });

  it("ne compte un paiement qu'une fois, même annoncé deux fois", () => {
    const { variante } = creerBijou();
    const c = creerCommande(demande({ articles: unBijou(variante.id) }));
    marquerPayee(c.id);
    const encore = marquerPayee(c.id)!;
    expect(encore.nouvelle).toBe(false);
    expect(encore.commande.factures).toHaveLength(1);
    expect(stockDe(variante.id)).toBe(2);
  });

  it("numérote sans trou, même si un panier est abandonné au milieu", () => {
    const { variante } = creerBijou({ stock: 5 });
    const [a, b, c] = [1, 2, 3].map(() => creerCommande(demande({ articles: unBijou(variante.id) })));
    marquerPayee(a!.id);
    annulerEnAttente(b!.id);
    const paye = marquerPayee(c!.id)!;
    expect(paye.commande.numero).toBe(1002);
    expect(paye.commande.factures[0]!.rang).toBe(2);
  });

  it("refuse la dernière pièce au deuxième acheteur", () => {
    const { variante } = creerBijou({ stock: 1 });
    creerCommande(demande({ articles: unBijou(variante.id) }));
    expect(() => creerCommande(demande({ articles: unBijou(variante.id) }))).toThrow(CommandeImpossible);
    expect(bd().select().from(t.commandes).all()).toHaveLength(1);
  });

  it("rend le stock d'un paiement abandonné", () => {
    const { variante } = creerBijou({ stock: 1 });
    const c = creerCommande(demande({ articles: unBijou(variante.id) }));
    expect(commandesExpirees(new Date(Date.now() + 41 * 60_000)).map((x) => x.id)).toEqual([c.id]);
    expect(commandesExpirees()).toHaveLength(0);
    expect(annulerEnAttente(c.id)).toBe(true);
    expect(annulerEnAttente(c.id)).toBe(false);
    expect(stockDe(variante.id)).toBe(1);
  });

  it("accepte un paiement arrivé trop tard et prévient si la pièce est partie", () => {
    const { variante } = creerBijou({ stock: 1 });
    const lente = creerCommande(demande({ articles: unBijou(variante.id) }));
    annulerEnAttente(lente.id);
    const rapide = creerCommande(demande({ articles: unBijou(variante.id) }));
    marquerPayee(rapide.id);
    const { commande, nouvelle } = marquerPayee(lente.id)!;
    expect(nouvelle).toBe(true);
    expect(commande.statut).toBe("payee");
    expect(commande.noteInterne).toContain("vérifier le stock");
    expect(stockDe(variante.id)).toBe(0);
  });

  it("ne vend pas un brouillon ni un prix inventé par le navigateur", () => {
    const brouillon = bd().insert(t.bijoux).values({ nom: "Secret", slug: "secret", prixCents: 100, statut: "brouillon" }).returning().get();
    const v = bd().insert(t.variantes).values({ bijouId: brouillon.id, stock: 5 }).returning().get();
    expect(() => creerCommande(demande({ articles: unBijou(v.id) }))).toThrow(CommandeImpossible);
  });

  it("montre un article effacé de la boutique, pour qu'on puisse l'enlever du panier", () => {
    const { variante } = creerBijou();
    const articles = [...unBijou(variante.id), ...unBijou(9999), { genre: "creation" as const, jeton: "jeton-disparu", quantite: 1 as const }];
    const p = panierPublic(articles);
    expect(p.achetable).toBe(false);
    expect(p.lignes.map((l) => [l.cle, l.max, l.probleme !== null])).toEqual([
      [`v${variante.id}`, 3, false],
      ["v9999", 0, true],
      ["cjeton-disparu", 0, true],
    ]);
    expect(p.total.sousTotalCents).toBe(3500);
    expect(() => creerCommande(demande({ articles }))).toThrow(/plus à vendre/);
  });

  it("refuse un pays qui n'est pas livré et une boutique fermée", () => {
    const { variante } = creerBijou();
    const loin = { rue: "Kalverstraat", numero: "1", codePostal: "1012", ville: "Amsterdam", pays: "NL" as const };
    expect(() => creerCommande(demande({ articles: unBijou(variante.id), adresse: loin }))).toThrow(/pays/);
    ecrireReglages("boutique", { ouverte: false });
    expect(() => creerCommande(demande({ articles: unBijou(variante.id) }))).toThrow(/fermée/);
  });

  it("suit le chemin préparée, expédiée, livrée, sans retour en arrière caché", () => {
    const { variante } = creerBijou();
    const c = creerCommande(demande({ articles: unBijou(variante.id) }));
    expect(marquerExpediee(c.id)).toBeNull(); // pas payée
    marquerPayee(c.id);
    expect(listerCommandes("a_preparer")).toHaveLength(1);
    expect(marquerExpediee(c.id, { transporteur: "bpost", numeroSuivi: "3232" })).toMatchObject({ statut: "expediee", numeroSuivi: "3232" });
    expect(listerCommandes("a_preparer")).toHaveLength(0);
    expect(marquerLivree(c.id)?.statut).toBe("livree");
  });

  it("vérifie l'adresse selon le pays", () => {
    const base = { ...demande({ articles: unBijou(1) }) };
    expect(schemaCommande.safeParse(base).success).toBe(true);
    expect(schemaCommande.safeParse({ ...base, adresse: { ...base.adresse!, codePostal: "59200" } }).success).toBe(false);
    expect(schemaCommande.safeParse({ ...base, adresse: null }).success).toBe(false);
    expect(schemaCommande.safeParse({ ...base, adresse: null, mode: "retrait" }).success).toBe(true);
    expect(schemaCommande.safeParse({ ...base, mode: "relais" }).success).toBe(false);
    expect(schemaCommande.safeParse({ ...base, conditions: false }).success).toBe(false);
  });
});

describe("codes promo", () => {
  it("enlève 20 % une seule fois par client", () => {
    campagne();
    const { variante } = creerBijou({ stock: 5 });
    const articles = unBijou(variante.id);
    const c = creerCommande(demande({ articles, code: " noel20 " }));
    expect(c).toMatchObject({ remiseCents: 700, livraisonCents: 590, totalCents: 3390, code: "NOEL20" });
    marquerPayee(c.id);
    // Le champ en cause : la page propose de continuer sans le code.
    expect(() => creerCommande(demande({ articles, code: "NOEL20" }))).toThrow(expect.objectContaining({ champs: { code: "Vous avez déjà profité de ce code." } }));
    expect(creerCommande(demande({ articles, code: "NOEL20", email: "autre@exemple.be" })).remiseCents).toBe(700);
  });

  it("explique pourquoi un code ne marche pas sans bloquer le panier", () => {
    campagne({ finLe: new Date("2020-01-01") });
    const { variante } = creerBijou();
    const p = panierPublic(unBijou(variante.id), { code: "NOEL20" });
    expect(p.code).toMatchObject({ ok: false });
    expect(p.total.remiseCents).toBe(0);
    expect(p.achetable).toBe(true);
  });

  it("s'arrête au nombre d'utilisations prévu", () => {
    campagne({ maxUtilisations: 1, unParClient: false });
    const { variante } = creerBijou({ stock: 5 });
    creerCommande(demande({ articles: unBijou(variante.id), code: "NOEL20" }));
    expect(() => creerCommande(demande({ articles: unBijou(variante.id), code: "NOEL20", email: "b@exemple.be" }))).toThrow(/déjà été utilisé/);
  });
});

describe("collier composé", () => {
  it("réserve chaque perle, le fil et le fermoir, puis les rend", () => {
    const a = creerAtelier();
    const r = enregistrerCreation(composition(a));
    if (!r.ok) throw new Error(r.raison);
    // 900 + 135 + 150 + 3 × 60 + 90 = 1455, arrondi à 1460
    expect(r.creation.prixCents).toBe(1460);
    const c = creerCommande(demande({ articles: [{ genre: "creation", jeton: r.creation.jeton, quantite: 1 }] }));
    expect(fournitureDe(a.rouge.id)).toBe(47);
    expect(fournitureDe(a.nacre.id)).toBe(4);
    expect(fournitureDe(a.fil.id)).toBe(200 - 53);
    expect(fournitureDe(a.fermoir.id)).toBe(3);
    expect(c.lignes[0]!.details).toMatchObject({
      fil: "Coton ciré",
      suite: [
        { nom: "Rouge fraise", nombre: 2 },
        { nom: "Nacre", nombre: 1 },
        { nom: "Rouge fraise", nombre: 1 },
      ],
    });
    annulerEnAttente(c.id);
    expect(fournitureDe(a.rouge.id)).toBe(50);
    expect(fournitureDe(a.fil.id)).toBe(200);
  });

  it("refuse ce qu'on ne peut pas monter", () => {
    const a = creerAtelier();
    const essai = (v: Parameters<typeof composition>[1]) => enregistrerCreation(composition(a, v));
    expect(essai({ perles: Array(6).fill(a.nacre.id) })).toMatchObject({ ok: false, raison: expect.stringContaining("reste que 5") });
    expect(essai({ longueurCm: 40, perles: Array(38).fill(a.rouge.id) })).toMatchObject({ ok: false, raison: expect.stringContaining("trop de perles") });
    expect(essai({ longueurCm: 47 })).toMatchObject({ ok: false });
    expect(essai({ fermoirId: a.fil.id })).toMatchObject({ ok: false });
    expect(essai({ perles: [] })).toMatchObject({ ok: false });
    expect(essai({ perles: [], pendentifId: a.coeur.id })).toMatchObject({ ok: true });
    expect(essai({ pendentifId: a.rouge.id })).toMatchObject({ ok: false });
  });

  it("suit deux colliers dans la même commande", () => {
    const a = creerAtelier();
    const jetons = [1, 2].map(() => {
      const r = enregistrerCreation(composition(a, { perles: Array(3).fill(a.nacre.id) }));
      if (!r.ok) throw new Error(r.raison);
      return { genre: "creation" as const, jeton: r.creation.jeton, quantite: 1 as const };
    });
    // Séparément, chacun est possible ; ensemble, il manque une perle.
    expect(() => creerCommande(demande({ articles: jetons }))).toThrow(CommandeImpossible);
    expect(fournitureDe(a.nacre.id)).toBe(5);
    expect(creerCommande(demande({ articles: [jetons[0]!] })).lignes).toHaveLength(1);
  });
});

describe("remboursement", () => {
  it("émet une note de crédit et garde la facture intacte", () => {
    const { variante } = creerBijou({ stock: 1 });
    const c = creerCommande(demande({ articles: unBijou(variante.id) }));
    marquerPayee(c.id);
    const partiel = enregistrerRemboursement(c.id, 1000, { motif: "Geste" })!;
    expect(partiel.commande).toMatchObject({ statut: "payee", rembourseCents: 1000 });
    expect(partiel.note!.numero).toMatch(/^NC-\d{4}-0001$/);
    expect(partiel.note!.donnees).toMatchObject({ totalCents: -1000, corrige: expect.stringMatching(/-0001$/) });
    const reste = enregistrerRemboursement(c.id, 999_999, { remettreEnStock: true })!;
    expect(reste.commande).toMatchObject({ statut: "remboursee", rembourseCents: 4090 });
    expect(reste.commande.factures[0]!.donnees.totalCents).toBe(4090);
    expect(stockDe(variante.id)).toBe(1);
    expect(enregistrerRemboursement(c.id, 100)).toBeNull();
  });
});

describe("commandes d'essai", () => {
  const essayer = (articles: Parameters<typeof demande>[0]["articles"]) => creerCommande(demande({ articles }), { paiement: "demonstration" });

  it("ont leur propre suite : la première vraie facture porte le numéro 0001", () => {
    const { variante } = creerBijou({ stock: 9 });
    const essai = marquerPayee(essayer(unBijou(variante.id)).id)!.commande;
    expect(essai.factures[0]!.numero).toBe("ESSAI-0001");
    expect(enregistrerRemboursement(essai.id, 500)!.note!.numero).toBe("NC-ESSAI-0001");

    const vraie = marquerPayee(creerCommande(demande({ articles: unBijou(variante.id) })).id)!.commande;
    expect(vraie.factures[0]!.numero).toMatch(/^20\d\d-0001$/);
    expect(marquerPayee(essayer(unBijou(variante.id)).id)!.commande.factures[0]!.numero).toBe("ESSAI-0002");

    const csv = exporterCsv("2000-01-01", "2099-12-31");
    expect(csv).toContain(vraie.factures[0]!.numero);
    expect(csv).not.toContain("ESSAI");
  });

  it("s'effacent d'un geste, rendent leurs pièces et laissent les vraies ventes", () => {
    const a = creerAtelier();
    const { variante } = creerBijou({ stock: 9 });
    const collier = enregistrerCreation(composition(a));
    if (!collier.ok) throw new Error(collier.raison);
    marquerPayee(essayer([...unBijou(variante.id, 2), { genre: "creation", jeton: collier.creation.jeton, quantite: 1 }]).id);
    annulerEnAttente(essayer(unBijou(variante.id)).id);
    essayer(unBijou(variante.id));
    const rendue = marquerPayee(essayer(unBijou(variante.id)).id)!.commande;
    enregistrerRemboursement(rendue.id, 999_999, { remettreEnStock: true });
    const vraie = marquerPayee(creerCommande(demande({ articles: unBijou(variante.id) })).id)!.commande;
    const auMarche = vendreAuMarche({ articles: [{ varianteId: variante.id, quantite: 1 }], libres: [], paiement: "especes", remiseCents: 0 });
    expect(nombreEssais()).toBe(2);
    expect(stockDe(variante.id)).toBe(4);
    expect(fournitureDe(a.rouge.id)).toBe(47);

    expect(effacerEssais()).toHaveLength(4);
    expect(nombreEssais()).toBe(0);
    expect(stockDe(variante.id)).toBe(7);
    expect(fournitureDe(a.rouge.id)).toBe(50);
    expect(fournitureDe(a.fermoir.id)).toBe(4);
    expect(bd().select().from(t.commandes).all().map((c) => c.id)).toEqual([vraie.id, auMarche.id]);
    expect(bd().select().from(t.factures).all().map((f) => f.commandeId)).toEqual([vraie.id]);
    expect(effacerEssais()).toHaveLength(0);
    expect(stockDe(variante.id)).toBe(7);
  });

  it("ne touchent pas à une pièce recomptée depuis", () => {
    const { variante } = creerBijou({ stock: 5 });
    marquerPayee(essayer(unBijou(variante.id)).id);
    fixerStock(bd(), { varianteId: variante.id }, 5);
    effacerEssais();
    expect(stockDe(variante.id)).toBe(5);
  });
});

describe("vente au marché", () => {
  it("descend le stock, sans facture ni livraison", () => {
    const { variante } = creerBijou({ stock: 2 });
    const c = vendreAuMarche({ articles: [{ varianteId: variante.id, quantite: 1 }], libres: [{ nom: "Bracelet", prixCents: 1200 }], paiement: "especes", remiseCents: 200 });
    expect(c).toMatchObject({ canal: "marche", statut: "livree", totalCents: 4500, numero: 1001 });
    expect(c.factures).toHaveLength(0);
    expect(stockDe(variante.id)).toBe(1);
    expect(annulerVenteMarche(c.id)).toBe(true);
    expect(stockDe(variante.id)).toBe(2);
    expect(annulerVenteMarche(c.id)).toBe(false);
  });

  it("garde la vente même si le stock était faux, et l'annule sans rien inventer", () => {
    const { variante } = creerBijou({ stock: 1 });
    const c = vendreAuMarche({ articles: [{ varianteId: variante.id, quantite: 2 }], libres: [], paiement: "especes", remiseCents: 0 });
    expect(c.totalCents).toBe(7000);
    expect(stockDe(variante.id)).toBe(0);
    annulerVenteMarche(c.id);
    expect(stockDe(variante.id)).toBe(1);
  });

  it("ne compte qu'une fois une vente renvoyée après une coupure", () => {
    const { variante } = creerBijou({ stock: 3 });
    const hier = Date.now() - 86_400_000;
    const vente = { articles: [{ varianteId: variante.id, quantite: 1 }], libres: [], paiement: "carte" as const, remiseCents: 0, cle: "0b8f1d7e-3f3a-4c63-9a53-0d2b8f6f1a11", faiteLe: hier };
    const [a, b] = [vendreAuMarche(vente), vendreAuMarche(vente)];
    expect(b.id).toBe(a.id);
    expect(a.payeeLe!.getTime()).toBe(Math.floor(hier / 1000) * 1000);
    expect(stockDe(variante.id)).toBe(2);
  });

  it("garde le prix encaissé et le nom du bijou, même si la fiche a changé depuis", () => {
    const { variante } = creerBijou({ stock: 3 });
    const c = vendreAuMarche({
      articles: [
        { varianteId: variante.id, quantite: 2, prixCents: 3000 },
        { varianteId: 999_999, quantite: 1, prixCents: 1500, nom: "Coquelicot, Rouge" },
      ],
      libres: [],
      paiement: "especes",
      remiseCents: 500,
    });
    expect(c.totalCents).toBe(7000);
    expect(c.lignes[1]).toMatchObject({ genre: "libre", varianteId: null, nom: "Coquelicot, Rouge", prixCents: 1500 });
    expect(stockDe(variante.id)).toBe(1);
  });

  it("refuse une vente vide", () => {
    expect(() => vendreAuMarche({ articles: [], libres: [], paiement: "especes", remiseCents: 0 })).toThrow(/encaisser/);
  });
});
