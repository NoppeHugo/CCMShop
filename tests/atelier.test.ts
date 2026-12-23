import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { hauteurDevant, Tombe } from "@/atelier3d/buste";
import { bd, t } from "@/db";
import { changerVue3d } from "@/metier/bijoux";
import { bijouParId } from "@/metier/catalogue";
import { deQuoiMonter, problemeComposition } from "@/metier/composition";
import { atelierSansCompter, creationParJeton, enregistrerCreation, garderModele, lireAtelier, mettreDevant, modeleParId, modelesDisponibles, oublierVieuxEssais, piecesDe, retirerModele, tousLesModeles } from "@/metier/creations";
import { utiliseeDansUnCollier } from "@/metier/fournitures";
import { effacerExemples, exemplesPresents, installerExemples } from "@/services/exemples/installer";
import { composition, creerAtelier, creerBijou } from "./fabrique";

const changer = (id: number, valeurs: Partial<typeof t.fournitures.$inferInsert>) => bd().update(t.fournitures).set(valeurs).where(eq(t.fournitures.id, id)).run();
const vieillir = (id: number, jours: number) => bd().update(t.creations).set({ creeLe: new Date(Date.now() - jours * 86_400_000) }).where(eq(t.creations.id, id)).run();
const noms = () => tousLesModeles().map((m) => m.creation.nom);

describe("idées de départ", () => {
  const garder = (a: ReturnType<typeof creerAtelier>, nom: string, ancienne: Parameters<typeof garderModele>[0] = null) => {
    const r = garderModele(ancienne, composition(a), { nom, apercu: null });
    if (!r.ok) throw new Error(r.raison);
    return r.creation;
  };

  it("met la nouvelle devant, et celle qu'on choisit tout devant", () => {
    const a = creerAtelier();
    const sage = garder(a, "Sage");
    garder(a, "Folle");
    garder(a, "De Noël");
    expect(noms()).toEqual(["De Noël", "Folle", "Sage"]);
    mettreDevant(sage.id);
    expect(noms()).toEqual(["Sage", "De Noël", "Folle"]);
  });

  it("change une idée sans la déplacer, et laisse l'ancienne à qui l'a dans son panier", () => {
    const a = creerAtelier();
    garder(a, "Sage");
    const folle = garder(a, "Folle");
    garder(a, "De Noël");
    vieillir(folle.id, 400);
    const nouvelle = garder(a, "Très folle", folle);
    expect(noms()).toEqual(["De Noël", "Très folle", "Sage"]);
    expect(nouvelle.jeton).not.toBe(folle.jeton);
    expect(modeleParId(folle.id)).toBeUndefined();
    // Le ménage de la nuit ne l'emporte pas non plus : elle a trois mois devant elle à partir d'aujourd'hui.
    oublierVieuxEssais();
    expect(creationParJeton(folle.jeton)).toBeDefined();
    vieillir(folle.id, 91);
    oublierVieuxEssais();
    expect(creationParJeton(folle.jeton)).toBeUndefined();
  });

  it("cache aux clients celle qu'on ne peut plus monter, mais la montre à Sylvie", () => {
    const a = creerAtelier();
    const idee = garder(a, "Nacrée");
    changer(a.nacre.id, { stock: 0 });
    expect(modelesDisponibles()).toHaveLength(0);
    expect(tousLesModeles()[0]).toMatchObject({ creation: { id: idee.id }, probleme: expect.stringContaining("Nacre") });
    retirerModele(idee.id);
    expect(noms()).toEqual([]);
  });
});

