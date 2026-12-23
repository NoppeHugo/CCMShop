import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import Stripe from "stripe";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { bd, t } from "@/db";
import { commandeParId, creerCommande, marquerExpediee, marquerPayee } from "@/metier/commandes";
import { enregistrerCreation } from "@/metier/creations";
import { ecrireReglages } from "@/metier/reglages";
import { ajouterRappel, enregistrerRetractation, jetonDeRefus, refuserTout } from "@/metier/relations";
import { jourCivil } from "@/outils/format";
import { inviter } from "@/securite/comptes";
import { traiterAvisSendcloud, traiterAvisStripe } from "@/services/avis";
import { annulerEtiquette, chercherRelais, creerEtiquette, etapeDuColis, lireEtiquette, modesPossibles, optionsEnvoi } from "@/services/envois";
import { separerNumero } from "@/outils/adresse";
import { annoncerExpedition, confirmerCommande } from "@/services/evenements";
import { ouvrirPaiement, rembourser } from "@/services/paiement";
import { classerLivraisons, copiesEnTrop, envoyerMercis, envoyerRappels, listerSauvegardes, menage, sauvegarder, trierPaiementsExpires } from "@/services/taches";
import { composition, creerAtelier, creerBijou, demande } from "./fabrique";
import { CLES, fauxSendcloud } from "./faux/sendcloud";
import { fauxStripe, SECRET_WEBHOOK } from "./faux/stripe";

let stripe: Awaited<ReturnType<typeof fauxStripe>>;
let sendcloud: Awaited<ReturnType<typeof fauxSendcloud>>;

beforeAll(async () => {
  [stripe, sendcloud] = await Promise.all([fauxStripe(), fauxSendcloud()]);
  Object.assign(process.env, {
    STRIPE_CLE_SECRETE: "sk_test_local",
    STRIPE_SECRET_WEBHOOK: SECRET_WEBHOOK,
    STRIPE_API: stripe.adresse,
    SENDCLOUD_CLE_PUBLIQUE: CLES.publique,
    SENDCLOUD_CLE_SECRETE: CLES.secrete,
    SENDCLOUD_API: sendcloud.adresse,
  });
});
afterAll(() => Promise.all([stripe.fermer(), sendcloud.fermer()]));

beforeEach(() => {
  inviter("sylvie@exemple.be", "Sylvie");
  stripe.panne(false);
  sendcloud.refuserAvec("");
});

const courriels = () => bd().select().from(t.courriels).all();
const sujets = (adresse?: string) => courriels().filter((c) => !adresse || c.destinataire === adresse).map((c) => c.sujet);
const stockDe = (id: number) => bd().select().from(t.variantes).where(eq(t.variantes.id, id)).get()!.stock;
const commander = (stock = 3, valeurs = {}) => {
  const { bijou, variante } = creerBijou({ stock });
  return { bijou, variante, c: creerCommande(demande({ articles: [{ genre: "bijou", varianteId: variante.id, quantite: 1 }], ...valeurs })) };
};
const avis = (type: string, objet: unknown, id = `evt_${crypto.randomUUID()}`) => {
  const corps = JSON.stringify({ id, object: "event", type, data: { object: objet } });
  return [corps, Stripe.webhooks.generateTestHeaderString({ payload: corps, secret: SECRET_WEBHOOK })] as const;
};
const dans = (jours: number) => new Date(Date.now() + jours * 86_400_000);

