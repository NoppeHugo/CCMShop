/**
 * Les perles et les colliers dessinés comme le logo : trait à l'encre, aplats, un éclat de lumière.
 * Fonctions pures qui rendent du SVG : le navigateur les affiche, le serveur en fait des images.
 */
import type { Fourniture } from "@/metier/composition";
import { clarte, eclaircir, foncer, melanger, PARFUMS } from "@/outils/couleur";
import type { Composition } from "@/outils/types";
import { courbePlate, pointPlat, repartir } from "./courbes";

export type Apparence = Pick<
  Fourniture,
  "type" | "forme" | "finition" | "motif" | "couleur1" | "couleur2" | "couleur3" | "tailleMm" | "longueurMm"
>;

const ENCRE = PARFUMS.mure;
const n = (v: number) => String(Math.round(v * 100) / 100);

/** Hasard reproductible : une perle mouchetée garde toujours les mêmes taches. */
export function hasard(graine: number) {
  let s = (graine * 9301 + 49297) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const graineDe = (a: Apparence) =>
  [...`${a.forme}${a.motif}${a.couleur1}${a.couleur2}`].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 1_000_003, 7);

/* ---------- Contours ---------- */

function polygone(points: [number, number][]) {
  return `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;
}

/** Contour lisse et fermé passant par des points (Catmull-Rom). */
function lisse(points: [number, number][]) {
  const m = points.length;
  let d = `M${n(points[0]![0])} ${n(points[0]![1])}`;
  for (let i = 0; i < m; i++) {
    const [a, b, c, e] = [points[(i - 1 + m) % m]!, points[i]!, points[(i + 1) % m]!, points[(i + 2) % m]!];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return `${d}Z`;
}

const arrondi = (w: number, h: number, r: number) => {
  const [x, y, q] = [w / 2, h / 2, Math.min(r, w / 2, h / 2)];
  return `M${n(-x + q)} ${n(-y)}H${n(x - q)}Q${n(x)} ${n(-y)} ${n(x)} ${n(-y + q)}V${n(y - q)}Q${n(x)} ${n(y)} ${n(x - q)} ${n(y)}H${n(-x + q)}Q${n(-x)} ${n(y)} ${n(-x)} ${n(y - q)}V${n(-y + q)}Q${n(-x)} ${n(-y)} ${n(-x + q)} ${n(-y)}Z`;
};

const ellipse = (rx: number, ry: number) =>
  `M${n(-rx)} 0A${n(rx)} ${n(ry)} 0 1 1 ${n(rx)} 0A${n(rx)} ${n(ry)} 0 1 1 ${n(-rx)} 0Z`;

const etoile = (r: number, creux: number, branches = 5) =>
  polygone(
    Array.from({ length: branches * 2 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / branches;
      const q = i % 2 === 0 ? r : r * creux;
      return [Math.cos(a) * q, Math.sin(a) * q] as [number, number];
    }),
  );

const fleur = (r: number, petales = 5) =>
  lisse(
    Array.from({ length: petales * 4 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / (petales * 2);
      const q = r * (0.78 + 0.22 * Math.cos(petales * (a + Math.PI / 2)));
      return [Math.cos(a) * q, Math.sin(a) * q] as [number, number];
    }),
  );

const coeur = (r: number) =>
  `M0 ${n(r)}C${n(-r * 1.35)} ${n(r * 0.05)} ${n(-r * 1.02)} ${n(-r * 0.95)} ${n(-r * 0.46)} ${n(-r * 0.86)}C${n(-r * 0.2)} ${n(-r * 0.82)} ${n(-r * 0.04)} ${n(-r * 0.62)} 0 ${n(-r * 0.44)}C${n(r * 0.04)} ${n(-r * 0.62)} ${n(r * 0.2)} ${n(-r * 0.82)} ${n(r * 0.46)} ${n(-r * 0.86)}C${n(r * 1.02)} ${n(-r * 0.95)} ${n(r * 1.35)} ${n(r * 0.05)} 0 ${n(r)}Z`;

const goutte = (r: number) =>
  `M0 ${n(-r)}C${n(r * 0.28)} ${n(-r * 0.42)} ${n(r * 0.72)} ${n(-r * 0.12)} ${n(r * 0.72)} ${n(r * 0.3)}A${n(r * 0.72)} ${n(r * 0.7)} 0 1 1 ${n(-r * 0.72)} ${n(r * 0.3)}C${n(-r * 0.72)} ${n(-r * 0.12)} ${n(-r * 0.28)} ${n(-r * 0.42)} 0 ${n(-r)}Z`;

const lune = (r: number) =>
  `M${n(r * 0.36)} ${n(-r * 0.92)}A${n(r)} ${n(r)} 0 1 0 ${n(r * 0.92)} ${n(r * 0.42)}A${n(r * 0.78)} ${n(r * 0.78)} 0 0 1 ${n(r * 0.36)} ${n(-r * 0.92)}Z`;

/** Silhouette d'une perle, trou à l'horizontale. */
export function contour(a: Apparence): string {
  const [w, h] = [Math.max(0.8, a.longueurMm), Math.max(1, a.tailleMm)];
  const r = h / 2;
  switch (a.forme) {
    case "olive":
      return `M${n(-w / 2)} ${n(-h * 0.13)}C${n(-w * 0.36)} ${n(-h * 0.5)} ${n(-w * 0.16)} ${n(-h / 2)} 0 ${n(-h / 2)}S${n(w * 0.36)} ${n(-h * 0.5)} ${n(w / 2)} ${n(-h * 0.13)}V${n(h * 0.13)}C${n(w * 0.36)} ${n(h * 0.5)} ${n(w * 0.16)} ${n(h / 2)} 0 ${n(h / 2)}S${n(-w * 0.36)} ${n(h * 0.5)} ${n(-w / 2)} ${n(h * 0.13)}Z`;
    case "tube":
      return arrondi(w, h, h * 0.18);
    case "cube":
      return arrondi(w, h, h * 0.16);
    case "disque":
      return arrondi(w, h, w * 0.45);
    case "rocaille":
      return arrondi(w, h, Math.min(w, h) * 0.42);
    case "toupie":
      return polygone([[-w / 2, -h * 0.12], [-w * 0.04, -h / 2], [w * 0.04, -h / 2], [w / 2, -h * 0.12], [w / 2, h * 0.12], [w * 0.04, h / 2], [-w * 0.04, h / 2], [-w / 2, h * 0.12]]);
    case "facettes": {
      const [x, y] = [w / 2, h / 2];
      return polygone([[-x, -y * 0.4], [-x * 0.42, -y], [x * 0.42, -y], [x, -y * 0.4], [x, y * 0.4], [x * 0.42, y], [-x * 0.42, y], [-x, y * 0.4]]);
    }
    case "galet": {
      const alea = hasard(graineDe(a));
      return lisse(
        Array.from({ length: 9 }, (_, i) => {
          const t = (i / 9) * Math.PI * 2;
          const q = 0.88 + alea() * 0.2;
          return [Math.cos(t) * (w / 2) * q, Math.sin(t) * r * q] as [number, number];
        }),
      );
    }
    case "goutte":
      return goutte(r);
    case "coeur":
      return coeur(r);
    case "etoile":
      return etoile(r * 1.08, 0.5);
    case "fleur":
      return fleur(r);
    case "lune":
      return lune(r);
    default:
      return ellipse(w / 2, r);
  }
}

/* ---------- Motifs, dessinés sous le trait et découpés au contour ---------- */

function motif(a: Apparence): string {
  const [w, h] = [Math.max(a.longueurMm, a.tailleMm * 0.6), a.tailleMm];
  const alea = hasard(graineDe(a));
  const [c2, c3] = [a.couleur2, a.couleur3];
  switch (a.motif) {
    case "raye": {
      const bandes = Math.max(2, Math.round(w / (h * 0.3)));
      const pas = w / bandes;
      return Array.from({ length: bandes }, (_, i) => `<rect x="${n(-w / 2 + i * pas + pas * 0.28)}" y="${n(-h)}" width="${n(pas * 0.44)}" height="${n(h * 2)}" fill="${c2}"/>`).join("");
    }
    case "pois":
      return [-1, 0, 1]
        .flatMap((i) => [-1, 0, 1].map((j) => [i * w * 0.33 + (j % 2 ? w * 0.165 : 0), j * h * 0.3] as const))
        .map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(h * 0.1)}" fill="${c2}"/>`)
        .join("");
    case "mouchete":
      return Array.from({ length: 16 }, (_, i) => {
        const [x, y, r] = [(alea() - 0.5) * w * 1.05, (alea() - 0.5) * h, h * (0.025 + alea() * 0.05)];
        return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${i % 3 === 0 ? c3 : c2}"/>`;
      }).join("");
    case "marbre":
      return Array.from({ length: 3 }, (_, i) => {
        const y = (i - 1) * h * 0.34 + (alea() - 0.5) * h * 0.12;
        const v = () => (alea() - 0.5) * h * 0.42;
        return `<path d="M${n(-w * 0.6)} ${n(y + v())}C${n(-w * 0.25)} ${n(y + v())} ${n(-w * 0.1)} ${n(y + v())} ${n(w * 0.08)} ${n(y + v() * 0.4)}S${n(w * 0.4)} ${n(y + v())} ${n(w * 0.6)} ${n(y + v())}" fill="none" stroke="${i === 1 ? c3 : c2}" stroke-width="${n(h * (i === 1 ? 0.06 : 0.13))}" stroke-linecap="round"/>`;
      }).join("");
    case "fleurs": {
      const unite = (x: number, y: number, r: number) =>
        Array.from({ length: 5 }, (_, k) => {
          const t = (k / 5) * Math.PI * 2 - Math.PI / 2;
          return `<circle cx="${n(x + Math.cos(t) * r)}" cy="${n(y + Math.sin(t) * r)}" r="${n(r * 0.62)}" fill="${c2}"/>`;
        }).join("") + `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.55)}" fill="${c3}"/>`;
      return unite(-w * 0.04, h * 0.06, h * 0.17) + unite(w * 0.36, -h * 0.3, h * 0.12) + unite(-w * 0.38, -h * 0.26, h * 0.12) + unite(w * 0.32, h * 0.4, h * 0.12) + unite(-w * 0.36, h * 0.42, h * 0.1);
    }
    default:
      return "";
  }
}

