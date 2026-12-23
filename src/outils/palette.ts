/**
 * Regarder la photo d'une perle posée sur une feuille blanche : trouver la perle, corriger la lumière
 * de la pièce, et dire ses couleurs. Fonctions pures, sur des pixels déjà lus.
 */
import { ecrireCouleur, lireCouleur, type Rvb } from "./couleur";

export type Pixels = { data: Uint8ClampedArray | Uint8Array; width: number; height: number };
/** Un cercle, en pixels de l'image donnée. */
export type Cercle = { x: number; y: number; r: number };
type Lab = [number, number, number];

const lineaire = (c: number) => {
  const l = c / 255;
  return l <= 0.04045 ? l / 12.92 : ((l + 0.055) / 1.055) ** 2.4;
};

/** Espace où une même distance se voit de la même façon, quelle que soit la couleur. */
export function enLab([r, v, b]: Rvb): Lab {
  const [R, V, B] = [lineaire(r), lineaire(v), lineaire(b)];
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * R + 0.3576 * V + 0.1805 * B) / 0.95047);
  const y = f(0.2126 * R + 0.7152 * V + 0.0722 * B);
  const z = f((0.0193 * R + 0.1192 * V + 0.9505 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

const mediane = (v: number[]) => v.toSorted((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;
const pixel = (p: Pixels, i: number): Rvb => [p.data[i * 4]!, p.data[i * 4 + 1]!, p.data[i * 4 + 2]!];

/** La couleur du papier : la teinte la plus courante sur le bord de la photo. */
export function couleurDuFond(p: Pixels): Rvb {
  const marge = Math.max(1, Math.round(Math.min(p.width, p.height) * 0.05));
  const bord: Rvb[] = [];
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++) if (x < marge || y < marge || x >= p.width - marge || y >= p.height - marge) bord.push(pixel(p, y * p.width + x));
  return [0, 1, 2].map((k) => mediane(bord.map((c) => c[k]!))) as Rvb;
}

/**
 * Sous une lampe, une feuille blanche est jaune. Si le fond est clair et presque gris,
 * on corrige toute la photo pour qu'il redevienne blanc. Au-delà, c'est une table en bois : on n'y touche pas.
 */
export function correctionBlanc(fond: Rvb): Rvb {
  const [l, a, b] = enLab(fond);
  if (l < 55 || Math.hypot(a, b) > 22) return [1, 1, 1];
  return fond.map((c) => Math.min(1.9, Math.max(0.8, 244 / Math.max(1, c)))) as Rvb;
}

const corriger = (c: Rvb, k: Rvb): Rvb => c.map((v, i) => Math.min(255, v * k[i]!)) as Rvb;

/** Applique la correction sur place, avant d'enregistrer la photo. */
export function blanchir(p: { data: Uint8ClampedArray }, k: Rvb) {
  if (k.every((v) => v === 1)) return;
  for (let i = 0; i < p.data.length; i += 4) for (let c = 0; c < 3; c++) p.data[i + c] = p.data[i + c]! * k[c]!;
}

type Point = [x: number, y: number];
export type Trouvaille = Cercle & {
  /** De combien de degrés tourner la photo pour coucher la perle le long du fil. */
  angle: number;
  /** Le tour de la perle, tendu comme un élastique. */
  contour: Point[];
};

/** L'élastique passé autour des points (enveloppe convexe). */
function elastique(points: Point[]): Point[] {
  const tries = points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]);
  const moitie = (liste: Point[]) => {
    const m: Point[] = [];
    for (const p of liste) {
      while (m.length > 1) {
        const [a, b] = [m.at(-2)!, m.at(-1)!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        m.pop();
      }
      m.push(p);
    }
    return m.slice(0, -1);
  };
  return [...moitie(tries), ...moitie(tries.toReversed())];
}

/** Dit à quelle profondeur un point se trouve dans le contour. Négatif : il est dehors. */
export function profondeur(contour: Point[]) {
  const bords = contour.map((a, i) => {
    const b = contour[(i + 1) % contour.length]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { a, nx: -(b[1] - a[1]) / l, ny: (b[0] - a[0]) / l };
  });
  return (x: number, y: number) => {
    let d = Infinity;
    for (const { a, nx, ny } of bords) d = Math.min(d, (x - a[0]) * nx + (y - a[1]) * ny);
    return d;
  };
}

/** Les taches d'un seul tenant parmi les pixels retenus. */
function taches(L: number, H: number, retenu: (i: number) => boolean) {
  const vu = new Uint8Array(L * H);
  const trouvees: { pixels: number[]; x0: number; x1: number; y0: number; y1: number }[] = [];
  for (let depart = 0; depart < L * H; depart++) {
    if (vu[depart] || !retenu(depart)) continue;
    const pixels = [depart];
    vu[depart] = 1;
    let [x0, x1, y0, y1] = [L, 0, H, 0];
    for (let n = 0; n < pixels.length; n++) {
      const i = pixels[n]!;
      const [x, y] = [i % L, Math.floor(i / L)];
      [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const [nx, ny] = [x + dx, y + dy];
        if (nx < 0 || ny < 0 || nx >= L || ny >= H) continue;
        const j = ny * L + nx;
        if (vu[j] || !retenu(j)) continue;
        vu[j] = 1;
        pixels.push(j);
      }
    }
    trouvees.push({ pixels, x0, x1, y0, y1 });
  }
  return trouvees;
}

/** Cherche la perle : la tache la plus grosse et la plus au centre qui tranche avec le papier. */
export function trouverPerle(p: Pixels): Trouvaille | null {
  const { width: L, height: H } = p;
  const fond = enLab(couleurDuFond(p));
  const ecart = new Float32Array(L * H);
  const teinte = new Float32Array(L * H);
  for (let i = 0; i < L * H; i++) {
    const [l, a, b] = enLab(pixel(p, i));
    // Le papier garde sa teinte à l'ombre, en plus pâle : on la compare à clarté égale.
    const ombre = Math.min(1, l / Math.max(1, fond[0]));
    teinte[i] = Math.hypot(a - fond[1] * ombre, b - fond[2] * ombre);
    ecart[i] = Math.hypot((l - fond[0]) * 0.55, teinte[i]!);
  }
  const bord: number[] = [];
  for (let x = 0; x < L; x++) bord.push(ecart[x]!, ecart[(H - 1) * L + x]!);
  for (let y = 0; y < H; y++) bord.push(ecart[y * L]!, ecart[y * L + L - 1]!);
  const seuil = Math.max(11, mediane(bord) * 3 + 6);

  const centrage = (pixels: number[]) => {
    const [sx, sy] = pixels.reduce(([a, b], i) => [a + (i % L), b + Math.floor(i / L)], [0, 0]);
    return 1 - Math.min(0.85, Math.hypot(sx / pixels.length / L - 0.5, sy / pixels.length / H - 0.5) * 1.4);
  };
  const toutes = taches(L, H, (i) => ecart[i]! >= seuil)
    .map((t) => ({ ...t, l: t.x1 - t.x0 + 1, h: t.y1 - t.y0 + 1 }))
    .filter((t) => t.l < L * 0.96 && t.h < H * 0.96);
  const [tache] = toutes
    .filter((t) => t.pixels.length >= L * H * 0.002 && t.pixels.length / (t.l * t.h) > 0.3)
    .map((t) => ({ ...t, note: Math.sqrt(t.pixels.length) * centrage(t.pixels) }))
    .toSorted((a, b) => b.note - a.note);
  if (!tache) return null;

  // Des rayures blanches sur du papier blanc coupent la perle en tranches : on reprend les voisines toutes proches.
  const boite = { x0: tache.x0, x1: tache.x1, y0: tache.y0, y1: tache.y1 };
  const portee = Math.max(tache.l, tache.h) * 0.2;
  let pixels = tache.pixels;
  const restantes = new Set(toutes.filter((t) => t.x0 !== tache.x0 || t.y0 !== tache.y0));
  for (let encore = true; encore; ) {
    encore = false;
    for (const t of restantes) {
      const vide = Math.max(t.x0 - boite.x1, boite.x0 - t.x1, t.y0 - boite.y1, boite.y0 - t.y1);
      if (vide > portee || t.pixels.length < tache.pixels.length * 0.08) continue;
      restantes.delete(t);
      encore = true;
      pixels = [...pixels, ...t.pixels];
      [boite.x0, boite.x1, boite.y0, boite.y1] = [Math.min(boite.x0, t.x0), Math.max(boite.x1, t.x1), Math.min(boite.y0, t.y0), Math.max(boite.y1, t.y1)];
    }
  }

  // Son ombre est collée à elle. L'ombre n'a pas de couleur propre ; si la perle en a une, on les sépare là-dessus.
  const vifs = pixels.filter((i) => teinte[i]! > 12);
  if (vifs.length > pixels.length * 0.3) {
    const limite = Math.max(9, mediane(vifs.map((i) => teinte[i]!)) * 0.3);
    const dedans = new Set(pixels);
    const morceaux = taches(L, H, (i) => dedans.has(i) && teinte[i]! > limite).filter((m) => m.pixels.length > vifs.length * 0.04);
    if (morceaux.length) pixels = morceaux.flatMap((m) => m.pixels);
  } else {
    // Une perle noire est bien plus sombre que son ombre.
    const fonce = mediane(pixels.map((i) => ecart[i]!));
    const dedans = new Set(pixels);
    const [seule] = taches(L, H, (i) => dedans.has(i) && ecart[i]! > fonce * 0.62).toSorted((a, b) => b.pixels.length - a.pixels.length);
    if (seule && seule.pixels.length > pixels.length * 0.35) pixels = seule.pixels;
  }

  // Une perle allongée se couche le long du fil : on lit son axe.
  const n = pixels.length;
  const xs = pixels.map((i) => (i % L) + 0.5);
  const ys = pixels.map((i) => Math.floor(i / L) + 0.5);
  const [mx, my] = [xs.reduce((a, b) => a + b) / n, ys.reduce((a, b) => a + b) / n];
  let [vx, vy, vxy] = [0, 0, 0];
  for (let k = 0; k < n; k++) {
    vx += (xs[k]! - mx) ** 2;
    vy += (ys[k]! - my) ** 2;
    vxy += (xs[k]! - mx) * (ys[k]! - my);
  }
  const racine = Math.hypot(vx - vy, 2 * vxy);
  const allonge = Math.sqrt((vx + vy + racine) / Math.max(1e-6, vx + vy - racine));
  const axe = allonge > 1.18 ? 0.5 * Math.atan2(2 * vxy, vx - vy) : 0;

  let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let k = 0; k < n; k++) {
    const [dx, dy] = [xs[k]! - mx, ys[k]! - my];
    const [u, v] = [dx * Math.cos(axe) + dy * Math.sin(axe), -dx * Math.sin(axe) + dy * Math.cos(axe)];
    [u0, u1, v0, v1] = [Math.min(u0, u), Math.max(u1, u), Math.min(v0, v), Math.max(v1, v)];
  }
  const [cu, cv] = [(u0 + u1) / 2, (v0 + v1) / 2];
  return {
    x: mx + cu * Math.cos(axe) - cv * Math.sin(axe),
    y: my + cu * Math.sin(axe) + cv * Math.cos(axe),
    r: (Math.max(u1 - u0, v1 - v0) + 1) / 2,
    angle: Math.round((-axe * 180) / Math.PI) || 0,
    contour: elastique(xs.map((x, k) => [x, ys[k]!])),
  };
}

/**
 * Remplace ce qui entoure la perle par sa couleur : posée sur une forme en trois dimensions,
 * la photo ne laisse pas voir de liseré blanc. `dedans` donne la profondeur d'un pixel dans la perle. Travaille sur place.
 */
export function detourer(p: { data: Uint8ClampedArray; width: number; height: number }, dedans: (x: number, y: number) => number, couleur: string) {
  const remplace = lireCouleur(couleur);
  // Le bord de la perle est mêlé de papier : on passe en douceur de l'un à l'autre, un peu à l'intérieur.
  const marge = Math.max(1, Math.min(p.width, p.height) * 0.02);
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++) {
      const t = Math.min(1, Math.max(0, dedans(x + 0.5, y + 0.5) / marge));
      if (t === 1) continue;
      const i = (y * p.width + x) * 4;
      for (let k = 0; k < 3; k++) p.data[i + k] = remplace[k]! + (p.data[i + k]! - remplace[k]!) * t;
    }
}

