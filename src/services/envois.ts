import "server-only";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { eq, inArray, sql } from "drizzle-orm";
import { bd, t } from "@/db";
import { commandeParId, SANS_ENVOI, type Commande, type CommandeComplete } from "@/metier/commandes";
import { nomSurColis } from "@/metier/factures";
import type { ModeLivraison, Pays } from "@/metier/panier";
import { lireReglages } from "@/metier/reglages";
import { separerNumero } from "@/outils/adresse";
import { dossierEtiquettes } from "@/outils/chemins";
import { telephoneInternational } from "@/outils/telephone";
import type { CodePays, PointRelais } from "@/outils/types";

/**
 * Le branchement Sendcloud (API v3) : options d'envoi, points relais, étiquettes, suivi.
 * Sans compte Sendcloud, tout reste possible à la main : on encode le numéro de suivi soi-même.
 */

/** SENDCLOUD_API ne sert qu'aux tests automatiques, pour viser un faux Sendcloud local. */
const base = () => (process.env.SENDCLOUD_API || "https://panel.sendcloud.sc/api/v3").replace(/\/+$/, "");
export const sendcloudBranche = () => Boolean(process.env.SENDCLOUD_CLE_PUBLIQUE && process.env.SENDCLOUD_CLE_SECRETE);

export class EnvoiRefuse extends Error {
  constructor(
    message: string,
    public statut = 0,
  ) {
    super(message);
    this.name = "EnvoiRefuse";
  }
}

type Souci = { detail?: string; title?: string; message?: string; code?: string; source?: { pointer?: string } };

/** Ce que Sendcloud refuse, dans les mots de la page où ça se corrige. Du plus précis au plus vague : « to_address » est partout. */
const A_CORRIGER: [RegExp, string][] = [
  [/house.?number/i, "le numéro de la maison"],
  [/postal|zip/i, "le code postal"],
  [/phone/i, "le téléphone"],
  [/service.?point/i, "le point relais"],
  [/e-?mail/i, "l’adresse mail"],
  [/city/i, "la ville"],
  [/address|street/i, "l’adresse"],
];

function quoiCorriger(soucis: Souci[]) {
  const texte = soucis.map((s) => [s.source?.pointer, s.detail, s.message, s.title].join(" ")).join(" ");
  const quoi = A_CORRIGER.find(([mot]) => mot.test(texte))?.[1];
  if (!quoi) return "";
  return /from_address|sender/i.test(texte) ? `Corrigez ${quoi} de l’atelier, dans Réglages, Entreprise. ` : `Corrigez ${quoi} plus bas sur la commande, puis redemandez l’étiquette. `;
}

function expliquer(corps: unknown, statut: number) {
  const c = corps as { errors?: Souci[]; error?: { message?: string }; detail?: string } | null;
  const details = [...(c?.errors ?? []).map((e) => e.detail ?? e.message ?? e.title), c?.error?.message, c?.detail].filter(Boolean);
  if (statut === 401 || statut === 403) return "Sendcloud refuse les clés d’accès. Vérifiez-les dans le fichier de configuration du serveur.";
  if (statut === 409 || /duplicate|already exists/i.test(details.join(" ")))
    return "Sendcloud a déjà une étiquette pour cette commande. Imprimez-la depuis votre compte Sendcloud, puis notez ici le numéro de suivi.";
  if (statut === 402) return "Sendcloud demande de régler le paiement de votre compte avant de créer des étiquettes.";
  return details.length > 0 ? `${quoiCorriger(c?.errors ?? [])}Sendcloud répond\u00a0: ${details.join(" ")}` : `Sendcloud a répondu une erreur (${statut}).`;
}