/* ---------- Lumière et matière ---------- */

function lumiere(a: Apparence, c: string): { dessous: string; dessus: string } {
  const [w, h] = [a.longueurMm, a.tailleMm];
  const large = Math.max(w, h * 0.5);
  const ombre = `<ellipse cx="${n(-large * 0.16)}" cy="${n(-h * 0.17)}" rx="${n(large * 0.62)}" ry="${n(h * 0.62)}" fill="${a.motif === "uni" || a.motif === "photo" ? c : "none"}"/>`;
  const eclat = (x: number, y: number, rx: number, ry: number, opacite = 1) =>
    `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="#fff"${opacite < 1 ? ` opacity="${opacite}"` : ""} transform="rotate(-28 ${n(x)} ${n(y)})"/>`;
  const [x, y] = [-Math.min(large * 0.24, h * 0.24), -h * 0.27];
  const [rx, ry] = [Math.min(large * 0.17, h * 0.15), h * 0.085];
  switch (a.finition) {
    case "mat":
      return { dessous: ombre, dessus: "" };
    case "satine":
      return { dessous: ombre, dessus: eclat(x, y, rx * 1.3, ry * 1.3, 0.45) };
    case "verre":
      return {
        dessous: `${ombre}<ellipse cx="${n(large * 0.14)}" cy="${n(h * 0.2)}" rx="${n(large * 0.24)}" ry="${n(h * 0.17)}" fill="${eclaircir(c, 0.55)}"/>`,
        dessus: eclat(x, y, rx * 1.1, ry * 1.1) + eclat(x + rx * 1.7, y - ry * 1.4, rx * 0.35, ry * 0.5),
      };
    case "nacre":
      return {
        dessous: `${ombre}<path d="M${n(-w)} ${n(h * 0.1)}Q0 ${n(-h * 0.2)} ${n(w)} ${n(h * 0.16)}V${n(h * 0.36)}Q0 ${n(h * 0.02)} ${n(-w)} ${n(h * 0.3)}Z" fill="#F7C6D8" opacity=".75"/><path d="M${n(-w)} ${n(h * 0.34)}Q0 ${n(h * 0.06)} ${n(w)} ${n(h * 0.4)}V${n(h * 0.52)}Q0 ${n(h * 0.24)} ${n(-w)} ${n(h * 0.5)}Z" fill="#BFE0F2" opacity=".85"/>`,
        dessus: eclat(x, y, rx, ry),
      };
    case "metal":
      return {
        dessous: `${ombre}<rect x="${n(-w)}" y="${n(-h * 0.06)}" width="${n(w * 2)}" height="${n(h * 0.13)}" fill="${foncer(c, 0.42)}"/><rect x="${n(-w)}" y="${n(h * 0.2)}" width="${n(w * 2)}" height="${n(h * 0.1)}" fill="${eclaircir(c, 0.5)}"/>`,
        dessus: eclat(x, y, rx * 1.2, ry),
      };
    case "bois":
      return {
        dessous: `${ombre}<g fill="none" stroke="${foncer(c, 0.38)}" stroke-width="${n(h * 0.045)}" stroke-linecap="round"><path d="M${n(-w * 0.5)} ${n(-h * 0.12)}Q0 ${n(-h * 0.28)} ${n(w * 0.5)} ${n(-h * 0.1)}"/><path d="M${n(-w * 0.5)} ${n(h * 0.08)}Q${n(w * 0.1)} ${n(-h * 0.04)} ${n(w * 0.5)} ${n(h * 0.12)}"/><path d="M${n(-w * 0.4)} ${n(h * 0.28)}Q${n(w * 0.1)} ${n(h * 0.18)} ${n(w * 0.42)} ${n(h * 0.3)}"/></g>`,
        dessus: "",
      };
    default:
      return { dessous: ombre, dessus: eclat(x, y, rx, ry) };
  }
}

