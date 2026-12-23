/**
 * Le buste et la façon dont un collier tombe dessus.
 * Le même calcul de distance sert à modeler le buste et à empêcher le collier d'y entrer.
 * Unité : le centimètre. Y monte, Z va vers l'avant.
 */
import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";

const douceUnion = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};

/** Distance à une capsule dont le rayon change d'un bout à l'autre. */
function capsule(x: number, y: number, z: number, a: number[], b: number[], ra: number, rb: number) {
  const [bx, by, bz] = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
  const [px, py, pz] = [x - a[0]!, y - a[1]!, z - a[2]!];
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
}

/** Distance approchée à un ellipsoïde. */
function ellipsoide(x: number, y: number, z: number, c: number[], r: number[]) {
  const [px, py, pz] = [x - c[0]!, y - c[1]!, z - c[2]!];
  const k0 = Math.hypot(px / r[0]!, py / r[1]!, pz / r[2]!);
  const k1 = Math.hypot(px / (r[0]! * r[0]!), py / (r[1]! * r[1]!), pz / (r[2]! * r[2]!));
  return k1 === 0 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
}

/** Distance à la peau : négative à l'intérieur. Le corps est symétrique, on ne calcule qu'un côté. */
export function distanceBuste(x: number, y: number, z: number) {
  const ax = Math.abs(x);
  const cou = capsule(x, y, z, COU_BAS, COU_HAUT, 5.5, 4.75);
  const trapeze = capsule(ax, y, z, TRAPEZE_COU, TRAPEZE_BRAS, 3.3, 3.9);
  const epaule = ellipsoide(ax, y, z, EPAULE, EPAULE_R);
  const thorax = ellipsoide(x, y, z, THORAX, THORAX_R);
  let d = douceUnion(cou, trapeze, 4.8);
  d = douceUnion(d, epaule, 5);
  d = douceUnion(d, thorax, 5);
  if (y < -8) {
    d = douceUnion(d, ellipsoide(ax, y, z, POITRINE, POITRINE_R), 5);
    d = douceUnion(d, ellipsoide(x, y, z, TAILLE, TAILLE_R), 6);
  }
  // Les reliefs qui font qu'on y croit : clavicules et muscles du cou.
  if (d < 3) {
    d = douceUnion(d, capsule(ax, y, z, CLAVICULE_COU, CLAVICULE_BRAS, 0.62, 0.8), 1.9);
    d = douceUnion(d, capsule(ax, y, z, STERNO_BAS, STERNO_HAUT, 0.7, 1.5), 2.6);
  }
  return d;
}

const [COU_BAS, COU_HAUT] = [[0, -2, -1.9], [0, 17, 1.2]];
const [TRAPEZE_COU, TRAPEZE_BRAS] = [[0, 2.2, -3.4], [14.5, -2.9, -2.9]];
const [EPAULE, EPAULE_R] = [[15.6, -5.6, -2.4], [4.9, 5.2, 5]];
const [THORAX, THORAX_R] = [[0, -15.8, -1.8], [16.2, 17.2, 9.2]];
const [POITRINE, POITRINE_R] = [[6.7, -19.8, 4.2], [6.2, 6.4, 5]];
const [TAILLE, TAILLE_R] = [[0, -36, -1.6], [12.6, 26, 8.2]];
const [CLAVICULE_COU, CLAVICULE_BRAS] = [[1.7, -1.5, 3.55], [13.2, 0.35, -0.9]];
const [STERNO_BAS, STERNO_HAUT] = [[1.2, -1.2, 3.4], [4.4, 13, -1.4]];

const E = 0.02;
/** Direction qui sort de la peau, mesurée sur les quatre coins d'un petit tétraèdre. */
export function normaleBuste(x: number, y: number, z: number, sortie = new Vector3()) {
  const a = distanceBuste(x + E, y - E, z - E);
  const b = distanceBuste(x - E, y - E, z + E);
  const c = distanceBuste(x - E, y + E, z - E);
  const d = distanceBuste(x + E, y + E, z + E);
  return sortie.set(a - b - c + d, -a - b + c + d, -a + b - c + d).normalize();
}

const [BAS, HAUT] = [-46, 15.2];