async function appeler(chemin: string, { methode = "GET", corps, accepte = "application/json" }: { methode?: string; corps?: unknown; accepte?: string } = {}) {
  if (!sendcloudBranche()) throw new EnvoiRefuse("Sendcloud n’est pas encore branché.");
  const cles = Buffer.from(`${process.env.SENDCLOUD_CLE_PUBLIQUE}:${process.env.SENDCLOUD_CLE_SECRETE}`).toString("base64");
  const url = chemin.startsWith("http") ? chemin : `${base()}${chemin}`;
  let reponse: Response;
  try {
    reponse = await fetch(url, {
      method: methode,
      headers: { Authorization: `Basic ${cles}`, Accept: accepte, ...(corps ? { "Content-Type": "application/json" } : {}) },
      body: corps ? JSON.stringify(corps) : undefined,
      signal: AbortSignal.timeout(25_000),
      cache: "no-store",
    });
  } catch {
    throw new EnvoiRefuse("Sendcloud ne répond pas. Réessayez dans quelques minutes.");
  }
  if (!reponse.ok) throw new EnvoiRefuse(expliquer(await reponse.json().catch(() => null), reponse.status), reponse.status);
  return reponse;
}

const lireJson = async <T>(chemin: string, options?: Parameters<typeof appeler>[1]) => (await (await appeler(chemin, options)).json()) as T;

const enKilos = (grammes: number) => ({ value: (Math.max(1, grammes) / 1000).toFixed(3), unit: "kg" });

/* ---------- Options d'envoi ---------- */

export type OptionEnvoi = { code: string; nom: string; transporteur: string; mode: "domicile" | "relais"; prixCents: number | null };

type OptionBrute = {
  code: string;
  name?: string;
  carrier?: { code?: string; name?: string };
  functionalities?: { last_mile?: string };
  quotes?: { price?: { total?: { value?: string } } }[] | null;
};

/** Ce que Sendcloud propose pour un petit colis vers ce pays, du moins cher au plus cher. */
export async function optionsEnvoi(pays: Pays, grammes = 150): Promise<OptionEnvoi[]> {
  const { entreprise } = lireReglages();
  const { data } = await lireJson<{ data: OptionBrute[] | null }>("/shipping-options", {
    methode: "POST",
    corps: {
      from_address: { country_code: "BE", postal_code: entreprise.codePostal },
      to_address: { country_code: pays },
      parcels: [{ weight: enKilos(grammes) }],
      calculate_quotes: true,
    },
  });
  return (data ?? [])
    .map((o): OptionEnvoi => {
      const valeur = Number(o.quotes?.[0]?.price?.total?.value);
      return {
        code: o.code,
        nom: o.name ?? o.code,
        transporteur: o.carrier?.name ?? o.carrier?.code ?? o.code.split(":")[0]!,
        mode: /service_point|locker/.test(o.functionalities?.last_mile ?? "") ? "relais" : "domicile",
        prixCents: Number.isFinite(valeur) && valeur > 0 ? Math.round(valeur * 100) : null,
      };
    })
    .sort((a, b) => (a.prixCents ?? 1e9) - (b.prixCents ?? 1e9) || a.nom.localeCompare(b.nom));
}

const zoneDe = (pays: Pays) => lireReglages().livraison.zones.find((z) => z.pays === pays && z.actif);
/** Le code d'une option commence par celui du transporteur : « bpost:… », « mondial_relay:… ». */
const transporteurDe = (option: string) => option.split(":")[0]!;

/** Les modes proposés vers un pays. Un point relais demande une carte des relais, donc Sendcloud. */
export function modesPossibles(pays: Pays): ModeLivraison[] {
  const zone = zoneDe(pays);
  const { livraison } = lireReglages();
  return [
    ...(zone ? (["domicile"] as const) : []),
    ...(zone?.optionRelais && sendcloudBranche() ? (["relais"] as const) : []),
    ...(livraison.retrait ? (["retrait"] as const) : []),
  ];
}

/* ---------- Points relais ---------- */

type RelaisBrut = {
  id: number | string;
  name?: string;
  carrier?: { code?: string; name?: string } | string;
  address?: { street?: string; house_number?: string; postal_code?: string; city?: string; country_code?: string };
  distance?: number;
};