describe("un bijou en 3D", () => {
  it("se refait même sans stock, avec une perle rangée ou une longueur qu'on ne propose pas", () => {
    const a = creerAtelier();
    const c = composition(a, { longueurCm: 63, perles: Array.from({ length: 20 }, () => a.nacre.id) });
    expect(problemeComposition(c, lireAtelier())).toBeTruthy();
    changer(a.nacre.id, { actif: false, stock: 0 });
    expect(problemeComposition(c, atelierSansCompter(c))).toBeNull();
    // Sans le collier sous les yeux, une perle rangée n'est pas proposée.
    expect(atelierSansCompter(null).fournitures.map((f) => f.nom)).not.toContain("Nacre");
  });

  it("garde ses pièces : elles ne s'effacent plus, et se montrent même rangées", () => {
    const a = creerAtelier();
    const { bijou } = creerBijou();
    expect(utiliseeDansUnCollier(a.rouge.id)).toBe(false);
    changerVue3d(bijou.id, composition(a));
    expect(utiliseeDansUnCollier(a.rouge.id)).toBe(true);
    expect(utiliseeDansUnCollier(a.coeur.id)).toBe(false);
    changer(a.rouge.id, { actif: false });
    const vue = bijouParId(bijou.id)!.composition!;
    expect(piecesDe(vue)?.map((p) => p.nom).sort()).toEqual(["Coton ciré", "Mousqueton", "Nacre", "Rouge fraise"]);
    // S'il manque une pièce, on préfère les photos à un collier troué.
    bd().delete(t.fournitures).where(eq(t.fournitures.id, a.rouge.id)).run();
    expect(piecesDe(vue)).toBeNull();
    changerVue3d(bijou.id, null);
    expect(bijouParId(bijou.id)!.composition).toBeNull();
  });

  it("sait quand il n'y a pas de quoi monter un collier", () => {
    const a = creerAtelier();
    expect(deQuoiMonter(lireAtelier())).toBe(true);
    changer(a.fermoir.id, { stock: 0 });
    expect(deQuoiMonter(lireAtelier())).toBe(false);
  });
});

describe("cadrage du collier porté", () => {
  it("sait d'avance jusqu'où le collier tombera", () => {
    for (const longueur of [38, 42, 45, 50, 60, 80])
      for (const pendentif of [false, true]) {
        const collier = new Tombe();
        const milieu = (part: number) => Math.abs(part - 0.5) < 0.09;
        collier.poser(longueur, (part) => (milieu(part) ? 0.6 : 0.1), (part) => (pendentif ? 2.5 : 0.4) * Math.exp(-Math.pow((part - 0.5) * 14, 2)));
        collier.avancer(1000);
        const bas = Math.min(...collier.points.map((p) => p.y));
        expect(Math.abs(bas - hauteurDevant(longueur, pendentif)), `${longueur} cm, ${pendentif ? "avec" : "sans"} pendentif`).toBeLessThan(0.7);
      }
  });
});

describe("exemples", () => {
  it("se montrent en 3D, puis s'effacent en laissant ce dont un vrai collier se sert", { timeout: 30_000 }, async () => {
    await installerExemples();
    const exemples = bd().select().from(t.bijoux).all();
    expect(exemples.length).toBeGreaterThan(0);
    for (const b of exemples) expect(piecesDe(b.composition!), b.nom).not.toBeNull();

    // Sylvie refait un vrai collier avec deux perles d'exemple, un visiteur en compose un autre.
    const modele = exemples[0]!.composition!;
    const vraie = { ...modele, perles: modele.perles.slice(0, 1), pendentifId: null };
    const { bijou } = creerBijou({ nom: "Le vrai" });
    changerVue3d(bijou.id, vraie);
    const autre = bd().select().from(t.fournitures).where(eq(t.fournitures.type, "perle")).all().find((f) => !vraie.perles.includes(f.id))!;
    expect(enregistrerCreation({ ...vraie, perles: [autre.id] }).ok).toBe(true);

    const r = await effacerExemples();
    expect(r).toEqual({ bijoux: exemples.length, gardees: 3 });
    expect(exemplesPresents()).toBe(false);
    expect(bd().select().from(t.bijoux).all().map((b) => b.nom)).toEqual(["Le vrai"]);
    expect(bd().select().from(t.fournitures).all().every((f) => !f.actif)).toBe(true);
    expect(piecesDe(vraie)).toHaveLength(3);
    expect(tousLesModeles()).toHaveLength(0);
  });
});