/** Modèle le buste tranche par tranche, en partant de son axe vers la peau. */
export function modelerBuste(tranches = 220, tours = 120): BufferGeometry {
  const positions: number[] = [];
  const normales: number[] = [];
  const indices: number[] = [];
  const normale = new Vector3();
  for (let j = 0; j <= tranches; j++) {
    const y = BAS + ((HAUT - BAS) * j) / tranches;
    const axe = y > -2 ? -1.9 + ((y + 2) / 19) * 3.3 : -1.8;
    for (let i = 0; i <= tours; i++) {
      const a = (i / tours) * Math.PI * 2;
      const [dx, dz] = [Math.sin(a), Math.cos(a)];
      // On part de l'axe, on dépasse la peau, puis on resserre jusqu'à la toucher.
      let [dedans, dehors] = [0.2, 0.2];
      while (dehors < 40 && distanceBuste(dx * dehors, y, axe + dz * dehors) < 0) [dedans, dehors] = [dehors, dehors + 0.6];
      for (let k = 0; k < 12; k++) {
        const milieu = (dedans + dehors) / 2;
        if (distanceBuste(dx * milieu, y, axe + dz * milieu) < 0) dedans = milieu;
        else dehors = milieu;
      }
      const r = (dedans + dehors) / 2;
      const [x, z] = [dx * r, axe + dz * r];
      positions.push(x, y, z);
      normaleBuste(x, y, z, normale);
      normales.push(normale.x, normale.y, normale.z);
    }
  }
  const large = tours + 1;
  for (let j = 0; j < tranches; j++)
    for (let i = 0; i < tours; i++) {
      const [a, b, c, d] = [j * large + i, j * large + i + 1, (j + 1) * large + i, (j + 1) * large + i + 1];
      indices.push(a, b, c, b, d, c);
    }
  // Le dessus du cou : un disque plat.
  const centre = positions.length / 3;
  positions.push(0, HAUT, 1.1);
  normales.push(0, 1, 0);
  const bord = tranches * large;
  for (let i = 0; i <= tours; i++) {
    positions.push(positions[(bord + i) * 3]!, HAUT, positions[(bord + i) * 3 + 2]!);
    normales.push(0, 1, 0);
  }
  for (let i = 0; i < tours; i++) indices.push(centre, centre + 1 + i, centre + 2 + i);

  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new Float32BufferAttribute(normales, 3));
  g.setIndex(indices);
  return g;
}

/** Où est la peau, au milieu du corps, à cette hauteur. */
export function peauDevant(y: number) {
  let z = 18;
  for (let i = 0; i < 40 && z > -6; i++) z -= Math.max(0.02, distanceBuste(0, y, z));
  return z;
}

/* ---------- Le tombé du collier ---------- */

/** Où arrive le devant selon la longueur, relevé sur des colliers une fois posés : un test le remesure. */
const DEVANTS = [[35, 4.6], [40, 1.4], [45, -1.9], [50, -4.9], [60, -10.5], [80, -21], [120, -41.5]] as const;

/** Hauteur du devant d'un collier posé, sans attendre qu'il tombe. Un pendentif le tire un peu vers le bas. */
export function hauteurDevant(longueurCm: number, avecPendentif = false) {
  const l = Math.min(120, longueurCm);
  const i = Math.max(1, DEVANTS.findIndex(([x]) => x >= l));
  const [[x0, y0], [x1, y1]] = [DEVANTS[i - 1]!, DEVANTS[i]!];
  return y0 + ((y1 - y0) * (l - x0)) / (x1 - x0) - (avecPendentif ? 0.8 : 0);
}

const NOEUDS = 96;
/** La chute dure ce nombre de tours, dont la fin en douceur. */
const TOURS = 330;
const POSE = 150;

/**
 * Un fil lesté qu'on pose autour du cou et qu'on laisse tomber.
 * Le nœud 0 est le fermoir, dans la nuque ; le nœud du milieu, le devant.
 */
export class Tombe {
  readonly points = Array.from({ length: NOEUDS }, () => new Vector3());
  private readonly avant = Array.from({ length: NOEUDS }, () => new Vector3());
  private readonly normales = Array.from({ length: NOEUDS }, () => new Vector3());
  private readonly rayons = new Float32Array(NOEUDS);
  private readonly poids = new Float32Array(NOEUDS);
  private segment = 0;
  private tours = TOURS;

  /** Vrai quand plus rien ne bouge. */
  get calme() {
    return this.tours >= TOURS;
  }