const NOMS_TRANSPORTEURS: Record<string, string> = {
  bpost: "bpost",
  mondial_relay: "Mondial Relay",
  colissimo: "Colissimo",
  chronopost: "Chronopost",
  dpd: "DPD",
  gls: "GLS",
  gls_be: "GLS",
  ups: "UPS",
  dhl: "DHL",
  postnl: "PostNL",
  colisprive: "Colis Privé",
  inpost: "InPost",
};
export const nomTransporteur = (code: string) => NOMS_TRANSPORTEURS[code] ?? code.replace(/_/g, " ").replace(/^./, (l) => l.toUpperCase());

const memoire = globalThis as unknown as { __relais?: Map<string, { fin: number; liste: PointRelais[] }> };
const relaisConnus = (memoire.__relais ??= new Map());

/** Les relais les plus proches d'un code postal, chez le transporteur choisi pour ce pays. */
export async function chercherRelais(pays: Pays, codePostal: string, ville = ""): Promise<PointRelais[]> {
  const option = zoneDe(pays)?.optionRelais;
  if (!option) return [];
  const transporteur = transporteurDe(option);
  const cle = [transporteur, pays, codePostal, ville.toLowerCase()].join("|");
  const connu = relaisConnus.get(cle);
  if (connu && connu.fin > Date.now()) return connu.liste;

  const recherche = new URLSearchParams({ country_code: pays, carrier_code: transporteur, address_postal_code: codePostal, radius: "15000", limit: "15" });
  if (ville) recherche.set("address_city", ville);
  const { data } = await lireJson<{ data: { results?: RelaisBrut[] } | RelaisBrut[] | null }>(`/service-points?${recherche}`);
  const bruts = Array.isArray(data) ? data : (data?.results ?? []);
  const liste = bruts
    .toSorted((a, b) => (a.distance ?? 0) - (b.distance ?? 0))
    .map((r): PointRelais => ({
      id: String(r.id),
      nom: r.name ?? "Point relais",
      rue: r.address?.street ?? "",
      numero: r.address?.house_number ?? "",
      codePostal: r.address?.postal_code ?? codePostal,
      ville: r.address?.city ?? ville,
      pays,
      transporteur: nomTransporteur(transporteur),
    }));
  if (relaisConnus.size > 500) relaisConnus.clear();
  relaisConnus.set(cle, { fin: Date.now() + 10 * 60_000, liste });
  return liste;
}

/* ---------- Étiquettes ---------- */

/** Poids du colis : les bijoux, l'emballage, et une estimation pour les colliers composés. */
export function poidsColis(c: CommandeComplete) {
  const ids = c.lignes.flatMap((l) => l.varianteId ?? []);
  const poids = new Map(
    ids.length === 0
      ? []
      : bd()
          .select({ id: t.variantes.id, g: t.bijoux.poidsGrammes })
          .from(t.variantes)
          .innerJoin(t.bijoux, eq(t.bijoux.id, t.variantes.bijouId))
          .where(inArray(t.variantes.id, ids))
          .all()
          .map((l) => [l.id, l.g]),
  );
  const contenu = c.lignes.reduce(
    (s, l) => s + l.quantite * (l.details ? 15 + Math.round(l.details.composition.perles.length * 1.5) : (poids.get(l.varianteId ?? 0) ?? 40)),
    0,
  );
  return contenu + lireReglages().livraison.emballageGrammes;
}

type ColisBrut = {
  id: number | string;
  tracking_number?: string;
  tracking_url?: string;
  status?: { code?: string; message?: string };
  documents?: { type?: string; link?: string }[];
  label_file?: string | null;
};
type EnvoiBrut = { id: number | string; carrier?: { code?: string; name?: string }; errors?: Souci[]; parcels?: ColisBrut[] };

const fichierEtiquette = (c: Pick<Commande, "id">) => `commande-${c.id}.pdf`;

/** Avec son indicatif, un portable belge reste belge même vers la France. Illisible, on s'en passe : l'étiquette compte plus. */
function numeroPour(telephone: string, pays: CodePays) {
  const numero = telephoneInternational(telephone, pays);
  return numero ? { phone_number: numero } : {};
}

