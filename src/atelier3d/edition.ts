/**
 * Les gestes de l'atelier : enfiler, remplacer, déplacer, répéter…
 * Rien que du calcul. Chaque geste rend un nouveau collier, ou null s'il n'est pas possible.
 */
import { compter, index, longueurDisponible, longueurOccupee, type Atelier, type Fourniture } from "@/metier/composition";
import { clarte, teinte } from "@/outils/couleur";
import type { Composition } from "@/outils/types";

export type PerlePosee = { id: number; cle: number };

export type Edition = {
  rang: PerlePosee[];
  longueurCm: number;
  filId: number;
  fermoirId: number;
  pendentifId: number | null;
  /** Ce qu'on fait d'un côté se fait aussi de l'autre. */
  miroir: boolean;
};

export type Contexte = { atelier: Atelier; parId: Map<number, Fourniture> };

const MAXIMUM = 600;

export const contexte = (atelier: Atelier): Contexte => ({ atelier, parId: index(atelier.fournitures) });

export const enComposition = (e: Edition): Composition => ({
  v: 1,
  longueurCm: e.longueurCm,
  filId: e.filId,
  fermoirId: e.fermoirId,
  perles: e.rang.map((p) => p.id),
  pendentifId: e.pendentifId,
});

export const estSymetrique = (ids: number[]) => ids.every((id, i) => id === ids[ids.length - 1 - i]);

const ids = (e: Edition) => e.rang.map((p) => p.id);

/** Garde les perles déjà posées et donne une clé neuve à celles qui arrivent. */
function avecRang(e: Edition, rang: (PerlePosee | number)[]): Edition {
  let cle = e.rang.reduce((m, p) => Math.max(m, p.cle), 0);
  return { ...e, rang: rang.map((p) => (typeof p === "number" ? { id: p, cle: ++cle } : p)) };
}

const assezDePlace = (e: Edition, { parId }: Contexte) => {
  const c = enComposition(e);
  return longueurOccupee(c, parId) <= longueurDisponible(c) + 0.01;
};

const assezDeStock = (e: Edition, { parId }: Contexte) => [...compter(ids(e))].every(([id, n]) => (parId.get(id)?.stock ?? 0) >= n);

const possible = (e: Edition, ctx: Contexte) => e.rang.length <= MAXIMUM && assezDePlace(e, ctx) && assezDeStock(e, ctx);
const siPossible = (e: Edition, ctx: Contexte) => (possible(e, ctx) ? e : null);

/** Enlève des perles aux bouts jusqu'à ce que le collier tienne. */
function rogner(e: Edition, ctx: Contexte): { edition: Edition; enlevees: number } {
  let edition = e;
  while (edition.rang.length > 0 && !possible(edition, ctx)) edition = { ...edition, rang: edition.rang.slice(edition.miroir ? 1 : 0, -1) };
  return { edition, enlevees: e.rang.length - edition.rang.length };
}

/** Premier état de la table : un collier existant, quelques perles, ou juste un fil et un fermoir. */
export function commencer(c: Partial<Composition> | null, ctx: Contexte): Edition {
  const { fournitures, longueurs } = ctx.atelier;
  const choisir = (id: number | null | undefined, type: Fourniture["type"]) =>
    (id && ctx.parId.get(id)?.type === type ? id : fournitures.find((f) => f.type === type && f.stock > 0)?.id) ?? 0;
  const perles = (c?.perles ?? []).filter((id) => ctx.parId.get(id)?.type === "perle").slice(0, MAXIMUM);
  const pendentif = c?.pendentifId ? ctx.parId.get(c.pendentifId) : undefined;
  const longueurCm = c?.longueurCm && longueurs.includes(c.longueurCm) ? c.longueurCm : longueurs.includes(45) ? 45 : (longueurs[0] ?? 45);
  return rogner(
    {
      rang: perles.map((id, i) => ({ id, cle: i + 1 })),
      longueurCm,
      filId: choisir(c?.filId, "fil"),
      fermoirId: choisir(c?.fermoirId, "fermoir"),
      pendentifId: pendentif?.type === "pendentif" && pendentif.stock > 0 ? pendentif.id : null,
      miroir: estSymetrique(perles),
    },
    ctx,
  ).edition;
}

const parPaire = (e: Edition) => e.miroir && (e.rang.length > 0 || e.pendentifId !== null);

export const ajouter = (e: Edition, ctx: Contexte, id: number) => siPossible(avecRang(e, parPaire(e) ? [id, ...e.rang, id] : [...e.rang, id]), ctx);