describe("paiement Stripe", () => {
  it("demande exactement le total de la commande, remise, emballage et port compris", async () => {
    bd().insert(t.campagnes).values({ nom: "Noël", code: "NOEL20", slug: "noel", valeur: 20 }).run();
    const { c } = commander(3, { code: "NOEL20", emballage: true });
    expect(await ouvrirPaiement(c)).toContain("/payer/");
    const session = [...stripe.sessions.values()].at(-1)!;
    expect(session.amount_total).toBe(c.totalCents);
    expect(c.totalCents).toBe(2800 + 250 + 590);
    expect(session.success_url).toContain(c.jeton);
    expect(commandeParId(c.id)!.stripeSession).toBe(session.id);
  });

  it("confirme une seule fois, même si Stripe envoie l'avis deux fois", async () => {
    const { c } = commander();
    await ouvrirPaiement(c);
    const payee = stripe.payer(commandeParId(c.id)!.stripeSession!);
    const [corps, signature] = avis("checkout.session.completed", payee);
    expect(traiterAvisStripe(corps, signature)).toBe(200);
    expect(traiterAvisStripe(corps, signature)).toBe(200);
    expect(traiterAvisStripe(...avis("checkout.session.completed", payee))).toBe(200);
    expect(commandeParId(c.id)).toMatchObject({ statut: "payee", numero: 1001, stripePaiement: payee.payment_intent });
    expect(sujets("aline@exemple.be")).toHaveLength(1);
    expect(sujets("sylvie@exemple.be").filter((s) => s.startsWith("Commande"))).toHaveLength(1);
  });

  it("refuse un avis mal signé et ignore un paiement qui n'est pas à nous", async () => {
    const { c } = commander();
    await ouvrirPaiement(c);
    const [corps] = avis("checkout.session.completed", stripe.payer(commandeParId(c.id)!.stripeSession!));
    expect(traiterAvisStripe(corps, "t=1,v1=faux")).toBe(400);
    expect(traiterAvisStripe(...avis("checkout.session.completed", { id: "cs_autre", payment_status: "paid", metadata: { commande: String(c.id) } }))).toBe(200);
    expect(commandeParId(c.id)!.statut).toBe("en_attente");
  });

  it("garde les pièces d'un paiement différé, puis les rend s'il échoue", async () => {
    const { c, variante } = commander(1);
    await ouvrirPaiement(c);
    const session = stripe.payer(commandeParId(c.id)!.stripeSession!, "unpaid");
    traiterAvisStripe(...avis("checkout.session.completed", session));
    expect(commandeParId(c.id)!.expireLe!.getTime()).toBeGreaterThan(dans(7).getTime());
    expect(stockDe(variante.id)).toBe(0);
    traiterAvisStripe(...avis("checkout.session.async_payment_failed", session));
    expect(commandeParId(c.id)!.statut).toBe("annulee");
    expect(stockDe(variante.id)).toBe(1);
  });

  it("à l'expiration, demande à Stripe avant d'annuler", async () => {
    const [payee, abandonnee] = [commander(1), commander(1)];
    await ouvrirPaiement(payee.c);
    await ouvrirPaiement(abandonnee.c);
    stripe.payer(commandeParId(payee.c.id)!.stripeSession!);
    stripe.panne(true);
    await trierPaiementsExpires(dans(1));
    expect(commandeParId(abandonnee.c.id)!.statut).toBe("en_attente");
    stripe.panne(false);
    await trierPaiementsExpires(dans(1));
    expect(commandeParId(payee.c.id)!.statut).toBe("payee");
    expect(commandeParId(abandonnee.c.id)!.statut).toBe("annulee");
    expect(stripe.sessions.get(commandeParId(abandonnee.c.id)!.stripeSession!)!.status).toBe("expired");
    expect([stockDe(payee.variante.id), stockDe(abandonnee.variante.id)]).toEqual([0, 1]);
  });

  it("ne demande pas à la vraie clé où en est une page ouverte avec la clé d'essai", async () => {
    const { variante, c } = commander(1);
    await ouvrirPaiement(c);
    process.env.STRIPE_CLE_SECRETE = "sk_live_local";
    stripe.panne(true);
    try {
      // Sans cela, Stripe répondrait « introuvable » à chaque minute et la pièce resterait bloquée.
      await trierPaiementsExpires(dans(1));
    } finally {
      process.env.STRIPE_CLE_SECRETE = "sk_test_local";
    }
    expect(commandeParId(c.id)!.statut).toBe("annulee");
    expect(stockDe(variante.id)).toBe(1);
  });

  it("note une seule fois un remboursement fait depuis la gestion, et suit ceux faits chez Stripe", async () => {
    const { c } = commander();
    const { commande } = marquerPayee(c.id, { stripePaiement: "pi_42" })!;
    const { annoncerRemboursement } = await import("@/services/evenements");
    const rendu = (amount_refunded: number) => avis("charge.refunded", { payment_intent: "pi_42", amount_refunded });
    await rembourser(commande, 1000, () => {
      expect(traiterAvisStripe(...rendu(1000))).toBe(503);
      return annoncerRemboursement(c.id, 1000);
    });
    expect(stripe.remboursements.at(-1)).toMatchObject({ amount: "1000", payment_intent: "pi_42" });
    expect(traiterAvisStripe(...rendu(1000))).toBe(200);
    expect(commandeParId(c.id)!.rembourseCents).toBe(1000);
    traiterAvisStripe(...rendu(commande.totalCents));
    expect(commandeParId(c.id)).toMatchObject({ rembourseCents: commande.totalCents, statut: "remboursee" });
    expect(commandeParId(c.id)!.factures.filter((f) => f.type === "note_credit")).toHaveLength(2);
  });
});

