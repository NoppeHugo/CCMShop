import { eq } from "drizzle-orm";
import jsQR from "jsqr";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { bd, t } from "@/db";
import { campagneAMontrer, codeLibre, enregistrerCampagne, etatCampagne, noterVisite, schemaCampagne, supprimerCampagne, type SaisieCampagne } from "@/metier/campagnes";
import { creerCommande, enregistrerRemboursement, marquerPayee } from "@/metier/commandes";
import { abonner, abonnesActifs, noterNouvelle, nouvellesEnvoyees } from "@/metier/relations";
import { bilanAnnee } from "@/metier/statistiques";
import { numeroEntreprise } from "@/outils/champs";
import { jourCivil } from "@/outils/format";
import { manquesDeLettre } from "@/outils/nouvelle";
import { envoyerCourriels, mettreEnFile } from "@/services/courriels/file";
import { mailNouvelle } from "@/services/courriels/messages";
import { qrPng } from "@/services/documents/cartes";
import { creerBijou, demande } from "./fabrique";

const saisie = (v: Partial<SaisieCampagne> = {}): SaisieCampagne => ({
  nom: "Marché de Noël",
  support: "marche",
  genre: "pourcentage",
  pourcent: 20,
  montant: "",
  code: "noël 20",
  debut: "",
  fin: "",
  titre: "",
  message: "",
  minimum: "",
  maxUtilisations: null,
  unParClient: true,
  actif: true,
  ...v,
});
const carte = (v: Partial<SaisieCampagne> = {}) => enregistrerCampagne(null, schemaCampagne.parse(saisie(v)));
const soucis = (v: Partial<SaisieCampagne>) => schemaCampagne.safeParse(saisie(v)).error?.issues.map((i) => i.path[0]) ?? [];

describe("cartes", () => {
  it("lit ce que Sylvie écrit", () => {
    expect(schemaCampagne.parse(saisie({ genre: "montant", montant: "5,50", minimum: "30", fin: "2027-01-31" }))).toMatchObject({
      code: "NOEL20",
      valeur: 550,
      minimumCents: 3000,
      finLe: new Date("2027-01-31T22:59:59Z"),
    });
    expect(soucis({ pourcent: 0 })).toEqual(["pourcent"]);
    expect(soucis({ genre: "montant", montant: "" })).toEqual(["montant"]);
    expect(soucis({ code: "a!" })).toEqual(["code", "code"]);
    expect(soucis({ debut: "2027-02-01", fin: "2027-01-01" })).toEqual(["fin"]);
  });

  it("porte un QR code qui ouvre la bonne page, et qui n'en change plus", async () => {
    const c = carte();
    const { data, info } = await sharp(await qrPng(c)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data).toBe("https://boutique.test/c/noel20");
    // Des cartes sont imprimées : on peut tout changer, sauf l'adresse qu'elles portent.
    expect(enregistrerCampagne(c.id, schemaCampagne.parse(saisie({ code: "HIVER", pourcent: 10 })))).toMatchObject({ code: "HIVER", valeur: 10, slug: "noel20" });
    expect(codeLibre("HIVER")).toBe("HIVERB");
  });

  it("montre celle du marché d'abord, et n'efface pas une carte déjà scannée", () => {
    carte({ support: "colis", code: "MERCI15" });
    const finie = carte({ code: "VIEUX", fin: "2020-01-01" });
    expect(etatCampagne(finie)).toBe("finie");
    expect(campagneAMontrer()?.code).toBe("MERCI15");
    const marche = carte();
    expect(campagneAMontrer()?.id).toBe(marche.id);
    noterVisite(marche.id);
    expect(supprimerCampagne(marche.id)).toBe(false);
    expect(supprimerCampagne(finie.id)).toBe(true);
  });
});