async function telechargerEtiquette(colis: ColisBrut) {
  if (colis.label_file) return Buffer.from(colis.label_file, "base64");
  const reponse = await appeler(`/parcels/${colis.id}/documents/label?paper_size=A6`, { accepte: "application/pdf" });
  return Buffer.from(await reponse.arrayBuffer());
}

const enCours = new Set<number>();
/** L'étiquette est en train de se faire : elle part avec l'adresse d'avant. */
export const etiquetteEnCours = (commandeId: number) => enCours.has(commandeId);
const unDePlus = sql`${t.commandes.essaiEnvoi} + 1`;

/**
 * Achète l'étiquette et l'enregistre. Un double clic n'en achète pas deux : la référence est unique
 * chez Sendcloud, et on ne relance jamais la demande tout seul. Elle ne change que si l'étiquette
 * précédente est annulée ou refusée pour de bon ; après une coupure de réseau, elle reste la même.
 */
export async function creerEtiquette(commandeId: number): Promise<CommandeComplete> {
  const c = commandeParId(commandeId);
  if (!c || !["payee", "prete"].includes(c.statut)) throw new EnvoiRefuse("Cette commande n’est plus à préparer.");
  if (c.etiquette) return c;
  if (!c.adresse) throw new EnvoiRefuse("Cette commande n’a pas d’adresse d’envoi.");
  const pays = (c.modeLivraison === "relais" ? c.relais?.pays : c.adresse.pays) ?? "BE";
  const zone = zoneDe(pays);
  const option = c.modeLivraison === "relais" ? zone?.optionRelais : zone?.optionDomicile;
  if (!option) throw new EnvoiRefuse("Choisissez d’abord un transporteur pour ce pays, dans Réglages, Livraison.");
  if (enCours.has(c.id)) throw new EnvoiRefuse("L’étiquette est déjà en route. Patientez un instant.");

  const { entreprise: e } = lireReglages();
  const depart = separerNumero(e.rue);
  if (!depart.rue || !depart.numero || !e.codePostal) throw new EnvoiRefuse("Complétez d’abord l’adresse de l’atelier, dans Réglages, Entreprise.");

  enCours.add(c.id);
  try {
    const { data } = await lireJson<{ data: EnvoiBrut }>("/shipments/announce", {
      methode: "POST",
      corps: {
        from_address: {
          name: e.gerante,
          company_name: e.nom,
          address_line_1: depart.rue,
          house_number: depart.numero,
          postal_code: e.codePostal,
          city: e.ville,
          country_code: "BE",
          ...numeroPour(e.telephone, "BE"),
          ...(e.email ? { email: e.email } : {}),
        },
        to_address: {
          name: nomSurColis(c),
          address_line_1: c.adresse.rue,
          house_number: c.adresse.numero,
          ...(c.adresse.boite ? { address_line_2: `Boîte ${c.adresse.boite}` } : {}),
          postal_code: c.adresse.codePostal,
          city: c.adresse.ville,
          country_code: c.adresse.pays,
          ...numeroPour(c.telephone, c.adresse.pays),
          email: c.email,
        },
        ship_with: { type: "shipping_option_code", properties: { shipping_option_code: option } },
        parcels: [{ weight: enKilos(poidsColis(c)) }],
        order_number: String(c.numero),
        external_reference_id: `ccm-${c.jeton.slice(0, 20)}${c.essaiEnvoi ? `-${c.essaiEnvoi}` : ""}`,
        total_order_price: { value: (c.totalCents / 100).toFixed(2), currency: "EUR" },
        label_details: { mime_type: "application/pdf", dpi: 72 },
        ...(c.modeLivraison === "relais" && c.relais ? { to_service_point: { id: c.relais.id } } : {}),
      },
    });

    const colis = data.parcels?.[0];
    // Sendcloud peut répondre « créé » alors que le transporteur a refusé : l'étiquette n'existe pas.
    if (!colis || data.errors?.length || colis.status?.code === "ANNOUNCEMENT_FAILED") {
      bd().update(t.commandes).set({ essaiEnvoi: unDePlus }).where(eq(t.commandes.id, c.id)).run();
      throw new EnvoiRefuse(expliquer({ errors: data.errors }, 422));
    }

    // On note l'envoi avant de télécharger : si le PDF tarde, l'achat n'est pas perdu.
    bd()
      .update(t.commandes)
      .set({
        envoiId: String(data.id),
        colisId: String(colis.id),
        transporteur: nomTransporteur(data.carrier?.code ?? transporteurDe(option)),
        numeroSuivi: colis.tracking_number ?? null,
        lienSuivi: colis.tracking_url ?? null,
      })
      .where(eq(t.commandes.id, c.id))
      .run();
    await rangerEtiquette(c.id, await telechargerEtiquette(colis));
    return commandeParId(c.id)!;
  } finally {
    enCours.delete(c.id);
  }
}