describe("alertes de l'atelier", () => {
  it("prévient du stock bas au moment où le seuil est franchi, pas après", () => {
    const { bijou, variante } = creerBijou({ stock: 3, seuilAlerte: 1 });
    const acheter = () => confirmerCommande(creerCommande(demande({ articles: [{ genre: "bijou", varianteId: variante.id, quantite: 1 }] })).id);
    const alertes = () => sujets("sylvie@exemple.be").filter((s) => s.startsWith("Stock"));
    acheter();
    expect(alertes()).toHaveLength(0);
    acheter();
    expect(alertes()).toHaveLength(1);
    acheter();
    expect(alertes()).toHaveLength(1);
    expect(bijou.id).toBeGreaterThan(0);
  });

  it("donne la recette d'un collier composé dans le mail de commande", () => {
    const a = creerAtelier();
    const creation = enregistrerCreation(composition(a));
    if (!creation.ok) throw new Error(creation.raison);
    confirmerCommande(creerCommande(demande({ articles: [{ genre: "creation", jeton: creation.creation.jeton, quantite: 1 }] })).id);
    const mail = courriels().find((c) => c.destinataire === "sylvie@exemple.be" && c.sujet.startsWith("Commande"))!;
    expect(mail.texte).toContain("De gauche à droite\u00a0: 2\u00a0×\u00a0Rouge fraise, Nacre, Rouge fraise");
    expect(mail.repondreA).toBe("aline@exemple.be");
  });

  it("échappe ce que les clients écrivent", () => {
    const { c } = commander(3, { prenom: "<img src=x>", note: '<script>alert("x")</script>' });
    confirmerCommande(c.id);
    for (const m of courriels()) expect(m.html).not.toMatch(/<script|<img src=x/);
  });
});