/** Arêtes visibles des perles taillées. */
function aretes(a: Apparence, trait: number) {
  const [x, y] = [a.longueurMm / 2, a.tailleMm / 2];
  const style = `fill="none" stroke="${foncer(a.couleur1, 0.45)}" stroke-width="${n(trait * 0.55)}" stroke-linejoin="round"`;
  if (a.forme === "facettes")
    return `<path d="M${n(-x)} ${n(-y * 0.4)}L${n(-x * 0.42)} ${n(-y * 0.36)}L${n(-x * 0.42)} ${n(-y)}M${n(x)} ${n(-y * 0.4)}L${n(x * 0.42)} ${n(-y * 0.36)}L${n(x * 0.42)} ${n(-y)}M${n(-x)} ${n(y * 0.4)}L${n(-x * 0.42)} ${n(y * 0.36)}L${n(-x * 0.42)} ${n(y)}M${n(x)} ${n(y * 0.4)}L${n(x * 0.42)} ${n(y * 0.36)}L${n(x * 0.42)} ${n(y)}M${n(-x * 0.42)} ${n(-y * 0.36)}H${n(x * 0.42)}V${n(y * 0.36)}H${n(-x * 0.42)}Z" ${style}/>`;
  if (a.forme === "toupie") return `<path d="M0 ${n(-y)}V${n(y)}M${n(-x)} ${n(y * 0.1)}L0 ${n(y * 0.24)}L${n(x)} ${n(y * 0.1)}" ${style}/>`;
  if (a.forme === "cube") return `<path d="M${n(-x)} ${n(-y * 0.62)}H${n(x)}" ${style}/>`;
  if (a.forme === "medaille") return `<circle r="${n(y * 0.74)}" ${style}/>`;
  return "";
}