async function rangerEtiquette(commandeId: number, pdf: Buffer) {
  await fs.mkdir(dossierEtiquettes(), { recursive: true });
  const nom = fichierEtiquette({ id: commandeId });
  await fs.writeFile(path.join(dossierEtiquettes(), nom), pdf);
  bd().update(t.commandes).set({ etiquette: nom }).where(eq(t.commandes.id, commandeId)).run();
}

/** Le PDF de l'étiquette. S'il manque sur le disque, on le redemande à Sendcloud. */
export async function lireEtiquette(c: Pick<Commande, "id" | "etiquette" | "colisId">): Promise<Buffer | null> {
  if (!c.colisId) return null;
  const garde = c.etiquette ? await fs.readFile(path.join(dossierEtiquettes(), fichierEtiquette(c))).catch(() => null) : null;
  if (garde) return garde;
  const pdf = await telechargerEtiquette({ id: c.colisId });
  await rangerEtiquette(c.id, pdf);
  return pdf;
}

export const effacerFichierEtiquette = (c: Pick<Commande, "id">) => fs.rm(path.join(dossierEtiquettes(), fichierEtiquette(c)), { force: true });

/**
 * Annule l'étiquette. Renvoie faux si Sendcloud ne peut plus la reprendre, parce qu'elle a servi ou qu'elle
 * n'existe plus chez lui : on l'oublie quand même, sinon la commande ne pourrait plus jamais partir.
 */
export async function annulerEtiquette(c: Pick<Commande, "id" | "envoiId">) {
  let reprise = true;
  try {
    if (c.envoiId) await appeler(`/shipments/${encodeURIComponent(c.envoiId)}/cancel`, { methode: "POST" });
  } catch (e) {
    if (!(e instanceof EnvoiRefuse) || ![400, 404, 409, 410, 422].includes(e.statut)) throw e;
    reprise = false;
  }
  await effacerFichierEtiquette(c);
  bd()
    .update(t.commandes)
    .set({ ...SANS_ENVOI, essaiEnvoi: unDePlus })
    .where(eq(t.commandes.id, c.id))
    .run();
  return reprise;
}

/* ---------- Suivi ---------- */

/** Vérifie que l'avis vient bien de Sendcloud : la signature se calcule avec la clé secrète. */
export function signatureValable(corps: string, signature: string | null) {
  const secret = process.env.SENDCLOUD_CLE_SECRETE;
  if (!secret || !signature) return false;
  const attendue = crypto.createHmac("sha256", secret).update(corps).digest();
  const recue = Buffer.from(signature, "hex");
  return recue.length === attendue.length && crypto.timingSafeEqual(recue, attendue);
}

export type Etape = "en_route" | "livre" | "souci" | null;

/** Traduit les phrases de Sendcloud en trois étapes utiles. Le reste ne change rien pour nous. */
export function etapeDuColis(message: string): Etape {
  const m = message.toLowerCase();
  if (/^(delivered|shipment collected by customer)/.test(m)) return "livre";
  if (/unable to deliver|refused by recipient|returned to sender|address invalid|error collecting/.test(m)) return "souci";
  if (/en route|sorting cent|^sorted|being sorted|picked up by driver|awaiting customer pickup|delivery attempt/.test(m)) return "en_route";
  return null;
}

export const commandeDuColis = (colisId: string) => bd().select().from(t.commandes).where(eq(t.commandes.colisId, colisId)).get();
