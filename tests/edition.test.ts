import { describe, expect, it } from "vitest";
import {
  ajouter,
  basculerMiroir,
  changerLongueur,
  choisirPendentif,
  commencer,
  contexte,
  deplacer,
  dupliquer,
  empechement,
  enComposition,
  enlever,
  estSymetrique,
  melanger,
  remplacer,
  repeter,
  surprise,
  type Edition,
} from "@/atelier3d/edition";
import { hasard } from "@/atelier3d/dessin";
import { problemeComposition, type Atelier, type Fourniture } from "@/metier/composition";

const piece = (id: number, type: Fourniture["type"], v: Partial<Fourniture> = {}): Fourniture => ({
  id,
  type,
  nom: `Pièce ${id}`,
  famille: "",
  forme: "ronde",
  finition: "brillant",
  motif: "uni",
  couleur1: "#c8175a",
  couleur2: "#ffffff",
  couleur3: "#ffffff",
  tailleMm: 10,
  longueurMm: type === "fil" ? 0 : 10,
  prixCents: 100,
  stock: 1000,
  photo: null,
  ...v,
});

const atelier: Atelier = {
  longueurs: [40, 45, 60],
  mainOeuvreCents: 900,
  fournitures: [
    piece(1, "perle"),
    piece(2, "perle", { couleur1: "#ffc21a", stock: 5 }),
    piece(3, "perle", { couleur1: "#3a3fa8", stock: 1 }),
    piece(4, "perle", { longueurMm: 4, tailleMm: 4, couleur1: "#ffffff" }),
    piece(5, "perle", { stock: 0 }),
    piece(10, "fil"),
    piece(11, "fermoir", { longueurMm: 5 }),
    piece(12, "pendentif"),
  ],
};
const ctx = contexte(atelier);
const depuis = (perles: number[], v: Partial<Edition> = {}): Edition => ({ ...commencer({ perles }, ctx), ...v });
const rang = (e: Edition | null) => e?.rang.map((p) => p.id);

describe("atelier : enfiler", () => {
  it("commence avec un fil, un fermoir et le miroir", () => {
    const e = commencer(null, ctx);
    expect(e).toMatchObject({ rang: [], longueurCm: 45, filId: 10, fermoirId: 11, pendentifId: null, miroir: true });
  });

  it("pose la première au milieu, puis des deux côtés", () => {
    let e = ajouter(commencer(null, ctx), ctx, 1)!;
    e = ajouter(e, ctx, 2)!;
    expect(rang(e)).toEqual([2, 1, 2]);
    expect(new Set(e.rang.map((p) => p.cle)).size).toBe(3);
  });

  it("sans miroir, enfile au bout", () => {
    const e = depuis([1], { miroir: false });
    expect(rang(ajouter(e, ctx, 2))).toEqual([1, 2]);
  });

  it("explique ce qui empêche", () => {
    const e = depuis([1]);
    expect(empechement(e, ctx, 1, null)).toBeNull();
    expect(empechement(e, ctx, 3, null)).toMatch(/Coupez le miroir/);
    expect(empechement(e, ctx, 3, 0)).toBeNull();
    expect(empechement(e, ctx, 5, null)).toMatch(/Plus en stock/);
    expect(empechement(depuis([3], { miroir: false }), ctx, 3, null)).toMatch(/déjà pris/);
    expect(empechement(depuis(Array(42).fill(1)), ctx, 1, null)).toMatch(/fil est plein/);
  });

  it("ignore les perles inconnues et rogne ce qui dépasse", () => {
    expect(rang(depuis([1, 999, 11, 1]))).toEqual([1, 1]);
    expect(depuis(Array(300).fill(1)).rang.length).toBe(42);
    expect(rang(depuis([2, 2, 2, 2, 2, 2, 2]))).toEqual([2, 2, 2, 2, 2]);
  });
});

