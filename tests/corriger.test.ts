import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { colisRevenu, corrigerColis, corrigerContact, expedier, faireEtiquette, jeterEtiquette, rendreArgent } from "@/actions/gestion/commandes";
import { bd, t } from "@/db";
import { commandeParId, creerCommande, marquerPayee, schemaCommande, type DemandeCommande } from "@/metier/commandes";
import { ecrireReglages } from "@/metier/reglages";
import { abonner } from "@/metier/relations";
import { erreursParChamp } from "@/outils/requetes";
import { estPortable, telephoneInternational } from "@/outils/telephone";
import type { PointRelais } from "@/outils/types";
import { creerBijou, demande } from "./fabrique";
import { CLES, fauxSendcloud } from "./faux/sendcloud";

// La porte de la gestion a ses propres tests : ici, on est déjà entré.
vi.mock("@/securite/session", () => ({ exigerAdmin: async () => ({ id: 1, nom: "Sylvie" }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

let sendcloud: Awaited<ReturnType<typeof fauxSendcloud>>;
beforeAll(async () => {
  sendcloud = await fauxSendcloud();
  Object.assign(process.env, { SENDCLOUD_CLE_PUBLIQUE: CLES.publique, SENDCLOUD_CLE_SECRETE: CLES.secrete, SENDCLOUD_API: sendcloud.adresse });
});
afterAll(() => sendcloud.fermer());

beforeEach(() => {
  sendcloud.refuserAvec("");
  ecrireReglages("entreprise", { rue: "Rue de l'Atelier 12" });
  ecrireReglages("livraison", {
    zones: [{ pays: "BE", actif: true, domicileCents: 590, relaisCents: 490, offerteDesCents: 6000, optionDomicile: "bpost:home", optionRelais: "mondial_relay:point_relais" }],
  });
});

const GARE: PointRelais = { id: "1", nom: "Night Shop de la Gare", rue: "Place de la Gare", numero: "1", codePostal: "7700", ville: "Mouscron", pays: "BE", transporteur: "Mondial Relay" };
const formulaire = (v: Record<string, string>) => {
  const f = new FormData();
  for (const [cle, valeur] of Object.entries(v)) f.set(cle, valeur);
  return f;
};
const ADRESSE = { prenom: "Aline", nom: "Dupont", rue: "Rue du Test", numero: "12", boite: "", codePostal: "7700", ville: "Mouscron" };
const JUSTE = { email: "aline@exemple.be", telephone: "0470 12 34 56", ...ADRESSE };
const commander = (valeurs: Partial<DemandeCommande> = {}) => {
  const { variante } = creerBijou();
  const c = creerCommande(demande({ articles: [{ genre: "bijou", varianteId: variante.id, quantite: 1 }], ...valeurs }), { paiement: "demonstration" });
  return marquerPayee(c.id)!.commande;
};
const sujets = (adresse: string) => bd().select().from(t.courriels).where(eq(t.courriels.destinataire, adresse)).all().map((c) => c.sujet);

describe("numéros de téléphone", () => {
  it("les lit comme on les écrit, avec leur indicatif", () => {
    for (const n of ["0470 12 34 56", "0470/12.34.56", "+32 (0)470 12 34 56", "0032 470 12 34 56", "+32470123456"]) expect(telephoneInternational(n, "BE"), n).toBe("+32470123456");
    expect(telephoneInternational("056 12 34 56", "BE")).toBe("+3256123456");
    expect(telephoneInternational("04 220 12 34", "BE")).toBe("+3242201234");
    expect(telephoneInternational("06 12 34 56 78", "FR")).toBe("+33612345678");
    expect(telephoneInternational("621 123 456", "LU")).toBe("+352621123456");
    expect(telephoneInternational("06 12345678", "NL")).toBe("+31612345678");
    // Le zéro oublié, et le + que certains téléphones laissent tomber.
    expect(telephoneInternational("470 12 34 56", "BE")).toBe("+32470123456");
    expect(telephoneInternational("32470123456", "BE")).toBe("+32470123456");
    // Mouscron touche la France : un portable français y est courant.
    expect(telephoneInternational("06 12 34 56 78", "BE")).toBe("+33612345678");
    expect(telephoneInternational("+44 7700 900123", "BE")).toBe("+447700900123");
  });

  it("repère un chiffre oublié, un fixe, et n'importe quoi", () => {
    for (const n of ["0470 12 34 5", "0470 12 34 56 7", "12", "123456789", "+32 470", "bonjour", ""]) expect(telephoneInternational(n, "BE"), n).toBeNull();
    expect(["+32470123456", "+33612345678", "+352621123456", "+447700900123"].every(estPortable)).toBe(true);
    expect(["+3256123456", "+3242201234", "+33320123456", "+31201234567"].some(estPortable)).toBe(false);
  });

  it("demande un portable en point relais, et rien ailleurs", () => {
    const lire = (v: object) => {
      const lu = schemaCommande.safeParse({ ...demande({ articles: [{ genre: "bijou", varianteId: 1, quantite: 1 }] }), ...v });
      return lu.success ? {} : erreursParChamp(lu.error);
    };
    expect(lire({})).toEqual({});
    expect(lire({ telephone: "056 12 34 56" })).toEqual({});
    expect(lire({ telephone: "0470" }).telephone).toMatch(/pas l’air juste/);
    expect(lire({ mode: "relais", relais: GARE, telephone: "0470 12 34 56" })).toEqual({});
    expect(lire({ mode: "relais", relais: GARE, telephone: "056 12 34 56" }).telephone).toMatch(/portable/);
    // Tout ce qui manque se dit en une fois, même si les conditions ne sont pas cochées.
    expect(Object.keys(lire({ mode: "relais", prenom: "", conditions: false })).toSorted()).toEqual(["conditions", "prenom", "relais", "telephone"]);
  });
});

describe("corriger une commande", () => {
  it("renvoie la confirmation à la bonne adresse, et l'inscription suit", async () => {
    const c = commander({ email: "alin@exemple.be" });
    abonner({ email: "alin@exemple.be", prenom: "Aline", origine: "commande" });
    expect(await corrigerContact(c.id, formulaire({ email: " Aline@exemple.be ", telephone: "" }))).toMatchObject({ ok: true, message: expect.stringContaining("aline@exemple.be") });
    expect(commandeParId(c.id)!.email).toBe("aline@exemple.be");
    expect(sujets("aline@exemple.be")).toEqual([expect.stringContaining("bien reçue")]);
    expect(bd().select().from(t.abonnes).all().filter((a) => a.origine === "commande").map((a) => a.email)).toEqual(["aline@exemple.be"]);
    // Rien ne repart si le mail n'a pas bougé.
    expect(await corrigerContact(c.id, formulaire({ email: "aline@exemple.be", telephone: "0470 12 34 56" }))).toMatchObject({ ok: true, message: "C’est corrigé." });
    expect(sujets("aline@exemple.be")).toHaveLength(1);
  });

  it("change l'adresse tant que l'étiquette n'est pas faite, jamais la facture", async () => {
    const c = commander();
    expect(await corrigerColis(c.id, formulaire({ ...JUSTE, codePostal: "77", ville: "" }))).toMatchObject({ ok: false, champs: { "adresse.codePostal": "Le code postal", "adresse.ville": "La ville" } });
    expect(await corrigerColis(c.id, formulaire({ ...JUSTE, nom: "Dupond", rue: "Rue Haute", numero: "8", boite: "2" }))).toMatchObject({ ok: true });
    const corrigee = commandeParId(c.id)!;
    expect(corrigee).toMatchObject({ nom: "Dupond", adresse: { rue: "Rue Haute", numero: "8", boite: "2", pays: "BE" } });
    expect(corrigee.factures[0]!.donnees.client.adresse.join(" ")).toContain("Rue du Test 12");

    expect(await faireEtiquette(c.id)).toMatchObject({ ok: true });
    expect(sendcloud.annonces.at(-1)).toMatchObject({ to_address: { name: "Aline Dupond", address_line_1: "Rue Haute", house_number: "8", phone_number: "+32470123456" } });
    expect(await corrigerColis(c.id, formulaire(JUSTE))).toMatchObject({ ok: false, message: expect.stringContaining("Annulez-la d’abord") });
    // Le mail, lui, se corrige toujours, et l'annonce de l'envoi repart avec la confirmation.
    await expedier(c.id, formulaire({}));
    await corrigerContact(c.id, formulaire({ email: "a.dupond@exemple.be", telephone: "" }));
    expect(sujets("a.dupond@exemple.be")).toHaveLength(2);
  });

  it("change de point relais, choisi dans la liste de Sendcloud", async () => {
    const c = commander({ mode: "relais", relais: GARE, telephone: "" });
    // Une commande passée sans portable : on dit quoi corriger, puis l'étiquette passe.
    expect(await faireEtiquette(c.id)).toMatchObject({ ok: false, message: expect.stringMatching(/^Corrigez le téléphone plus bas .* mobile number/) });
    expect(await corrigerColis(c.id, formulaire({ ...JUSTE, telephone: "056 12 34 56", relaisId: "2" }))).toMatchObject({ ok: false, champs: { telephone: expect.stringContaining("portable") } });
    expect(await corrigerColis(c.id, formulaire({ ...JUSTE, relaisId: "" }))).toMatchObject({ ok: false, champs: { relais: "Choisissez un point relais." } });
    expect(await corrigerColis(c.id, formulaire({ ...JUSTE, relaisId: "99" }))).toMatchObject({ ok: false });
    expect(await corrigerColis(c.id, formulaire({ ...JUSTE, relaisId: "2" }))).toMatchObject({ ok: true });
    expect(commandeParId(c.id)!.relais).toMatchObject({ id: "2", nom: "Librairie du Coin", rue: "Rue Haute" });
    expect(await faireEtiquette(c.id)).toMatchObject({ ok: true });
    expect(sendcloud.annonces.at(-1)).toMatchObject({ to_service_point: { id: "2" } });
  });
});

describe("quand l'envoi ne se passe pas comme prévu", () => {
  it("renvoie un colis revenu avec une nouvelle étiquette", async () => {
    const c = commander();
    await faireEtiquette(c.id);
    await expedier(c.id, formulaire({}));
    const avant = sendcloud.annonces.at(-1)!.external_reference_id;
    expect(await colisRevenu(c.id)).toMatchObject({ ok: true });
    expect(commandeParId(c.id)).toMatchObject({ statut: "payee", colisId: null, numeroSuivi: null, etiquette: null });
    expect(await corrigerColis(c.id, formulaire({ ...JUSTE, numero: "21" }))).toMatchObject({ ok: true });
    expect(await faireEtiquette(c.id)).toMatchObject({ ok: true });
    expect(sendcloud.annonces.at(-1)).toMatchObject({ external_reference_id: `${avant}-1`, to_address: { house_number: "21" } });
  });

  it("oublie une étiquette que Sendcloud ne reprend plus, pour pouvoir en refaire une", async () => {
    const c = commander();
    await faireEtiquette(c.id);
    sendcloud.emporter(commandeParId(c.id)!.envoiId!);
    expect(await jeterEtiquette(c.id)).toMatchObject({ ok: true, message: expect.stringContaining("nouvelle") });
    expect(commandeParId(c.id)!.colisId).toBeNull();
    expect(await faireEtiquette(c.id)).toMatchObject({ ok: true });
  });

  it("annule l'étiquette quand tout est rendu avant le départ", async () => {
    const c = commander();
    await faireEtiquette(c.id);
    const { envoiId } = commandeParId(c.id)!;
    expect(await rendreArgent(c.id, formulaire({ montant: "10" }))).toMatchObject({ ok: true });
    expect(sendcloud.annulations).not.toContain(envoiId);
    expect(await rendreArgent(c.id, formulaire({ montant: String((c.totalCents - 1000) / 100) }))).toMatchObject({ ok: true, message: expect.stringContaining("étiquette est annulée aussi") });
    expect(sendcloud.annulations).toContain(envoiId);
    expect(commandeParId(c.id)).toMatchObject({ statut: "remboursee", colisId: null });
  });

  it("ne garde pas l'ancien numéro de suivi tapé à la main", async () => {
    const c = commander();
    await expedier(c.id, formulaire({ transporteur: "bpost", numeroSuivi: "3232" }));
    expect(commandeParId(c.id)).toMatchObject({ statut: "expediee", numeroSuivi: "3232" });
    await colisRevenu(c.id);
    expect(commandeParId(c.id)).toMatchObject({ statut: "payee", numeroSuivi: null, transporteur: null });
  });
});
