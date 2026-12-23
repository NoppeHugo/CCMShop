import { describe, expect, it } from "vitest";
import { bd, t } from "@/db";
import { creerCommande, enregistrerRemboursement, marquerPayee, vendreAuMarche } from "@/metier/commandes";
import {
  abonner,
  abonnesActifs,
  ajouterRappel,
  jetonDeRefus,
  nommerRappel,
  noterRappelEnvoye,
  rappelsAEnvoyer,
  refuserTout,
  retractationPossible,
  schemaRappel,
} from "@/metier/relations";
import { exporterCsv, meilleuresVentes, ventesDuJour, ventesHorsBelgique, ventesParMois } from "@/metier/statistiques";
import { stocksBas } from "@/metier/catalogue";
import { choisirMotDePasse, compteDuLien, creerLien, inviter, retirerCompte, verifierConnexion } from "@/securite/comptes";
import { autoriser } from "@/securite/limites";
import { creerBijou, demande } from "./fabrique";

describe("pense-bête cadeau", () => {
  const rappel = (jour: number, mois: number) => ajouterRappel({ email: "a@exemple.be", pourQui: "Mamie", occasion: "Anniversaire", jour, mois })!;

  it("part dans les deux semaines qui précèdent, une fois par an", () => {
    const r = rappel(20, 6);
    expect(rappelsAEnvoyer(new Date("2026-06-01T10:00:00Z"))).toHaveLength(0);
    const [du] = rappelsAEnvoyer(new Date("2026-06-07T10:00:00Z"));
    expect(du).toMatchObject({ date: "2026-06-20", annee: 2026 });
    noterRappelEnvoye(r.id, 2026);
    expect(rappelsAEnvoyer(new Date("2026-06-08T10:00:00Z"))).toHaveLength(0);
    expect(rappelsAEnvoyer(new Date("2027-06-08T10:00:00Z"))).toHaveLength(1);
  });

  it("passe le nouvel an et les années sans 29 février", () => {
    rappel(3, 1);
    rappel(29, 2);
    expect(rappelsAEnvoyer(new Date("2026-12-25T10:00:00Z"))).toMatchObject([{ date: "2027-01-03", annee: 2027 }]);
    expect(rappelsAEnvoyer(new Date("2027-02-20T10:00:00Z"))).toMatchObject([{ date: "2027-02-28" }]);
  });

  it("nomme la date sans faute, quelle que soit l'occasion", () => {
    const nom = (pourQui: string, occasion: string) => nommerRappel(schemaRappel.parse({ email: "a@exemple.be", pourQui, occasion, jour: 1, mois: 1 }));
    expect(nom("Anne", "L'anniversaire")).toBe("Anne, l’anniversaire");
    expect(nom("Paul", "La Saint-Valentin")).toBe("Paul, la Saint-Valentin");
    expect(nom("Mamie", "Noël")).toBe("Mamie, Noël");
  });

  it("refuse un jour qui n'existe pas", () => {
    const v = { email: "a@exemple.be", pourQui: "X", occasion: "Y", mois: "4" };
    expect(schemaRappel.safeParse({ ...v, jour: "31" }).success).toBe(false);
    expect(schemaRappel.safeParse({ ...v, jour: "30" }).success).toBe(true);
  });
});

describe("abonnés", () => {
  it("inscrit, désinscrit, réinscrit sans doublon", () => {
    const a = abonner({ email: "a@exemple.be", prenom: "A", origine: "site" });
    abonner({ email: "a@exemple.be", prenom: "A", origine: "site" });
    expect(abonnesActifs()).toHaveLength(1);
    refuserTout(a.jeton);
    expect(abonnesActifs()).toHaveLength(0);
    abonner({ email: "a@exemple.be", prenom: "A", origine: "site" });
    expect(abonnesActifs()).toHaveLength(1);
  });

  it("donne un lien de refus à un client sans l'abonner, et retient son refus", () => {
    const { jeton, refuse } = jetonDeRefus("client@exemple.be");
    expect(refuse).toBe(false);
    expect(abonnesActifs()).toHaveLength(0);
    refuserTout(jeton);
    expect(jetonDeRefus("client@exemple.be")).toMatchObject({ jeton, refuse: true });
  });
});

describe("rétractation", () => {
  const jour = 86_400_000;
  const c = (livreeLe: Date | null) => ({ livreeLe, canal: "site", statut: "livree" });
  it("reste ouverte 14 jours après la livraison", () => {
    const maintenant = new Date("2026-06-20T12:00:00Z");
    expect(retractationPossible(c(null), maintenant)).toBe(true);
    expect(retractationPossible(c(new Date(maintenant.getTime() - 14 * jour)), maintenant)).toBe(true);
    expect(retractationPossible(c(new Date(maintenant.getTime() - 16 * jour)), maintenant)).toBe(false);
    expect(retractationPossible({ livreeLe: null, canal: "marche", statut: "livree" }, maintenant)).toBe(false);
  });
});