  /** `rayons` : écart entre la peau et le fil, en chaque point (le rayon de la perle posée là). */
  poser(longueurCm: number, rayons: (part: number) => number, poids: (part: number) => number) {
    this.segment = longueurCm / NOEUDS;
    // Départ : une boucle fermée dans la nuque, le devant avancé, puis on lâche.
    const large = 6.9;
    const perimetre = (p: number) => Math.PI * (3 * (large + p) - Math.sqrt((3 * large + p) * (large + 3 * p)));
    let [court, long] = [1, 40];
    for (let k = 0; k < 40; k++) {
      const m = (court + long) / 2;
      if (perimetre(m) < longueurCm) court = m;
      else long = m;
    }
    const profondeur = (court + long) / 2;
    for (let i = 0; i < NOEUDS; i++) {
      const a = (i / NOEUDS) * Math.PI * 2;
      this.points[i]!.set(-Math.sin(a) * large, 7 - (1 - Math.cos(a)) * 1.3, -8.4 + profondeur * (1 - Math.cos(a)));
      this.avant[i]!.copy(this.points[i]!);
    }
    this.tours = 0;
    this.lester(rayons, poids);
  }

  /** Change seulement les perles : le collier se réajuste sans retomber de plus haut. */
  ajuster(rayons: (part: number) => number, poids: (part: number) => number) {
    this.lester(rayons, poids);
    this.tours = Math.min(this.tours, POSE + 60);
  }

  private lester(rayons: (part: number) => number, poids: (part: number) => number) {
    for (let i = 0; i < NOEUDS; i++) {
      this.rayons[i] = rayons(i / NOEUDS);
      this.poids[i] = poids(i / NOEUDS);
    }
  }

  private repousser(calculerNormale: boolean) {
    for (let i = 0; i < NOEUDS; i++) {
      const p = this.points[i]!;
      const d = distanceBuste(p.x, p.y, p.z) - this.rayons[i]!;
      if (d >= 0) continue;
      const n = this.normales[i]!;
      if (calculerNormale || n.lengthSq() === 0) normaleBuste(p.x, p.y, p.z, n);
      p.addScaledVector(n, -d);
      // La peau retient un peu : le collier se pose, il ne glisse pas sans fin.
      this.avant[i]!.lerp(p, 0.07);
    }
  }

  private tendre(fois: number) {
    for (let k = 0; k < fois; k++)
      for (let i = 0; i < NOEUDS; i++) {
        const [p, s] = [this.points[i]!, this.points[i + 1 === NOEUDS ? 0 : i + 1]!];
        const [dx, dy, dz] = [s.x - p.x, s.y - p.y, s.z - p.z];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const c = ((d - this.segment) / d) * 0.5;
        p.x += dx * c;
        p.y += dy * c;
        p.z += dz * c;
        s.x -= dx * c;
        s.y -= dy * c;
        s.z -= dz * c;
      }
  }

  avancer(pas = 1) {
    for (let q = 0; q < pas && !this.calme; q++) {
      this.tours++;
      // La pesanteur s'efface à la fin : le fil reprend exactement sa longueur.
      const fin = Math.max(0, (this.tours - POSE) / (TOURS - POSE));
      const pesanteur = 0.02 * Math.pow(1 - fin, 2) + 0.0006;
      const frein = 0.965 - 0.12 * fin;
      for (let i = 0; i < NOEUDS; i++) {
        const [p, a] = [this.points[i]!, this.avant[i]!];
        const [vx, vy, vz] = [(p.x - a.x) * frein, (p.y - a.y) * frein, (p.z - a.z) * frein];
        a.copy(p);
        p.set(p.x + vx, p.y + vy - pesanteur * (1 + this.poids[i]!), p.z + vz);
      }
      this.tendre(12);
      this.repousser(true);
      this.tendre(8);
      // Gauche et droite se répondent : le fermoir reste dans la nuque, le pendentif au milieu.
      for (let i = 1; i < NOEUDS / 2; i++) {
        const [p, m] = [this.points[i]!, this.points[NOEUDS - i]!];
        const [x, y, z] = [(p.x - m.x) / 2, (p.y + m.y) / 2, (p.z + m.z) / 2];
        p.set(x, y, z);
        m.set(-x, y, z);
      }
      this.points[0]!.x = 0;
      this.points[NOEUDS / 2]!.x = 0;
      this.repousser(false);
    }
  }
}
