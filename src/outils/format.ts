/** Mise en forme : utilisable côté serveur comme dans le navigateur. */

const FUSEAU = "Europe/Brussels";
const INSECABLE = "\u00a0";

const euros = new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR" });
const eurosRonds = new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

/** Node et les navigateurs n'emploient pas tous la même espace : on n'en garde qu'une. */
const uneEspace = (s: string) => s.replace(/\u202f/g, INSECABLE);

/** 3450 devient « 34,50 € », 3000 devient « 30 € ». */
export function prix(cents: number) {
  return uneEspace((cents % 100 === 0 ? eurosRonds : euros).format(cents / 100));
}

/** Toujours deux décimales : factures et colonnes de chiffres. */
export function prixExact(cents: number) {
  return uneEspace(euros.format(cents / 100));
}

/** Un jour civil (« 2027-01-31 ») se lit à midi, pour ne jamais glisser au jour d'à côté. Un instant complet se lit tel quel. */
const enDate = (v: Date | string) => (typeof v === "string" ? new Date(v.length === 10 ? `${v}T12:00:00Z` : v) : v);

/** Le premier du mois s'écrit « 1er », ce que le navigateur ne sait pas. */
const ecrireDate = (v: Date | string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("fr-BE", { timeZone: FUSEAU, ...options }).format(enDate(v)).replace(/^1(?=\s|$)/, "1er");

export const dateLongue = (v: Date | string) => ecrireDate(v, { day: "numeric", month: "long", year: "numeric" });

export const dateCourte = (v: Date | string) => ecrireDate(v, { day: "numeric", month: "short" });

export const dateHeure = (v: Date) =>
  ecrireDate(v, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** Pareil avec l'année : un accusé de réception se garde longtemps. */
export const dateHeureComplete = (v: Date) => ecrireDate(v, { dateStyle: "long", timeStyle: "short" });

/** « 14 février », pour une date qui revient chaque année. */
export const jourAnnuel = (jour: number, mois: number) => ecrireDate(new Date(Date.UTC(2028, mois - 1, jour, 12)), { day: "numeric", month: "long" });

/** Jour civil à Bruxelles, AAAA-MM-JJ. */
export function jourCivil(v: Date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: FUSEAU }).format(v);
}

/** L'instant où ce jour commence, à Bruxelles : l'heure d'été ou d'hiver se règle toute seule. */
export function minuit(jour: string) {
  const ete = new Date(`${jour}T00:00:00+02:00`);
  return jourCivil(ete) === jour ? ete : new Date(`${jour}T00:00:00+01:00`);
}

/** Le même jour, plus ou moins quelques jours. */
export const decalerJour = (jour: string, combien: number) => new Date(Date.parse(`${jour}T12:00:00Z`) + combien * 86_400_000).toISOString().slice(0, 10);

/** La dernière seconde d'un jour, à Bruxelles : « jusqu'au 31 » comprend le 31. */
export const finDuJour = (jour: string) => new Date(minuit(decalerJour(jour, 1)).getTime() - 1000);

/** « du 5 au 7 décembre 2026 » */
export function periode(debut: string, fin: string) {
  if (debut === fin) return dateLongue(debut);
  if (debut.slice(0, 7) === fin.slice(0, 7)) return `du ${ecrireDate(debut, { day: "numeric" })} au ${dateLongue(fin)}`;
  if (debut.slice(0, 4) === fin.slice(0, 4))
    return `du ${ecrireDate(debut, { day: "numeric", month: "long" })} au ${dateLongue(fin)}`;
  return `du ${dateLongue(debut)} au ${dateLongue(fin)}`;
}

/** « il y a 8 h », d'un seul tenant : rien ne passe à la ligne au milieu. */
const depuis = (n: number, unite: string) => ["il", "y", "a", n, unite].join(INSECABLE);

export function ilYa(v: Date, maintenant = new Date()) {
  const min = Math.round((maintenant.getTime() - v.getTime()) / 60000);
  if (min < 1) return "à l’instant";
  if (min < 60) return depuis(min, "min");
  const h = Math.round(min / 60);
  if (h < 24) return depuis(h, "h");
  const j = Math.round(h / 24);
  if (j === 1) return "hier";
  return j < 30 ? depuis(j, "jours") : `le ${dateLongue(v)}`;
}

/** Les textes tapés au téléphone : un « ? » ou un « 17 h » ne se retrouve pas seul au début d'une ligne, et les apostrophes sont rondes. */
export const enFrancais = (texte: string) =>
  texte
    .replace(/(?<=\p{L})'(?=[\p{L}\d«])/gu, "’")
    .replace(/ (?=[?!:;»](?:\s|$|[)"”]))/g, INSECABLE)
    .replace(/« /g, `«${INSECABLE}`)
    .replace(/(?<=\d) (?=(?:h|cm|mm|m|g|€|%)(?![\p{L}\d]))/gu, INSECABLE);

export function pluriel(n: number, singulier: string, auPluriel = `${singulier}s`) {
  return `${n}${INSECABLE}${Math.abs(n) >= 2 ? auPluriel : singulier}`;
}

/** « 3 × Rouge fraise », d'un seul tenant : le nombre ne reste pas seul au bout d'une ligne. */
export const quantiteDe = (nombre: number, nom: string) => `${nombre}${INSECABLE}×${INSECABLE}${nom}`;

/** Pareil dans une phrase, où un seul article s'appelle simplement par son nom. */
export const nommer = (nombre: number, nom: string) => (nombre > 1 ? quantiteDe(nombre, nom) : nom);

/** « 34,50 », « 34.5 € » ou « 34 » donnent 3450, 3450 et 3400. Renvoie null si ce n'est pas un montant. */
export function lirePrix(saisie: string): number | null {
  const propre = saisie.replace(/[\s€]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(propre)) return null;
  return Math.round(Number(propre) * 100);
}

export function slugifier(texte: string) {
  const propre = texte
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return propre || "bijou";
}

export const NOMS_PAYS: Record<string, string> = {
  BE: "Belgique",
  FR: "France",
  LU: "Luxembourg",
  NL: "Pays-Bas",
};

/** Un texte venu de l'extérieur, prêt à entrer dans du HTML ou du SVG. */
export const echapper = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** « Anne, Paul et Zoé » */
export const enumerer = (mots: string[]) =>
  mots.length < 2 ? (mots[0] ?? "") : `${mots.slice(0, -1).join(", ")} et ${mots.at(-1)}`;
