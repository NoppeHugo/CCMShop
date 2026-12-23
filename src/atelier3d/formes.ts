/**
 * Le volume de chaque pièce. Unité de la scène : le centimètre.
 * Repère d'une perle : X suit le fil, Y monte, Z regarde celui qui porte… ou celui qui regarde.
 */
import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Matrix4,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Apparence } from "./dessin";
import { hasard } from "./dessin";

export const CM = 0.1;

type Profil = [x: number, rayon: number][];

/** Fait tourner un profil autour du fil. Le profil va de gauche à droite, puis revient par le trou. */
function tourner(profil: Profil, segments = 36, facettes = false) {
  const trou = profil[0]!;
  const g: BufferGeometry = new LatheGeometry(
    [...profil, trou].map(([x, r]) => new Vector2(r, x)),
    segments,
  );
  g.rotateZ(-Math.PI / 2);
  if (!facettes) return g;
  const plat = g.toNonIndexed();
  plat.computeVertexNormals();
  g.dispose();
  return plat;
}

const arc = (n: number, f: (t: number) => [number, number]): Profil => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** Cylindre aux arêtes adoucies : tubes, rondelles, rocailles. */
function rouleau(w: number, h: number, adouci: number, trou: number) {
  const [x, r] = [w / 2, h / 2];
  const a = Math.min(adouci, x * 0.98, (r - trou) * 0.98);
  const coin = (cx: number, cy: number, de: number, vers: number): Profil =>
    arc(6, (t) => {
      const angle = de + (vers - de) * t;
      return [cx + Math.cos(angle) * a, cy + Math.sin(angle) * a];
    });
  return tourner([
    [-x, trou],
    ...coin(-x + a, r - a, Math.PI, Math.PI / 2),
    ...coin(x - a, r - a, Math.PI / 2, 0),
    [x, trou],
  ]);
}

/**
 * Remet la texture à plat : le motif suit la face, sans se tordre sur les côtés.
 * `carree` garde les proportions de l'image : elle couvre le plus grand côté, comme sur le dessin.
 */
function projeter(g: BufferGeometry, carree = false) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const [large, haut] = [max.x - min.x || 1, max.y - min.y || 1];
  const [l, h] = carree ? [Math.max(large, haut), Math.max(large, haut)] : [large, haut];
  const p = g.getAttribute("position");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = 0.5 + (p.getX(i) - (min.x + max.x) / 2) / l;
    uv[i * 2 + 1] = 0.5 + (p.getY(i) - (min.y + max.y) / 2) / h;
  }
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return g;
}

/**
 * Enroule la texture autour du fil, comme une perle ronde.
 * Chaque triangle est traité à part : ceux qui passent la couture ne se tordent pas.
 */
function envelopper(g: BufferGeometry) {
  const plat = g.index ? g.toNonIndexed() : g;
  const p = plat.getAttribute("position");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const u = [0, 1, 2].map((k) => (Math.atan2(p.getZ(i + k), p.getY(i + k)) / (Math.PI * 2) + 1) % 1);
    const couture = Math.max(...u) - Math.min(...u) > 0.5;
    for (let k = 0; k < 3; k++) {
      const [x, y, z] = [p.getX(i + k), p.getY(i + k), p.getZ(i + k)];
      uv[(i + k) * 2] = u[k]! + (couture && u[k]! < 0.5 ? 1 : 0);
      uv[(i + k) * 2 + 1] = Math.acos(Math.min(1, Math.max(-1, -x / (Math.hypot(x, y, z) || 1)))) / Math.PI;
    }
  }
  plat.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return plat;
}

/** Épaissit une silhouette avec un bord bien rond, et la met aux bonnes dimensions. */
function gonfler(forme: Shape, w: number, h: number, epaisseur: number) {
  const g = new ExtrudeGeometry(forme, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.34,
    bevelSize: 0.2,
    bevelOffset: -0.2,
    bevelSegments: 7,
    curveSegments: 20,
  });
  g.center();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  g.applyMatrix4(new Matrix4().makeScale(w / (max.x - min.x), h / (max.y - min.y), epaisseur / (max.z - min.z)));
  g.computeVertexNormals();
  return projeter(g);
}

