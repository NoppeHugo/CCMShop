import "server-only";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { bd, t } from "@/db";
import { jourCivil } from "@/outils/format";
import { tvaComprise } from "./prix";

/** Une vente compte dès qu'elle est payée. Un remboursement partiel est déduit, un total ne laisse rien. */
const PAYEES = ["payee", "prete", "expediee", "livree", "remboursee"] as const;

/** Seuil européen de ventes à distance hors Belgique, hors TVA, au-delà duquel la TVA du pays d'arrivée s'applique. */
export const SEUIL_OSS_CENTS = 1_000_000;

type Vente = {
  id: number;
  mois: string;
  jour: string;
  canal: "site" | "marche";
  netCents: number;
  campagneId: number | null;
  pays: string;
  tauxTva: number;
};

/**
 * Toutes les ventes depuis un jour donné, montants nets de remboursement.
 * Les dates civiles se calculent à Bruxelles : une vente du 31 à 23 h 30 reste une vente du 31.
 */
function ventesDepuis(jourDebut: string): Vente[] {
  // Marge d'un jour : le filtre SQL est en UTC, le tri fin se fait en heure belge.
  const borne = new Date(new Date(`${jourDebut}T00:00:00Z`).getTime() - 86_400_000);
  return bd()
    .select()
    .from(t.commandes)
    .where(and(inArray(t.commandes.statut, [...PAYEES]), sql`${t.commandes.payeeLe} >= ${Math.floor(borne.getTime() / 1000)}`))
    .all()
    .map((c) => {
      const jour = jourCivil(c.payeeLe!);
      return {
        id: c.id,
        jour,
        mois: jour.slice(0, 7),
        canal: c.canal,
        netCents: c.totalCents - c.rembourseCents,
        campagneId: c.campagneId,
        pays: c.adresse?.pays ?? c.relais?.pays ?? "BE",
        tauxTva: c.tauxTva,
      };
    })
    .filter((v) => v.jour >= jourDebut);
}