export type OptionsPerle = { cle: string; photo?: string | null };

/** Une perle, centrée en (0, 0), trou à l'horizontale, à l'échelle du millimètre. */
export function dessinerPerle(a: Apparence, { cle, photo }: OptionsPerle): string {
  if (a.type === "fermoir") return dessinerFermoir(a);
  const d = a.forme === "medaille" ? ellipse(a.tailleMm / 2, a.tailleMm / 2) : contour(a);
  const petit = Math.min(a.tailleMm, Math.max(a.longueurMm, a.tailleMm * 0.4));
  const trait = Math.min(1.5, Math.max(0.42, petit * 0.105));
  const [w, h] = [Math.max(a.longueurMm, a.tailleMm), a.tailleMm];
  const { dessous, dessus } = lumiere(a, a.couleur1);
  const fond = foncer(a.couleur1, a.finition === "mat" ? 0.13 : 0.2);
  const image =
    a.motif === "photo" && photo
      ? `<image href="${photo}" x="${n(-w / 2)}" y="${n(-w / 2)}" width="${n(w)}" height="${n(w)}" preserveAspectRatio="xMidYMid slice"/>`
      : "";
  return (
    `<clipPath id="${cle}"><path d="${d}"/></clipPath>` +
    // L'encre déborde un peu en bas à droite, comme sur le logo.
    `<path d="${d}" fill="${ENCRE}" stroke="${ENCRE}" stroke-width="${n(trait * 1.7)}" stroke-linejoin="round" transform="translate(${n(trait * 0.22)} ${n(trait * 0.32)})"/>` +
    `<g clip-path="url(#${cle})"><rect x="${n(-w)}" y="${n(-h)}" width="${n(w * 2)}" height="${n(h * 2)}" fill="${a.motif === "uni" ? fond : a.couleur1}"/>` +
    (image || `${dessous}${motif(a)}`) +
    (a.motif !== "uni" && !image ? `<path d="M${n(w * 0.62)} ${n(-h)}Q${n(w * 0.62)} ${n(h * 0.62)} ${n(-w)} ${n(h * 0.42)}V${n(h)}H${n(w)}V${n(-h)}Z" fill="${ENCRE}" opacity=".16"/>` : "") +
    (image ? "" : aretes(a, trait) + dessus) +
    `</g>`
  );
}