export type Teinte = { couleur: string; part: number };

/**
 * Les couleurs de la perle, de la plus présente à la plus rare. L'arrondi fait un dégradé de clair à foncé :
 * on regroupe surtout par teinte, et on retient la partie éclairée, celle que l'œil appelle « sa couleur ».
 */
export function palette(p: Pixels, cercle: Cercle, { nombre = 3, blanc = [1, 1, 1] as Rvb, dedans }: { nombre?: number; blanc?: Rvb; dedans?: (x: number, y: number) => number } = {}): Teinte[] {
  const points: { rvb: Rvb; lab: Lab }[] = [];
  const r = cercle.r * 0.86;
  const pas = Math.max(1, Math.floor(r / 34));
  for (let y = Math.max(0, Math.ceil(cercle.y - r)); y < Math.min(p.height, cercle.y + r); y += pas)
    for (let x = Math.max(0, Math.ceil(cercle.x - r)); x < Math.min(p.width, cercle.x + r); x += pas) {
      if (Math.hypot(x - cercle.x, y - cercle.y) > r || (dedans && dedans(x + 0.5, y + 0.5) < cercle.r * 0.06)) continue;
      const rvb = corriger(pixel(p, y * p.width + x), blanc);
      points.push({ rvb, lab: enLab(rvb) });
    }
  if (points.length === 0) return [];

  const distance = (a: Lab, b: Lab) => Math.hypot((a[0] - b[0]) * 0.42, a[1] - b[1], a[2] - b[2]);
  // Départ : le point le plus courant, puis chaque fois le plus éloigné de ceux déjà pris.
  const centres: Lab[] = [[0, 1, 2].map((k) => mediane(points.map((q) => q.lab[k]!))) as Lab];
  while (centres.length < 5) {
    let loin = { d: 0, lab: centres[0]! };
    for (const q of points) {
      const d = Math.min(...centres.map((c) => distance(c, q.lab)));
      if (d > loin.d) loin = { d, lab: q.lab };
    }
    if (loin.d < 14) break;
    centres.push(loin.lab);
  }
  let groupes: (typeof points)[] = [];
  for (let tour = 0; tour < 10; tour++) {
    groupes = centres.map(() => []);
    for (const q of points) {
      let proche = 0;
      for (let i = 1; i < centres.length; i++) if (distance(centres[i]!, q.lab) < distance(centres[proche]!, q.lab)) proche = i;
      groupes[proche]!.push(q);
    }
    groupes.forEach((g, i) => {
      if (g.length) centres[i] = [0, 1, 2].map((k) => g.reduce((s, q) => s + q.lab[k]!, 0) / g.length) as Lab;
    });
  }

  const resumes = groupes
    .map((g, i) => ({ g, centre: centres[i]!, part: g.length / points.length }))
    .filter((x) => x.g.length > 0)
    .toSorted((a, b) => b.part - a.part);
  const gardes: typeof resumes = [];
  for (const x of resumes) {
    const jumeau = gardes.find((y) => distance(x.centre, y.centre) < 15);
    if (jumeau) {
      jumeau.g = [...jumeau.g, ...x.g];
      jumeau.part += x.part;
    } else gardes.push({ ...x });
  }
  // Deux moitiés d'une même couleur se sont peut-être rejointes : on recompte qui est la première.
  gardes.sort((a, b) => b.part - a.part);
  const principal = gardes[0]!;
  return gardes
    .filter((x) => {
      if (x === principal) return true;
      // Un petit éclat blanc est un reflet, pas une couleur de la perle.
      const reflet = x.centre[0] > 88 && Math.hypot(x.centre[1], x.centre[2]) < 14 && x.part < 0.06;
      return x.part >= 0.05 && !reflet;
    })
    .slice(0, nombre)
    .map(({ g, part }) => {
      const eclaires = g.toSorted((a, b) => a.lab[0] - b.lab[0]).slice(Math.floor(g.length * 0.45), Math.max(1, Math.ceil(g.length * 0.85)));
      const moyenne = [0, 1, 2].map((k) => eclaires.reduce((s, q) => s + q.rvb[k]!, 0) / Math.max(1, eclaires.length)) as Rvb;
      return { couleur: ecrireCouleur(moyenne).toUpperCase(), part };
    });
}

/** Deux couleurs se confondent-elles à l'œil ? */
export const seRessemblent = (a: string, b: string, tolerance = 12) => {
  const [x, y] = [enLab(lireCouleur(a)), enLab(lireCouleur(b))];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < tolerance;
};