function silhouette(forme: string): Shape {
  const s = new Shape();
  if (forme === "coeur") {
    s.moveTo(0, -1);
    s.bezierCurveTo(-1.35, -0.05, -1.02, 0.95, -0.46, 0.86);
    s.bezierCurveTo(-0.2, 0.82, -0.04, 0.62, 0, 0.44);
    s.bezierCurveTo(0.04, 0.62, 0.2, 0.82, 0.46, 0.86);
    s.bezierCurveTo(1.02, 0.95, 1.35, -0.05, 0, -1);
    return s;
  }
  if (forme === "lune") {
    s.absarc(0, 0, 1, 1.15, 5.95, false);
    s.absarc(0.5, 0.28, 0.76, 5.55, 1.55, true);
    return s;
  }
  const etoile = forme === "etoile";
  const pas = etoile ? 10 : 60;
  for (let i = 0; i < pas; i++) {
    const a = Math.PI / 2 + (i / pas) * Math.PI * 2;
    const r = etoile ? (i % 2 ? 0.5 : 1) : 0.76 + 0.24 * Math.cos(5 * (a - Math.PI / 2));
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

/** Une pièce ronde et plate avec un bord en relief, tournée vers l'extérieur. */
function medaille(h: number) {
  const r = h / 2;
  const e = h * 0.075;
  const profil: [number, number][] = [[0, -e], [r * 0.94, -e], [r, -e * 0.5], [r, e * 1.1], [r * 0.95, e * 1.6], [r * 0.87, e * 1.6], [r * 0.83, e], [0, e]];
  const g = new LatheGeometry(profil.map(([x, y]) => new Vector2(x, y)), 48);
  g.rotateX(Math.PI / 2);
  const plat = g.toNonIndexed();
  g.dispose();
  return projeter(plat);
}

/** Le volume d'une perle ou d'un pendentif, centré, trou suivant X. */
export function volume(a: Apparence): BufferGeometry {
  const h = Math.max(1, a.tailleMm) * CM;
  const w = Math.max(0.8, a.longueurMm) * CM;
  const trou = Math.min(0.06, h * 0.12);
  switch (a.forme) {
    case "olive":
      return tourner(
        arc(28, (t) => {
          const x = t * 2 - 1;
          return [(x * w) / 2, Math.max(trou, (h / 2) * Math.pow(1 - Math.pow(Math.abs(x), 2.2), 0.62))];
        }),
      );
    case "tube":
      return rouleau(w, h, Math.min(w, h) * 0.1, trou);
    case "disque":
      return rouleau(w, h, w * 0.46, trou);
    case "rocaille":
      return rouleau(w, h, Math.min(w, h) * 0.42, h * 0.16);
    case "cube":
      return envelopper(new RoundedBoxGeometry(w, h, h, 5, Math.min(w, h) * 0.12));
    case "toupie":
      return tourner([[-w / 2, h * 0.13], [-w * 0.03, h / 2], [w * 0.03, h / 2], [w / 2, h * 0.13]], 8, true);
    case "facettes":
      return tourner([[-w / 2, h * 0.17], [-w * 0.24, h * 0.42], [w * 0.0, h * 0.49], [w * 0.24, h * 0.42], [w / 2, h * 0.17]], 9, true);
    case "galet": {
      const g = new SphereGeometry(0.5, 40, 28);
      const alea = hasard(Math.round(a.tailleMm * 100 + a.longueurMm * 7));
      const [f1, f2, f3] = [alea() * 6, alea() * 6, alea() * 6];
      const p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i) * 2, p.getY(i) * 2, p.getZ(i) * 2];
        const q = 1 + 0.09 * Math.sin(x * 2.1 + f1) * Math.cos(y * 1.7 + f2) + 0.07 * Math.sin(z * 2.6 + f3 + x);
        p.setXYZ(i, p.getX(i) * q * w, p.getY(i) * q * h, p.getZ(i) * q * h * 0.82);
      }
      g.computeVertexNormals();
      return envelopper(g);
    }
    case "goutte": {
      const profil = arc(30, (t) => {
        const angle = t * Math.PI;
        const pointe = Math.pow(Math.sin(angle / 2), 1.5);
        return [Math.sin(angle) * pointe * (h * 0.38), (Math.cos(angle) * h) / 2];
      });
      const g = new LatheGeometry(profil.reverse().map(([x, y]) => new Vector2(Math.max(0, x), y)), 36);
      return g;
    }
    case "coeur":
    case "etoile":
    case "fleur":
    case "lune": {
      const large = a.type === "pendentif" ? h : w;
      return gonfler(silhouette(a.forme), large, h, Math.min(large, h) * 0.42);
    }
    case "medaille":
      return medaille(h);
    default: {
      const a0 = Math.asin(Math.min(0.95, trou / (h / 2)));
      return tourner(
        arc(26, (t) => {
          const angle = a0 + (Math.PI - 2 * a0) * t;
          return [(-Math.cos(angle) * w) / 2, (Math.sin(angle) * h) / 2];
        }),
      );
    }
  }
}

