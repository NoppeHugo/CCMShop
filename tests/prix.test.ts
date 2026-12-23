import { describe, expect, it } from "vitest";
import { calculerTotal, montantRemise, prixCreation, tvaComprise } from "@/metier/prix";
import { lirePrix, prix, slugifier } from "@/outils/format";

const vingt = { genre: "pourcentage", valeur: 20, minimumCents: 0 } as const;

describe("TVA", () => {
  it("se calcule à l'intérieur du prix", () => {
    expect(tvaComprise(12100, 2100)).toBe(2100);
    expect(tvaComprise(3500, 2100)).toBe(607);
    expect(tvaComprise(3500, 0)).toBe(0);
  });
});

describe("remises", () => {
  it("applique un pourcentage arrondi au centime", () => {
    expect(montantRemise(3333, vingt)).toBe(667);
  });
  it("ne descend jamais sous zéro", () => {
    expect(montantRemise(300, { genre: "montant", valeur: 500, minimumCents: 0 })).toBe(300);
  });
  it("attend le minimum d'achat", () => {
    expect(montantRemise(2999, { ...vingt, minimumCents: 3000 })).toBe(0);
    expect(montantRemise(3000, { ...vingt, minimumCents: 3000 })).toBe(600);
  });
});

describe("total", () => {
  const port = { cents: 590, offertDesCents: 6000 };

  it("ajoute la livraison et l'emballage", () => {
    const total = calculerTotal({ lignes: [{ prixCents: 3500, quantite: 1 }], port, emballageCents: 250, tauxTva: 2100 });
    expect(total).toMatchObject({ sousTotalCents: 3500, livraisonCents: 590, emballageCents: 250, totalCents: 4340, manqueLivraisonCents: 2500 });
    expect(total.tvaCents).toBe(tvaComprise(4340, 2100));
  });

  it("offre la livraison sur le montant après remise", () => {
    const lignes = [{ prixCents: 3500, quantite: 2 }];
    expect(calculerTotal({ lignes, port, tauxTva: 2100 })).toMatchObject({ livraisonCents: 0, manqueLivraisonCents: 0 });
    expect(calculerTotal({ lignes, port, remise: vingt, tauxTva: 2100 })).toMatchObject({
      remiseCents: 1400,
      livraisonCents: 590,
      manqueLivraisonCents: 400,
    });
  });

  it("offre la livraison par code sans toucher au prix des bijoux", () => {
    const total = calculerTotal({
      lignes: [{ prixCents: 2000, quantite: 1 }],
      port,
      remise: { genre: "livraison", valeur: 0, minimumCents: 1500 },
      tauxTva: 2100,
    });
    expect(total).toMatchObject({ remiseCents: 0, livraisonCents: 0, totalCents: 2000 });
  });

  it("ne parle pas de livraison offerte quand elle ne l'est jamais", () => {
    const total = calculerTotal({ lignes: [{ prixCents: 2000, quantite: 1 }], port: { cents: 590, offertDesCents: 0 }, tauxTva: 2100 });
    expect(total.manqueLivraisonCents).toBeNull();
  });
});

describe("collier composé", () => {
  it("additionne tout et arrondit aux dix centimes", () => {
    // 900 + 3 €/m × 45 cm (135) + 150 + 4 × 63 = 1437
    expect(prixCreation({ mainOeuvreCents: 900, filCentsParMetre: 300, longueurCm: 45, piecesCents: [150, 63, 63, 63, 63] })).toBe(1440);
  });
});

describe("écriture", () => {
  it("lit les montants comme on les tape", () => {
    expect(lirePrix("34,50 €")).toBe(3450);
    expect(lirePrix("34.5")).toBe(3450);
    expect(lirePrix("34")).toBe(3400);
    expect(lirePrix("trente")).toBeNull();
    expect(lirePrix("-5")).toBeNull();
  });
  it("écrit les prix à la belge", () => {
    expect(prix(3450)).toBe("34,50\u00a0€");
    expect(prix(3000)).toBe("30\u00a0€");
  });
  it("fabrique des adresses web propres", () => {
    expect(slugifier("Collier « Cœur d'été » n° 3")).toBe("collier-coeur-d-ete-n-3");
    expect(slugifier("!!!")).toBe("bijou");
  });
});