describe("mails aux inscrits", () => {
  const mails = () => bd().select().from(t.courriels).all();
  const inscrire = (email: string, prenom = "") => abonner({ email, prenom, origine: "marche" });

  it("appelle chacun par son prénom et donne à chacun son lien pour partir", () => {
    const anne = inscrire("anne@exemple.be", "Anne");
    inscrire("quidam@exemple.be");
    mailNouvelle({ sujet: "Du neuf !", texte: "Bonjour,\n\nTrois colliers bleus.", bijoux: [], campagne: carte(), bouton: { mot: "J'en profite", lien: "/c/noel20" } }, abonnesActifs());
    const [a, q] = [mails().find((m) => m.destinataire === anne.email)!, mails().find((m) => m.destinataire === "quidam@exemple.be")!];
    expect(a.texte).toContain("Bonjour Anne,");
    expect(q.texte).toContain("Bonjour,");
    expect(a.texte).toContain("NOEL20");
    expect(a.html).toContain("https://boutique.test/c/noel20");
    expect(a.desinscription).toBe(`https://boutique.test/desinscription/${anne.jeton}`);
    expect(a.html).toContain(a.desinscription!);
    expect(q.html).not.toContain(anne.jeton);
  });

  it("refuse une lettre restée au modèle, mais pas une lettre courte", () => {
    expect(manquesDeLettre({ sujet: " ", texte: "Bonjour,\n\n\n\nÀ bientôt,\nSylvie" })).toEqual({ sujet: "Il faut un titre.", texte: "Écrivez-leur quelques mots." });
    expect(manquesDeLettre({ sujet: "Coucou", texte: "Bonjour,\n\nDe nouveaux colliers sont là.\n\nÀ bientôt,\nSylvie" })).toEqual({});
    expect(manquesDeLettre({ sujet: "Coucou", texte: "L’atelier est fermé jusqu’à lundi." })).toEqual({});
  });

  it("n'écrit pas deux fois la même nouvelle", () => {
    const n = { cle: "brouillon-1", sujet: "Du neuf", texte: "Bonjour", destinataires: 2 };
    expect(noterNouvelle(n)).toBe(true);
    expect(noterNouvelle(n)).toBe(false);
    expect(nouvellesEnvoyees()).toHaveLength(1);
  });

  it("part par paquets, et laisse passer une confirmation de commande devant", async () => {
    await envoyerCourriels(); // Le passage du test précédent finit d'abord.
    for (let i = 0; i < 45; i++) inscrire(`i${i}@exemple.be`);
    mailNouvelle({ sujet: "Du neuf", texte: "Bonjour, il y a du neuf.", bijoux: [], campagne: null, bouton: null }, abonnesActifs());
    mettreEnFile("cliente@exemple.be", { sujet: "Votre commande", html: "<p>Merci</p>", texte: "Merci" });
    expect(await envoyerCourriels()).toBe(40);
    const reste = mails().filter((m) => m.statut === "a_envoyer").map((m) => m.destinataire);
    expect(reste).toHaveLength(6);
    expect(reste).not.toContain("cliente@exemple.be");
    expect(await envoyerCourriels()).toBe(6);
  });
});

it("fait le bilan de l'année, remboursements déduits et TVA à part", () => {
  const { variante } = creerBijou({ prixCents: 12_100, stock: 5 });
  const vendre = () => {
    const c = creerCommande(demande({ articles: [{ genre: "bijou", varianteId: variante.id, quantite: 1 }] }));
    marquerPayee(c.id);
    return c;
  };
  enregistrerRemboursement(vendre().id, 12_100);
  const autre = vendre();
  bd().update(t.commandes).set({ payeeLe: new Date("2020-06-01T10:00:00Z") }).where(eq(t.commandes.id, autre.id)).run();
  vendre();
  const annee = Number(jourCivil().slice(0, 4));
  expect(bilanAnnee(annee)).toEqual({ totalCents: 12_100, tvaCents: 2_100, nombre: 1 });
  expect(bilanAnnee(2020)).toMatchObject({ nombre: 1 });
  expect(bilanAnnee(2019)).toEqual({ totalCents: 0, tvaCents: 0, nombre: 0 });
});

it("reconnaît un vrai numéro d'entreprise belge, écrit de toutes les façons", () => {
  for (const v of ["0123.456.749", "BE 0123 456 749", "123456749", "be0123456749"]) expect(numeroEntreprise.parse(v)).toBe("0123.456.749");
  expect(numeroEntreprise.parse(" ")).toBe("");
  for (const v of ["0123.456.748", "12", "9123.456.749", "bonjour"]) expect(numeroEntreprise.safeParse(v).success, v).toBe(false);
});