/** Pourquoi cette perle ne peut pas être enfilée maintenant. Null si elle peut l'être. */
export function empechement(e: Edition, ctx: Contexte, id: number, choisie: number | null): string | null {
  if ((choisie === null ? ajouter(e, ctx, id) : remplacer(e, ctx, choisie, id)) !== null) return null;
  const f = ctx.parId.get(id);
  if (!f || f.stock <= 0) return "Plus en stock pour le moment.";
  const reste = f.stock - (compter(ids(e)).get(id) ?? 0);
  if (reste <= 0) return `Vous avez déjà pris les ${f.stock} «\u00a0${f.nom}\u00a0» du bocal.`;
  if (reste === 1 && parPaire(e)) return `Il ne reste qu’une «\u00a0${f.nom}\u00a0». Coupez le miroir pour la placer.`;
  return "Le fil est plein. Enlevez une perle, ou prenez un collier plus long.";
}

export function remplacer(e: Edition, ctx: Contexte, i: number, id: number) {
  if (!e.rang[i]) return null;
  const rang: (PerlePosee | number)[] = [...e.rang];
  rang[i] = id;
  if (e.miroir) rang[e.rang.length - 1 - i] = id;
  return siPossible(avecRang(e, rang), ctx);
}

export function enlever(e: Edition, i: number): Edition {
  const autre = e.miroir ? e.rang.length - 1 - i : i;
  return { ...e, rang: e.rang.filter((_, j) => j !== i && j !== autre) };
}

export function dupliquer(e: Edition, ctx: Contexte, i: number) {
  const p = e.rang[i];
  if (!p) return null;
  const autre = e.rang.length - 1 - i;
  const rang = e.rang.flatMap((q, j): (PerlePosee | number)[] => {
    if (j === i) return e.miroir && i > autre ? [q.id, q] : [q, q.id];
    if (e.miroir && j === autre) return i < autre ? [q.id, q] : [q, q.id];
    return [q];
  });
  return siPossible(avecRang(e, rang), ctx);
}

/** Échange une perle avec sa voisine. En miroir, celle du milieu reste au milieu. */
export function deplacer(e: Edition, i: number, sens: -1 | 1): Edition | null {
  const n = e.rang.length;
  const vers = i + sens;
  if (vers < 0 || vers >= n) return null;
  const rang = [...e.rang];
  const echanger = (a: number, b: number) => ([rang[a], rang[b]] = [rang[b]!, rang[a]!]);
  if (e.miroir) {
    const milieu = (n - 1) / 2;
    if (i === milieu || vers === milieu || vers === n - 1 - i) return null;
    echanger(n - 1 - i, n - 1 - vers);
  }
  echanger(i, vers);
  return { ...e, rang };
}

/** Refait le même motif jusqu'au bout du fil. */
export function repeter(e: Edition, ctx: Contexte): Edition | null {
  const motif = ids(e);
  if (motif.length === 0) return null;
  let suite = e;
  for (;;) {
    const plus = siPossible(avecRang(suite, [...suite.rang, ...motif]), ctx);
    if (!plus) return suite === e ? null : suite;
    suite = plus;
  }
}

function battre<T>(liste: T[], alea: () => number): T[] {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(alea() * (i + 1));
    [l[i], l[j]] = [l[j]!, l[i]!];
  }
  return l;
}

export function melanger(e: Edition, alea: () => number = Math.random): Edition | null {
  if (new Set(ids(e)).size < 2) return null;
  if (!e.miroir) return { ...e, rang: battre(e.rang, alea) };
  const n = e.rang.length;
  const cote = battre(Array.from({ length: Math.floor(n / 2) }, (_, i) => i), alea);
  const milieu = n % 2 ? [e.rang[(n - 1) / 2]!] : [];
  return { ...e, rang: [...cote.map((i) => e.rang[i]!), ...milieu, ...cote.toReversed().map((i) => e.rang[n - 1 - i]!)] };
}

export function basculerMiroir(e: Edition, ctx: Contexte): { edition: Edition; enlevees: number } | null {
  if (e.miroir) return { edition: { ...e, miroir: false }, enlevees: 0 };
  if (estSymetrique(ids(e))) return { edition: { ...e, miroir: true }, enlevees: 0 };
  // On garde le début du collier et on le recopie de l'autre côté ; à défaut de stock, la fin.
  const n = e.rang.length;
  const moitie = Math.floor(n / 2);
  const debut = [...e.rang.slice(0, n - moitie), ...ids(e).slice(0, moitie).toReversed()];
  const fin = [...ids(e).slice(n - moitie).toReversed(), ...e.rang.slice(moitie)];
  for (const rang of [debut, fin]) {
    const edition = { ...avecRang(e, rang), miroir: true };
    if (assezDeStock(edition, ctx)) return rogner(edition, ctx);
  }
  return null;
}