const moisPrecedent = (mois: string, recul = 1) => {
  const [a, m] = mois.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(a, m - 1 - recul, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

export type Mois = { mois: string; siteCents: number; marcheCents: number; totalCents: number; nombre: number };

/** Les douze derniers mois, y compris ceux où rien ne s'est vendu. */
export function ventesParMois(nombre = 12, maintenant = new Date()): Mois[] {
  const courant = jourCivil(maintenant).slice(0, 7);
  const mois = Array.from({ length: nombre }, (_, i) => moisPrecedent(courant, nombre - 1 - i));
  const table = new Map(mois.map((m) => [m, { mois: m, siteCents: 0, marcheCents: 0, totalCents: 0, nombre: 0 }]));
  for (const v of ventesDepuis(`${mois[0]}-01`)) {
    const l = table.get(v.mois);
    if (!l) continue;
    if (v.canal === "site") l.siteCents += v.netCents;
    else l.marcheCents += v.netCents;
    l.totalCents += v.netCents;
    if (v.netCents > 0) l.nombre++;
  }
  return [...table.values()];
}

/** Une année en trois chiffres : ce qui est entré, la TVA dedans, et combien de ventes. */
export function bilanAnnee(annee: number) {
  const ventes = ventesDepuis(`${annee}-01-01`).filter((v) => v.jour.startsWith(`${annee}-`) && v.netCents > 0);
  return {
    totalCents: ventes.reduce((s, v) => s + v.netCents, 0),
    tvaCents: ventes.reduce((s, v) => s + tvaComprise(v.netCents, v.tauxTva), 0),
    nombre: ventes.length,
  };
}

/** Le total du jour, pour l'écran d'accueil et la caisse du marché. */
export function ventesDuJour(maintenant = new Date()) {
  const jour = jourCivil(maintenant);
  const ventes = ventesDepuis(jour).filter((v) => v.jour === jour && v.netCents > 0);
  const total = (canal: Vente["canal"]) => ventes.filter((v) => v.canal === canal).reduce((s, v) => s + v.netCents, 0);
  return { siteCents: total("site"), marcheCents: total("marche"), nombre: ventes.length };
}

/** Ce qui part le mieux, tous canaux confondus. */
export function meilleuresVentes(limite = 8) {
  return bd()
    .select({
      nom: t.lignes.nom,
      genre: t.lignes.genre,
      photo: sql<string | null>`max(${t.lignes.photo})`,
      quantite: sql<number>`sum(${t.lignes.quantite})`,
      totalCents: sql<number>`sum(${t.lignes.quantite} * ${t.lignes.prixCents})`,
    })
    .from(t.lignes)
    .innerJoin(t.commandes, eq(t.commandes.id, t.lignes.commandeId))
    .where(and(inArray(t.commandes.statut, PAYEES.filter((s) => s !== "remboursee")), sql`${t.lignes.genre} <> 'creation'`))
    .groupBy(t.lignes.nom, t.lignes.genre)
    .orderBy(desc(sql`sum(${t.lignes.quantite})`), desc(sql`sum(${t.lignes.quantite} * ${t.lignes.prixCents})`))
    .limit(limite)
    .all();
}

/** Les perles les plus demandées dans les colliers composés : ce qu'il faut racheter en premier. */
export function perlesFavorites(limite = 8) {
  const total = new Map<number, { nom: string; nombre: number }>();
  for (const l of bd()
    .select({ details: t.lignes.details, quantite: t.lignes.quantite })
    .from(t.lignes)
    .innerJoin(t.commandes, eq(t.commandes.id, t.lignes.commandeId))
    .where(and(eq(t.lignes.genre, "creation"), inArray(t.commandes.statut, PAYEES.filter((s) => s !== "remboursee"))))
    .all())
    for (const p of l.details?.aPreparer ?? []) {
      const deja = total.get(p.id) ?? { nom: p.nom, nombre: 0 };
      total.set(p.id, { nom: p.nom, nombre: deja.nombre + p.nombre * l.quantite });
    }
  return [...total.entries()]
    .map(([id, v]) => ({ id, ...v }))
    .sort((a, b) => b.nombre - a.nombre)
    .slice(0, limite);
}

/** Ventes de l'année expédiées ailleurs dans l'Union, hors TVA. */
export function ventesHorsBelgique(annee = Number(jourCivil().slice(0, 4))) {
  return ventesDepuis(`${annee}-01-01`)
    .filter((v) => v.canal === "site" && v.pays !== "BE" && v.jour.startsWith(String(annee)))
    .reduce((s, v) => s + v.netCents - tvaComprise(v.netCents, v.tauxTva), 0);
}

/* ---------- Export pour la comptabilité ---------- */

const champ = (v: string | number) => {
  const s = String(v);
  // Un tableur exécute ce qui commence par = + - @ : on neutralise les textes venus des clients.
  const sur = typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n\r]/.test(sur) ? `"${sur.replace(/"/g, '""')}"` : sur;
};
const montant = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

const LIBELLE_PAIEMENT = { en_ligne: "En ligne", especes: "Espèces", carte: "Carte", autre: "Autre", demonstration: "Démonstration" };

/** Un fichier que le tableur belge ouvre d'un clic : point-virgule, virgule décimale, accents intacts. Sans les commandes d'essai. */
export function exporterCsv(debut: string, fin: string) {
  const lignes: (string | number)[][] = [
    ["Date", "Document", "Commande", "Canal", "Client", "Pays", "Hors TVA", "TVA", "Taux TVA", "Total TVAC", "Paiement"],
  ];
  const factures = bd()
    .select({ facture: t.factures, commande: t.commandes })
    .from(t.factures)
    .innerJoin(t.commandes, eq(t.commandes.id, t.factures.commandeId))
    .where(ne(t.commandes.paiement, "demonstration"))
    .orderBy(asc(t.factures.emiseLe), asc(t.factures.id))
    .all();
  const ventes = bd()
    .select()
    .from(t.commandes)
    .where(and(eq(t.commandes.canal, "marche"), eq(t.commandes.statut, "livree")))
    .orderBy(asc(t.commandes.payeeLe))
    .all();

  const sorties: { jour: string; ligne: (string | number)[] }[] = [];
  for (const { facture: f, commande: c } of factures) {
    const d = f.donnees;
    sorties.push({
      jour: jourCivil(f.emiseLe),
      ligne: [
        jourCivil(f.emiseLe),
        f.numero,
        c.numero ?? "",
        "Site",
        d.client.nom,
        c.adresse?.pays ?? "BE",
        montant(d.totalCents - d.tvaCents),
        montant(d.tvaCents),
        `${d.tauxTva / 100}\u00a0%`,
        montant(d.totalCents),
        LIBELLE_PAIEMENT[c.paiement],
      ],
    });
  }
  for (const c of ventes)
    sorties.push({
      jour: jourCivil(c.payeeLe!),
      ligne: [
        jourCivil(c.payeeLe!),
        "Vente au marché",
        c.numero ?? "",
        "Marché",
        "",
        "BE",
        montant(c.totalCents - c.tvaCents),
        montant(c.tvaCents),
        `${c.tauxTva / 100}\u00a0%`,
        montant(c.totalCents),
        LIBELLE_PAIEMENT[c.paiement],
      ],
    });
  sorties
    .filter((s) => s.jour >= debut && s.jour <= fin)
    .sort((a, b) => a.jour.localeCompare(b.jour))
    .forEach((s) => lignes.push(s.ligne));
  return "\ufeff" + lignes.map((l) => l.map(champ).join(";")).join("\r\n") + "\r\n";
}