describe("chiffres", () => {
  it("additionne le site et le marché, remboursements déduits", () => {
    const { variante } = creerBijou({ stock: 10 });
    const articles = [{ genre: "bijou" as const, varianteId: variante.id, quantite: 1 }];
    const site = creerCommande(demande({ articles }));
    marquerPayee(site.id);
    enregistrerRemboursement(site.id, 590);
    const france = { rue: "Rue de Lille", numero: "3", codePostal: "59200", ville: "Tourcoing", pays: "FR" as const };
    marquerPayee(creerCommande(demande({ articles, adresse: france, email: "f@exemple.fr" })).id);
    vendreAuMarche({ articles: [{ varianteId: variante.id, quantite: 1 }], libres: [], paiement: "especes", remiseCents: 0 });
    creerCommande(demande({ articles })); // jamais payée : ne compte pas

    const mois = ventesParMois();
    expect(mois).toHaveLength(12);
    expect(mois.at(-1)).toMatchObject({ siteCents: 3500 + 4490, marcheCents: 3500, nombre: 3 });
    expect(ventesDuJour()).toMatchObject({ marcheCents: 3500, nombre: 3 });
    expect(ventesHorsBelgique()).toBe(4490 - 779);
    expect(meilleuresVentes()[0]).toMatchObject({ nom: "Collier Soleil", quantite: 3 });
  });

  it("exporte un fichier pour le comptable, à l'abri des formules piégées", () => {
    const { variante } = creerBijou();
    const c = creerCommande(demande({ articles: [{ genre: "bijou", varianteId: variante.id, quantite: 1 }], prenom: "=2+2", nom: 'Dupont; "Aline"' }));
    marquerPayee(c.id);
    const csv = exporterCsv("2000-01-01", "2099-12-31");
    expect(csv).toContain("33,80;7,10;21\u00a0%;40,90;En ligne");
    expect(csv).toContain(`"'=2+2 Dupont; ""Aline"""`);
    expect(exporterCsv("2000-01-01", "2000-12-31").trim().split("\r\n")).toHaveLength(1);
  });

  it("signale ce qui manque, sauf les pièces uniques vendues", () => {
    creerBijou({ nom: "Presque parti", stock: 1 });
    creerBijou({ nom: "Unique", stock: 0, pieceUnique: true });
    creerBijou({ nom: "Plein", stock: 9 });
    expect(stocksBas().map((s) => s.nom)).toEqual(["Presque parti"]);
  });
});

describe("accès", () => {
  it("invite, laisse choisir un mot de passe une seule fois, puis connecte", async () => {
    const { compte, lien } = inviter(" Sylvie@Exemple.be ", "Sylvie");
    const jeton = lien.split("/").at(-1)!;
    expect(lien).toBe(`https://boutique.test/admin/bienvenue/${jeton}`);
    expect(compteDuLien(jeton)?.id).toBe(compte.id);
    expect(await verifierConnexion("sylvie@exemple.be", "")).toBeNull();
    expect(await choisirMotDePasse(jeton, "trois mots au hasard")).toBe(compte.id);
    expect(await choisirMotDePasse(jeton, "encore une fois non")).toBeNull();
    expect(await verifierConnexion("SYLVIE@exemple.be", "trois mots au hasard")).toMatchObject({ id: compte.id });
    expect(await verifierConnexion("sylvie@exemple.be", "trois mots au hasar")).toBeNull();
    expect(await verifierConnexion("personne@exemple.be", "trois mots au hasard")).toBeNull();
  });

  it("annule l'ancien lien quand on en refait un", () => {
    const { compte, lien } = inviter("a@exemple.be", "A");
    const nouveau = creerLien(compte.id, 1);
    expect(compteDuLien(lien.split("/").at(-1)!)).toBeUndefined();
    expect(compteDuLien(nouveau.split("/").at(-1)!)).toBeDefined();
  });

  it("garde toujours au moins une personne aux commandes", async () => {
    const a = inviter("a@exemple.be", "A");
    await choisirMotDePasse(a.lien.split("/").at(-1)!, "trois mots au hasard");
    const b = inviter("b@exemple.be", "B"); // invitée, pas encore entrée
    expect(retirerCompte(a.compte.id)).toBe(false);
    expect(retirerCompte(b.compte.id)).toBe(true);
    expect(bd().select().from(t.utilisateurs).all()).toHaveLength(1);
  });

  it("freine les essais répétés", () => {
    const cle = `test-${Math.random()}`;
    const debut = 1_000_000;
    expect([1, 2, 3].map(() => autoriser(cle, 2, 1000, debut))).toEqual([true, true, false]);
    expect(autoriser(cle, 2, 1000, debut + 1001)).toBe(true);
  });
});