function dessinerFermoir(a: Apparence): string {
  const [c, ombre] = [a.couleur1, foncer(a.couleur1, 0.28)];
  const anneau = (x: number, y: number, r: number, e: number) =>
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="none" stroke="${ENCRE}" stroke-width="${n(e + 1.1)}"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="none" stroke="${c}" stroke-width="${n(e)}"/>`;
  switch (a.forme) {
    case "toggle":
      return (
        anneau(-4, 0, 4.4, 1.5) +
        `<path d="M4.4 -6.4V6.4" stroke="${ENCRE}" stroke-width="3" stroke-linecap="round"/><path d="M4.4 -6.4V6.4" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>`
      );
    case "aimant":
      return `<path d="${arrondi(12, 6, 2.6)}" fill="${ENCRE}" stroke="${ENCRE}" stroke-width="1.3"/><path d="${arrondi(12, 6, 2.6)}" fill="${c}"/><path d="M0 -3V3" stroke="${ENCRE}" stroke-width="1"/><path d="M-4 -1.2H-1.4M1.6 -1.2H4" stroke="#fff" stroke-width="1" stroke-linecap="round"/>`;
    case "anneau":
      return anneau(-3.4, 0, 3.6, 1.6) + anneau(4.4, 0, 2.1, 1.1) + `<circle cx="-5.6" cy="-3" r="1.1" fill="${ombre}" stroke="${ENCRE}" stroke-width=".6"/>`;
    default:
      return (
        anneau(6.6, 0, 2.2, 1.1) +
        `<path d="M4.4 -.6C3.6 -4.2 -2.6 -5 -5.6 -2.4C-8 -.2 -6.8 3.6 -3.4 4C0 4.4 3.6 3 4.4 .8Z" fill="${ENCRE}" stroke="${ENCRE}" stroke-width="1.4" stroke-linejoin="round"/>` +
        `<path d="M4.4 -.6C3.6 -4.2 -2.6 -5 -5.6 -2.4C-8 -.2 -6.8 3.6 -3.4 4C0 4.4 3.6 3 4.4 .8Z" fill="${c}"/>` +
        `<path d="M1.8 -.7C.6 -2.4 -2.8 -2.8 -4.2 -1.2C-5.4 .4 -4.6 2 -2.8 2.2C-.8 2.4 1.2 1.6 1.8 .5Z" fill="#fff" stroke="${ENCRE}" stroke-width=".7"/>`
      );
  }
}

/* ---------- Le fil ---------- */

type Courbe = ReturnType<typeof courbePlate>;

function dessinerFil(fil: Apparence, courbe: Courbe): string {
  const epaisseur = Math.max(0.7, fil.tailleMm);
  if (fil.forme === "chaine") {
    const pas = Math.max(2.4, fil.tailleMm * 1.35);
    const maillons = Math.floor(courbe.longueur / pas);
    const [encre, metal] = ["", ""].map((_, k) =>
      Array.from({ length: maillons }, (_, i) => {
        const p = pointPlat(courbe, (i + 0.5) * pas);
        const [rx, ry] = [pas * 0.62, i % 2 ? epaisseur * 0.2 : epaisseur * 0.52];
        return `<ellipse rx="${n(rx)}" ry="${n(ry)}" transform="translate(${n(p.x)} ${n(p.y)}) rotate(${n((p.angle * 180) / Math.PI)})" ${k === 0 ? "" : `stroke="${fil.couleur1}" stroke-width="${n(epaisseur * 0.26)}"`}/>`;
      }).join(""),
    ) as [string, string];
    return `<g fill="none" stroke="${ENCRE}" stroke-width="${n(epaisseur * 0.26 + 0.9)}">${encre}</g><g fill="none">${metal}</g>`;
  }
  const d = `M${courbe.points.filter((_, i) => i % 3 === 0).map((p) => `${n(p.x)} ${n(p.y)}`).join("L")}Z`;
  const torsade =
    fil.forme === "cordon"
      ? `<path d="${d}" stroke="${foncer(fil.couleur1, clarte(fil.couleur1) > 0.5 ? 0.22 : 0.45)}" stroke-width="${n(epaisseur * 0.5)}" stroke-dasharray="${n(epaisseur * 0.7)} ${n(epaisseur * 1.3)}"/>`
      : `<path d="${d}" stroke="#fff" stroke-width="${n(epaisseur * 0.3)}" opacity=".7"/>`;
  return `<g fill="none" stroke-linejoin="round"><path d="${d}" stroke="${ENCRE}" stroke-width="${n(epaisseur + 1)}"/><path d="${d}" stroke="${fil.couleur1}" stroke-width="${n(epaisseur)}"/>${torsade}</g>`;
}

/* ---------- Le collier entier ---------- */

type Pieces = Map<number, Apparence & { id: number; photo?: string | null }>;

export type OptionsCollier = {
  /** Préfixe des identifiants, à changer si plusieurs dessins sont dans la même page. */
  cle?: string;
  /** Couleur de fond, transparent sans elle. */
  fond?: string;
  /** Rapport largeur sur hauteur. */
  format?: number;
  marge?: number;
  /** Images des perles photographiées, déjà lisibles depuis le dessin. */
  photos?: Map<number, string>;
  titre?: string;
};

/** Le collier posé à plat, vu de dessus. Renvoie un document SVG complet. */
export function dessinerCollier(c: Composition, pieces: Pieces, options: OptionsCollier = {}): string {
  const { cle = "c", fond, format = 1, marge = 12, photos, titre } = options;
  const longueur = c.longueurCm * 10;
  const courbe = courbePlate(longueur);
  const fil = pieces.get(c.filId);
  const fermoir = pieces.get(c.fermoirId);
  const pendentif = c.pendentifId ? pieces.get(c.pendentifId) : undefined;

  const perles = c.perles.flatMap((id) => pieces.get(id) ?? []);
  const milieu = Math.ceil(perles.length / 2);
  const rang = pendentif ? [...perles.slice(0, milieu), pendentif, ...perles.slice(milieu)] : perles;
  const places = repartir(rang.map((p) => p.longueurMm), longueur);

  const definitions = [...new Set(rang)]
    .map((p) => `<g id="${cle}-${p.id}">${dessinerPerle(p, { cle: `${cle}-d${p.id}`, photo: photos?.get(p.id) })}</g>`)
    .join("");

  let bas = Math.max(...courbe.points.map((p) => p.y));
  const posees = rang
    .map((p, i) => {
      const q = pointPlat(courbe, places[i]!);
      if (p === pendentif) {
        const attache = 3.2;
        bas = Math.max(bas, q.y + attache + p.tailleMm);
        return (
          `<circle cx="${n(q.x)}" cy="${n(q.y + attache * 0.4)}" r="2.2" fill="none" stroke="${ENCRE}" stroke-width="1.9"/><circle cx="${n(q.x)}" cy="${n(q.y + attache * 0.4)}" r="2.2" fill="none" stroke="${fermoir?.couleur1 ?? "#D9A93A"}" stroke-width=".9"/>` +
          `<use href="#${cle}-${p.id}" x="${n(q.x)}" y="${n(q.y + attache + p.tailleMm / 2)}"/>`
        );
      }
      bas = Math.max(bas, q.y + p.tailleMm / 2);
      // Une perle ronde ne tourne pas : l'éclat reste en haut à gauche, comme sur le logo.
      const tourne = p.forme !== "ronde" || p.motif === "raye" || p.motif === "photo";
      return `<use href="#${cle}-${p.id}" transform="translate(${n(q.x)} ${n(q.y)})${tourne ? ` rotate(${n((q.angle * 180) / Math.PI)})` : ""}"/>`;
    })
    // Le pendentif passe au-dessus de ses voisines.
    .sort((a, b) => Number(a.startsWith("<circle")) - Number(b.startsWith("<circle")))
    .join("");

  const haut = Math.min(...courbe.points.map((p) => p.y)) - 6;
  const demi = Math.max(...courbe.points.map((p) => p.x)) + Math.max(4, ...rang.map((p) => p.tailleMm / 2));
  let [l, h] = [demi * 2 + marge * 2, bas - haut + marge * 2];
  if (l / h < format) l = h * format;
  else h = l / format;
  const centreY = (haut + bas) / 2;
  const boite = [-l / 2, centreY - h / 2, l, h].map(n).join(" ");

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${boite}">${titre ? `<title>${echapper(titre)}</title>` : ""}<defs>${definitions}</defs>` +
    (fond ? `<rect x="${n(-l / 2)}" y="${n(centreY - h / 2)}" width="${n(l)}" height="${n(h)}" fill="${fond}"/>` : "") +
    (fil ? dessinerFil(fil, courbe) : "") +
    posees +
    (fermoir ? `<g transform="translate(0 ${n(courbe.points[0]!.y)})">${dessinerFermoir(fermoir)}</g>` : "") +
    `</svg>`
  );
}

