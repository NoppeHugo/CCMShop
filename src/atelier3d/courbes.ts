/**
 * La forme que prend un collier. Unité : le millimètre.
 * Le fermoir est à la distance 0, le milieu du devant à la moitié de la longueur.
 */

export type Point2 = { x: number; y: number };

/** Une ligne brisée qui sait dire où l'on est après avoir parcouru `s` millimètres. */
export class Trace<P extends { x: number; y: number; z?: number }> {
  readonly cumul: number[] = [0];
  readonly longueur: number;

  constructor(readonly points: P[]) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      this.cumul.push(this.cumul[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y, (b.z ?? 0) - (a.z ?? 0)));
    }
    this.longueur = this.cumul.at(-1)!;
  }

  /** Numéro du segment et avancement dans ce segment, par dichotomie. */
  situer(s: number): [number, number] {
    const cible = Math.min(this.longueur, Math.max(0, s));
    let bas = 0;
    let haut = this.cumul.length - 1;
    while (haut - bas > 1) {
      const milieu = (bas + haut) >> 1;
      if (this.cumul[milieu]! <= cible) bas = milieu;
      else haut = milieu;
    }
    const segment = this.cumul[haut]! - this.cumul[bas]!;
    return [bas, segment > 0 ? (cible - this.cumul[bas]!) / segment : 0];
  }
}

/**
 * Le collier posé sur la table : un ovale plus étroit vers le fermoir.
 * Repère du dessin : x vers la droite, y vers le bas, centre au milieu.
 */
export function courbePlate(longueurMm: number, pas = 240): Trace<Point2> {
  const ovale = Array.from({ length: pas + 1 }, (_, i) => {
    const a = (i / pas) * Math.PI * 2;
    // Vu de face, on part du fermoir vers la gauche : la première perle est à gauche.
    return { x: -Math.sin(a) * (1 - 0.17 * Math.cos(a)), y: -1.13 * Math.cos(a) };
  });
  const e = longueurMm / new Trace(ovale).longueur;
  return new Trace(ovale.map((p) => ({ x: p.x * e, y: p.y * e })));
}

export function pointPlat(courbe: Trace<Point2>, s: number) {
  const [i, t] = courbe.situer(s);
  const a = courbe.points[i]!;
  const b = courbe.points[i + 1] ?? courbe.points[1]!;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: Math.atan2(b.y - a.y, b.x - a.x) };
}

/**
 * Où se place chaque pièce le long du fil, l'ensemble étant centré sur le devant.
 * Le pendentif se glisse au milieu de la suite.
 */
export function repartir(longueursMm: number[], longueurFilMm: number) {
  const total = longueursMm.reduce((s, l) => s + l, 0);
  let s = longueurFilMm / 2 - total / 2;
  return longueursMm.map((l) => {
    const centre = s + l / 2;
    s += l;
    return centre;
  });
}
