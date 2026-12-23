import { describe, expect, it } from "vitest";
import { tirerCle } from "@/outils/cle";
import { dateHeureComplete, dateLongue, decalerJour, enFrancais, finDuJour, jourAnnuel, jourCivil, minuit, nommer, periode, pluriel, prix, quantiteDe } from "@/outils/format";
import { decrireConditions, decrireRemise } from "@/outils/offre";
import { z } from "@/outils/zod";

describe("dates, à Bruxelles", () => {
  it("lit un jour civil et un instant complet", () => {
    expect(dateLongue("2027-01-31")).toBe("31 janvier 2027");
    expect(dateLongue("2027-01-31T22:59:59.000Z")).toBe("31 janvier 2027");
    expect(dateLongue(new Date("2027-01-31T23:30:00Z"))).toBe("1er février 2027");
  });

  it("écrit « 1er » mais laisse les autres jours tranquilles", () => {
    expect(dateLongue("2027-03-01")).toBe("1er mars 2027");
    expect(dateLongue("2027-03-11")).toBe("11 mars 2027");
    expect(periode("2026-12-01", "2026-12-24")).toBe("du 1er au 24 décembre 2026");
    expect(periode("2026-12-19", "2027-01-01")).toBe("du 19 décembre 2026 au 1er janvier 2027");
    expect(periode("2026-12-05", "2026-12-05")).toBe("5 décembre 2026");
  });

  it("écrit l'heure de Bruxelles et une date sans année", () => {
    expect(dateHeureComplete(new Date("2026-12-22T22:57:00Z"))).toBe("22 décembre 2026 à 23:57");
    expect(jourAnnuel(1, 3)).toBe("1er mars");
    expect(jourAnnuel(29, 2)).toBe("29 février");
  });

  it("place minuit et la fin du jour en hiver, en été et les jours de changement d'heure", () => {
    expect(minuit("2027-01-15").toISOString()).toBe("2027-01-14T23:00:00.000Z");
    expect(minuit("2027-07-15").toISOString()).toBe("2027-07-14T22:00:00.000Z");
    // Passage à l'heure d'été le 28 mars 2027, à l'heure d'hiver le 31 octobre.
    expect(minuit("2027-03-28").toISOString()).toBe("2027-03-27T23:00:00.000Z");
    expect(finDuJour("2027-03-28").toISOString()).toBe("2027-03-28T21:59:59.000Z");
    expect(minuit("2027-10-31").toISOString()).toBe("2027-10-30T22:00:00.000Z");
    expect(finDuJour("2027-10-31").toISOString()).toBe("2027-10-31T22:59:59.000Z");
    for (const jour of ["2027-01-15", "2027-07-15", "2027-03-28", "2027-10-31"]) {
      expect(jourCivil(minuit(jour))).toBe(jour);
      expect(jourCivil(finDuJour(jour))).toBe(jour);
    }
  });

  it("décale un jour par-dessus un mois et une année", () => {
    expect(decalerJour("2026-12-31", 1)).toBe("2027-01-01");
    expect(decalerJour("2028-03-01", -1)).toBe("2028-02-29");
  });
});

describe("textes", () => {
  it("garde ensemble ce qui ne se coupe pas", () => {
    expect(enFrancais("Ouvert de 9 h à 17 h !")).toBe("Ouvert de 9\u00a0h à 17\u00a0h\u00a0!");
    expect(enFrancais("Il dit « oui » : 45 cm")).toBe("Il dit «\u00a0oui\u00a0»\u00a0: 45\u00a0cm");
    expect(enFrancais("3 hibiscus, 2 mètres et https://a.be")).toBe("3 hibiscus, 2 mètres et https://a.be");
    expect(enFrancais("L'atelier d'Anne, c'est 'ici'")).toBe("L’atelier d’Anne, c’est 'ici'");
  });

  it("compte les articles d'un seul tenant", () => {
    expect(quantiteDe(1, "Nacre")).toBe("1\u00a0×\u00a0Nacre");
    expect(nommer(2, "Nacre")).toBe("2\u00a0×\u00a0Nacre");
    expect(nommer(1, "Nacre")).toBe("Nacre");
  });

  it("accorde et écrit les prix", () => {
    expect(pluriel(1, "perle")).toBe("1\u00a0perle");
    expect(pluriel(0, "perle")).toBe("0\u00a0perle");
    expect(pluriel(2, "bijou", "bijoux")).toBe("2\u00a0bijoux");
    expect(prix(3450)).toBe("34,50\u00a0€");
    expect(prix(3000)).toBe("30\u00a0€");
  });

  it("décrit une réduction et ses conditions", () => {
    expect(decrireRemise({ genre: "pourcentage", valeur: 20 })).toBe("20\u00a0% offerts");
    expect(decrireRemise({ genre: "livraison", valeur: 0 })).toBe("Livraison offerte");
    expect(decrireConditions({ unParClient: true, finLe: new Date("2027-01-31T22:59:59Z"), minimumCents: 3000 })).toBe("Une fois par personne, jusqu’au 31 janvier 2027, dès 30\u00a0€ d’achat.");
    expect(decrireConditions({ unParClient: true, finLe: "2027-01-31T22:59:59.000Z", minimumCents: 0 })).toBe("Une fois par personne, jusqu’au 31 janvier 2027.");
    expect(decrireConditions({ unParClient: false, finLe: null, minimumCents: 0 })).toBe("");
  });
});

describe("contrôles des formulaires", () => {
  const dire = (schema: z.ZodType, valeur: unknown) => schema.safeParse(valeur).error?.issues[0]?.message;

  it("répondent en français, même quand aucune phrase n'est prévue", () => {
    expect(dire(z.string().min(1), "")).toBe("À remplir.");
    expect(dire(z.object({ nom: z.string() }), {})).toBe("À remplir.");
    expect(dire(z.string().max(3), "abcd")).toBe("3 signes au maximum.");
    expect(dire(z.number().max(5), 9)).toBe("Pas plus de 5.");
    expect(dire(z.number(), "neuf")).toBe("Cette valeur ne convient pas.");
    expect(dire(z.string().min(1, "Votre nom"), "")).toBe("Votre nom");
  });
});

describe("numéro tiré par le téléphone", () => {
  it("a la forme que la caisse envoie au serveur, et ne sort jamais deux fois", () => {
    const cles = Array.from({ length: 500 }, tirerCle);
    expect(cles.every((c) => z.uuid().safeParse(c).success)).toBe(true);
    expect(new Set(cles).size).toBe(500);
  });
});