/** Une pièce seule, pour les bocaux, les listes et les fiches de préparation. */
export function dessinerPiece(a: Apparence, { cle = "p", photo, marge = 0.16 }: { cle?: string; photo?: string | null; marge?: number } = {}) {
  let contenu: string;
  let taille: number;
  if (a.type === "fil") {
    // Un petit écheveau : trois boucles du même fil.
    taille = 26;
    const boucle = (y: number) => `M-10 ${y}C-10 ${y - 9} 10 ${y - 9} 10 ${y}S-10 ${y + 9} -10 ${y}Z`;
    const e = Math.max(1.4, a.tailleMm * 1.3);
    const pointille = a.forme === "chaine" ? ` stroke-dasharray="${n(e * 1.1)} ${n(e * 0.7)}"` : "";
    contenu = [-4, 0, 4]
      .map((y) => `<path d="${boucle(y)}" fill="none" stroke="${ENCRE}" stroke-width="${n(e + 1.3)}"/><path d="${boucle(y)}" fill="none" stroke="${a.couleur1}" stroke-width="${n(e)}"${pointille}/>`)
      .join("");
  } else if (a.type === "fermoir") {
    taille = 18;
    contenu = dessinerFermoir(a);
  } else {
    taille = Math.max(a.tailleMm * (a.forme === "etoile" ? 1.1 : 1), a.longueurMm);
    contenu = dessinerPerle(a, { cle, photo });
  }
  const cote = taille * (1 + marge * 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[-cote / 2, -cote / 2, cote, cote].map(n).join(" ")}">${contenu}</svg>`;
}

export const echapper = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Adresse utilisable dans une balise image. */
export const enAdresse = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

/** Teinte de fond qui fait ressortir le collier. */
export function fondPour(couleurs: string[]) {
  const claire = couleurs.reduce((s, c) => s + clarte(c), 0) / Math.max(1, couleurs.length);
  return claire > 0.55 ? melanger(PARFUMS.framboise, "#FFFFFF", 0.1) : PARFUMS.reineclaude;
}