export const changerLongueur = (e: Edition, ctx: Contexte, longueurCm: number) => rogner({ ...e, longueurCm }, ctx);

/** Le pendentif prend la place du milieu : en miroir, la perle qui s'y trouve la lui laisse. */
export function choisirPendentif(e: Edition, ctx: Contexte, pendentifId: number | null) {
  const n = e.rang.length;
  const cede = pendentifId !== null && e.pendentifId === null && e.miroir && n % 2 === 1;
  const suite = rogner({ ...e, pendentifId, rang: cede ? e.rang.filter((_, i) => i !== (n - 1) / 2) : e.rang }, ctx);
  return { edition: suite.edition, enlevees: suite.enlevees };
}

/* ---------- La surprise ---------- */

const estNeutre = (f: Fourniture) => ["metal", "nacre", "bois"].includes(f.finition) || teinte(f.couleur1).s < 0.12 || clarte(f.couleur1) > 0.9 || clarte(f.couleur1) < 0.03;

/** De 0 à 1 : à quel point deux perles vont ensemble, d'après le cercle des couleurs. */
function accord(a: Fourniture, b: Fourniture) {
  if (estNeutre(a) || estNeutre(b)) return 0.75;
  const ecart = Math.abs(teinte(a.couleur1).t - teinte(b.couleur1).t);
  const angle = Math.min(ecart, 360 - ecart);
  const teintes = angle < 40 ? 0.85 : angle > 145 ? 0.8 : angle > 95 ? 0.65 : 0.25;
  return Math.min(1, teintes + Math.abs(clarte(a.couleur1) - clarte(b.couleur1)) * 0.3);
}

/** Compose un collier au hasard, mais pas n'importe comment : une vedette, deux amies, une petite perle entre. */
export function surprise(e: Edition, ctx: Contexte, alea: () => number = Math.random): Edition {
  const tirer = <T>(liste: T[]) => liste[Math.floor(alea() * liste.length)];
  const perles = ctx.atelier.fournitures.filter((f) => f.type === "perle" && f.stock > 0);
  const petites = perles.filter((p) => p.longueurMm <= 5.5 && p.stock >= 12);
  const autres = perles.filter((p) => p.longueurMm > 5.5);
  const vedette = tirer(autres.length > 0 ? autres : perles);
  if (!vedette) return e;
  const amie = (deja: Fourniture[]) =>
    battre(autres.filter((p) => !deja.includes(p) && p.stock >= 4), alea)
      .slice(0, 9)
      .sort((a, b) => Math.min(...deja.map((d) => accord(d, b))) - Math.min(...deja.map((d) => accord(d, a))))[0] ?? vedette;
  const a = amie([vedette]);
  const b = amie([vedette, a]);
  const petite = tirer(petites) ?? b;

  // Du milieu vers le bout ; la partie entre crochets se répète.
  const [ouverture, motif, remplissage] = tirer([
    [[], [petite, a, petite, vedette], 0.97],
    [[petite], [a, petite, a, petite, b, petite, vedette, petite], 0.97],
    [[a, b, a], [petite], 0.75],
    [[petite, a, petite, b, petite], [], 1],
    [[a, a, b, b], [petite, petite, petite, a], 0.9],
    [[a, b], [a, petite, petite, b, petite, petite], 0.62],
  ] as [Fourniture[], Fourniture[], number][])!;

  const place = (longueurDisponible(enComposition(e)) * remplissage) / 2;
  let suite: Edition = avecRang({ ...e, miroir: true }, e.pendentifId ? [] : [vedette.id]);
  let long = (e.pendentifId ? (ctx.parId.get(e.pendentifId)?.longueurMm ?? 0) : vedette.longueurMm) / 2;
  let refus = 0;
  for (let i = 0; refus < motif.length + 1 && i < 300; i++) {
    const p = i < ouverture.length ? ouverture[i]! : motif[(i - ouverture.length) % Math.max(1, motif.length)];
    if (!p) break;
    const plus = long + p.longueurMm > place ? null : siPossible(avecRang(suite, [p.id, ...suite.rang, p.id]), ctx);
    refus = plus ? 0 : refus + 1;
    if (plus) {
      suite = plus;
      long += p.longueurMm;
    }
  }
  return suite;
}