describe("Sendcloud", () => {
  const regler = () => {
    ecrireReglages("entreprise", { rue: "Rue de l'Atelier 12 bte 3" });
    ecrireReglages("livraison", {
      zones: [{ pays: "BE", actif: true, domicileCents: 590, relaisCents: 490, offerteDesCents: 6000, optionDomicile: "bpost:home", optionRelais: "mondial_relay:point_relais" }],
    });
  };

  it("trie les options par prix et reconnaît les points relais", async () => {
    const options = await optionsEnvoi("BE");
    expect(options.map((o) => [o.mode, o.prixCents])).toEqual([["relais", 390], ["domicile", 520], ["domicile", 710]]);
  });

  it("ne propose le point relais que si un transporteur est choisi", async () => {
    expect(modesPossibles("BE")).toEqual(["domicile", "retrait"]);
    regler();
    expect(modesPossibles("BE")).toEqual(["domicile", "relais", "retrait"]);
    expect(modesPossibles("FR")).toEqual(["retrait"]);
    expect((await chercherRelais("BE", "7700")).map((r) => r.nom)).toEqual(["Night Shop de la Gare", "Librairie du Coin"]);
  });

  it("achète une seule étiquette, avec la bonne adresse et le bon poids", async () => {
    regler();
    const { c } = commander();
    await expect(creerEtiquette(c.id)).rejects.toThrow("plus à préparer");
    marquerPayee(c.id);
    const avant = sendcloud.annonces.length;
    const premier = creerEtiquette(c.id);
    await expect(creerEtiquette(c.id)).rejects.toThrow("déjà en route");
    const faite = await premier;
    expect((await creerEtiquette(c.id)).numeroSuivi).toBe(faite.numeroSuivi);
    expect(sendcloud.annonces).toHaveLength(avant + 1);
    expect(sendcloud.annonces.at(-1)).toMatchObject({
      from_address: { address_line_1: "Rue de l'Atelier", house_number: "12 bte 3" },
      to_address: { address_line_1: "Rue du Test", house_number: "12", postal_code: "7700" },
      parcels: [{ weight: { value: "0.100", unit: "kg" } }],
    });
    expect((await lireEtiquette(faite))!.subarray(0, 4).toString()).toBe("%PDF");
    await annulerEtiquette(faite);
    expect(commandeParId(c.id)).toMatchObject({ etiquette: null, numeroSuivi: null });
    // Annulée, puis refaite : Sendcloud veut une nouvelle référence.
    expect((await creerEtiquette(c.id)).etiquette).not.toBeNull();
    const [premiere, seconde] = sendcloud.annonces.slice(-2).map((a) => a.external_reference_id);
    expect(seconde).toBe(`${premiere}-1`);
  });

  it("explique un refus du transporteur au lieu de faire semblant", async () => {
    regler();
    const { c } = commander();
    marquerPayee(c.id);
    sendcloud.refuserAvec("House number is missing");
    await expect(creerEtiquette(c.id)).rejects.toThrow("House number is missing");
    expect(commandeParId(c.id)!.etiquette).toBeNull();
    // L'adresse corrigée, la demande suivante passe.
    sendcloud.refuserAvec("");
    expect((await creerEtiquette(c.id)).etiquette).not.toBeNull();
  });

  it("suit le colis et prévient le client même si on oublie de cliquer", async () => {
    regler();
    const { c } = commander();
    marquerPayee(c.id);
    const { colisId } = await creerEtiquette(c.id);
    const signer = (message: string) => {
      const corps = JSON.stringify({ action: "parcel_status_changed", parcel: { id: Number(colisId), status: { message } } });
      return [corps, crypto.createHmac("sha256", CLES.secrete).update(corps).digest("hex")] as const;
    };
    expect(traiterAvisSendcloud(signer("Delivered")[0], "00")).toBe(401);
    traiterAvisSendcloud(...signer("Ready to send"));
    expect(commandeParId(c.id)!.statut).toBe("payee");
    traiterAvisSendcloud(...signer("En route to sorting center"));
    expect(commandeParId(c.id)!.statut).toBe("expediee");
    traiterAvisSendcloud(...signer("Parcel en route"));
    traiterAvisSendcloud(...signer("Delivered"));
    expect(commandeParId(c.id)!.statut).toBe("livree");
    expect(sujets("aline@exemple.be").filter((s) => s.includes("est parti"))).toHaveLength(1);
  });

  it("lit les adresses et les étapes", () => {
    expect(separerNumero("Rue Haute 8")).toEqual({ rue: "Rue Haute", numero: "8" });
    expect(separerNumero("Chaussée de Lille, 231B")).toEqual({ rue: "Chaussée de Lille", numero: "231B" });
    expect(separerNumero("Place du 14 Juillet 3/2")).toEqual({ rue: "Place du 14 Juillet", numero: "3/2" });
    expect(separerNumero("Rue Haute")).toEqual({ rue: "Rue Haute", numero: "" });
    expect(["Unable to deliver", "Awaiting customer pickup", "Shipment collected by customer", "Announced: not collected"].map(etapeDuColis)).toEqual(["souci", "en_route", "livre", null]);
  });
});