/** Pour une perle photographiée : la photo se plaque de face, et au dos en miroir. */
export const volumePhoto = (a: Apparence) => projeter(volume(a), true);

/** Un maillon de chaîne, couché dans le plan XY. */
export function maillon(epaisseurCm: number) {
  const g = new TorusGeometry(epaisseurCm * 0.5, epaisseurCm * 0.13, 8, 18);
  g.scale(1.45, 0.92, 1);
  g.computeVertexNormals();
  return g;
}

/** Longueur utile d'un maillon : le suivant s'accroche dedans. */
export const pasMaillon = (epaisseurCm: number) => epaisseurCm * 1.08;

const anneau = (r: number, e: number, x = 0) => new TorusGeometry(r, e, 12, 36).translate(x, 0, 0);

/** Le petit anneau qui accroche un pendentif au fil. */
export const beliere = () => new TorusGeometry(0.2, 0.045, 10, 28).rotateY(Math.PI / 2);

/** Le petit tube de métal qui serre le bout du fil, avec son anneau côté fermoir. */
export function embout(epaisseurCm: number) {
  const r = Math.max(0.09, epaisseurCm * 0.72);
  return mergeGeometries([
    new CylinderGeometry(r, r, 0.42, 18).rotateZ(Math.PI / 2).translate(0.1, 0, 0),
    new CylinderGeometry(r * 1.18, r * 1.18, 0.07, 18).rotateZ(Math.PI / 2).translate(0.29, 0, 0),
    new TorusGeometry(0.1, 0.032, 8, 20).translate(-0.19, 0, 0),
  ])!;
}

export function volumeFermoir(a: Apparence): BufferGeometry {
  const pieces: BufferGeometry[] = [];
  switch (a.forme) {
    case "toggle":
      pieces.push(anneau(0.46, 0.085, -0.42), new CylinderGeometry(0.07, 0.07, 1.25, 14).translate(0.42, 0, 0.05), anneau(0.12, 0.04, 0.52));
      break;
    case "aimant":
      pieces.push(
        new CylinderGeometry(0.28, 0.28, 0.5, 28).rotateZ(Math.PI / 2).translate(-0.27, 0, 0),
        new CylinderGeometry(0.28, 0.28, 0.5, 28).rotateZ(Math.PI / 2).translate(0.27, 0, 0),
        anneau(0.12, 0.035, -0.62),
        anneau(0.12, 0.035, 0.62),
      );
      break;
    case "anneau":
      pieces.push(anneau(0.36, 0.085, -0.3), new SphereGeometry(0.1, 14, 10).translate(-0.52, 0.3, 0), anneau(0.2, 0.05, 0.36));
      break;
    default: {
      const contour = [[-0.62, 0], [-0.5, 0.27], [-0.18, 0.34], [0.16, 0.24], [0.36, 0.06], [0.36, -0.06], [0.16, -0.2], [-0.18, -0.3], [-0.5, -0.25]];
      const courbe = new CatmullRomCurve3(contour.map(([x, y]) => new Vector3(x, y, 0)), true);
      pieces.push(new TubeGeometry(courbe, 60, 0.095, 12, true), new SphereGeometry(0.12, 14, 10).translate(-0.1, 0.36, 0), anneau(0.2, 0.05, 0.6));
    }
  }
  return mergeGeometries(pieces.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}