describe("atelier : retoucher", () => {
  it("agit des deux côtés en miroir", () => {
    const e = depuis([1, 4, 1, 4, 1]);
    expect(e.miroir).toBe(true);
    expect(rang(remplacer(e, ctx, 0, 2))).toEqual([2, 4, 1, 4, 2]);
    expect(rang(enlever(e, 1))).toEqual([1, 1, 1]);
    expect(rang(enlever(e, 2))).toEqual([1, 4, 4, 1]);
    expect(rang(dupliquer(e, ctx, 1))).toEqual([1, 4, 4, 1, 4, 4, 1]);
    expect(rang(dupliquer(e, ctx, 2))).toEqual([1, 4, 1, 1, 4, 1]);
    expect(rang(deplacer(e, 0, 1))).toEqual([4, 1, 1, 1, 4]);
    expect(deplacer(e, 1, 1)).toBeNull();
    expect(deplacer(e, 0, -1)).toBeNull();
  });

  it("agit d'un seul côté sans miroir", () => {
    const e = depuis([1, 4, 2], { miroir: false });
    expect(rang(remplacer(e, ctx, 0, 2))).toEqual([2, 4, 2]);
    expect(rang(enlever(e, 0))).toEqual([4, 2]);
    expect(rang(deplacer(e, 0, 1))).toEqual([4, 1, 2]);
    expect(rang(dupliquer(e, ctx, 0))).toEqual([1, 1, 4, 2]);
  });

  it("rend le collier symétrique quand on rallume le miroir", () => {
    const e = depuis([1, 4, 2], { miroir: false });
    expect(rang(basculerMiroir(e, ctx)!.edition)).toEqual([1, 4, 1]);
    // La seule perle 3 est au début : on recopie la fin.
    expect(rang(basculerMiroir(depuis([3, 4, 2], { miroir: false }), ctx)!.edition)).toEqual([2, 4, 2]);
    expect(basculerMiroir(basculerMiroir(e, ctx)!.edition, ctx)!.edition.miroir).toBe(false);
  });

  it("répète le motif entier, autant que possible", () => {
    const e = repeter(depuis([1, 4, 1]), ctx)!;
    expect(e.rang.length % 3).toBe(0);
    expect(estSymetrique(rang(e)!)).toBe(true);
    expect(problemeComposition(enComposition(e), atelier)).toBeNull();
    expect(repeter(depuis([3]), ctx)).toBeNull();
  });

  it("mélange sans perdre de perle et garde le miroir", () => {
    const e = depuis([1, 4, 4, 2, 4, 4, 1]);
    const m = melanger(e, hasard(3))!;
    expect(rang(m)!.toSorted()).toEqual(rang(e)!.toSorted());
    expect(estSymetrique(rang(m)!)).toBe(true);
    expect(melanger(depuis([1, 1]), hasard(1))).toBeNull();
  });

  it("raccourcit en enlevant ce qui ne tient plus", () => {
    const plein = depuis(Array(42).fill(1));
    const { edition, enlevees } = changerLongueur(plein, ctx, 40);
    expect(edition.rang.length).toBe(36);
    expect(enlevees).toBe(6);
    expect(changerLongueur(plein, ctx, 60).enlevees).toBe(0);
  });

  it("laisse le milieu au pendentif", () => {
    expect(rang(choisirPendentif(depuis([1, 4, 1]), ctx, 12).edition)).toEqual([1, 1]);
    expect(rang(choisirPendentif(depuis([1, 1]), ctx, 12).edition)).toEqual([1, 1]);
    expect(rang(ajouter(choisirPendentif(depuis([]), ctx, 12).edition, ctx, 1))).toEqual([1, 1]);
  });
});

describe("atelier : surprise", () => {
  it("donne toujours un collier qu'on peut monter", () => {
    for (let graine = 1; graine <= 300; graine++) {
      const e = surprise(depuis([], { pendentifId: graine % 4 === 0 ? 12 : null, longueurCm: [40, 45, 60][graine % 3]! }), ctx, hasard(graine));
      expect(problemeComposition(enComposition(e), atelier)).toBeNull();
      expect(estSymetrique(rang(e)!)).toBe(true);
    }
  });
});