describe("tâches de fond", () => {
  const livrer = (email = "aline@exemple.be") => {
    const { c } = commander(3, { email });
    confirmerCommande(c.id);
    annoncerExpedition(c.id);
    return c;
  };

  it("remercie une fois, avec un code, sauf si la personne a refusé ou s'est rétractée", () => {
    const code = bd().insert(t.campagnes).values({ nom: "Merci", code: "MERCI10", slug: "merci", valeur: 10, support: "mail" }).returning().get();
    ecrireReglages("marketing", { merciCampagneId: code.id });
    livrer();
    refuserTout(jetonDeRefus(livrer("non@exemple.be").email).jeton);
    const rendu = livrer("rendu@exemple.be");
    enregistrerRetractation({ commandeId: rendu.id, nom: "R", email: "rendu@exemple.be", lignes: [], motif: "" });
    expect(envoyerMercis(dans(5))).toBe(0);
    expect(envoyerMercis(dans(14))).toBe(1);
    expect(envoyerMercis(dans(15))).toBe(0);
    const merci = courriels().find((c) => c.sujet === "Il vous va bien\u00a0?")!;
    expect(merci).toMatchObject({ destinataire: "aline@exemple.be" });
    expect(merci.texte).toContain("MERCI10");
    expect(merci.desinscription).toContain("/desinscription/");
  });

  it("n'écrit pas aux anciens clients quand on active l'option plus tard", () => {
    livrer();
    expect(envoyerMercis(dans(200))).toBe(0);
  });

  it("rappelle un anniversaire deux semaines avant, une fois par an", () => {
    const fete = jourCivil(dans(10)).split("-").map(Number);
    ajouterRappel({ email: "fils@exemple.be", pourQui: "Maman", occasion: "L’anniversaire", jour: fete[2]!, mois: fete[1]! });
    expect(envoyerRappels()).toBe(1);
    expect(envoyerRappels()).toBe(0);
    expect(sujets("fils@exemple.be")).toEqual(["Dans deux semaines\u00a0: Maman, l’anniversaire"]);
  });

  it("classe comme livré ce qui est parti depuis deux semaines", () => {
    const c = livrer();
    classerLivraisons(dans(13));
    expect(commandeParId(c.id)!.statut).toBe("expediee");
    classerLivraisons(dans(15));
    expect(commandeParId(c.id)!.statut).toBe("livree");
  });

  it("garde quatorze copies de la base, puis une par mois pendant un an", () => {
    let copies: string[] = [];
    for (let i = 0; i < 500; i++) {
      const jour = jourCivil(dans(i));
      copies = [...copies, jour];
      const enTrop = copiesEnTrop(copies);
      copies = copies.filter((c) => !enTrop.includes(c));
      expect(copies.at(-1)).toBe(jour);
      expect(copies.length).toBeLessThanOrEqual(26);
    }
    const jours = copies.toReversed();
    expect(jours.slice(0, 14)).toEqual(Array.from({ length: 14 }, (_, i) => jourCivil(dans(499 - i))));
    const mois = jours.slice(14).map((j) => j.slice(0, 7));
    expect(mois).toHaveLength(12);
    expect(new Set(mois).size).toBe(12);
    expect(jours.slice(14).every((j) => j.endsWith("-01"))).toBe(true);
  });

  it("copie la base la nuit et range les anciennes copies, sans toucher au reste", async () => {
    const dossier = path.join(process.env.DONNEES!, "sauvegardes");
    fs.mkdirSync(dossier, { recursive: true });
    for (let i = 0; i < 40; i++) fs.writeFileSync(path.join(dossier, `boutique-${jourCivil(dans(i))}.db`), "ancienne");
    fs.writeFileSync(path.join(dossier, "ma-copie-a-moi.db"), "ancienne");
    const copie = await sauvegarder(dans(40));
    expect(path.basename(copie)).toBe(`boutique-${jourCivil(dans(40))}.db`);
    expect(fs.readFileSync(copie).subarray(0, 15).toString()).toBe("SQLite format 3");
    const restent = fs.readdirSync(dossier);
    expect(restent).toContain("ma-copie-a-moi.db");
    expect(restent.length).toBeLessThanOrEqual(1 + 14 + 3);
    expect((await listerSauvegardes())[0]).toBe(jourCivil(dans(40)));
  });

  it("efface les paniers jamais payés et les photos abandonnées, garde le reste", async () => {
    const abandonnee = commander().c;
    const gardee = livrer();
    await trierPaiementsExpires(dans(1));
    const photos = path.join(process.env.DONNEES!, "photos");
    fs.mkdirSync(photos, { recursive: true });
    for (const nom of ["utile12345", "perdue12345"]) for (const suite of ["400.webp", "partage.jpg"]) fs.writeFileSync(path.join(photos, `${nom}-${suite}`), "x");
    ecrireReglages("histoire", { photo: "utile12345" });
    await menage(dans(40));
    expect(commandeParId(abandonnee.id)).toBeUndefined();
    expect(commandeParId(gardee.id)).toBeDefined();
    expect(fs.readdirSync(photos).toSorted()).toEqual(["utile12345-400.webp", "utile12345-partage.jpg"]);
  });
});

it("ne confirme pas une commande expédiée une deuxième fois", () => {
  const { c } = commander();
  confirmerCommande(c.id);
  marquerExpediee(c.id);
  confirmerCommande(c.id);
  expect(commandeParId(c.id)!.statut).toBe("expediee");
});
