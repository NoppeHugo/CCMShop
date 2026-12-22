/** Petites opérations sur des couleurs hexadécimales, sans dépendance. */

export type Rvb = [number, number, number];

export const PARFUMS = {
  reineclaude: "#D3DC2B",
  reineclaudeFonce: "#A9B41A",
  fraise: "#E8321F",
  fraiseFonce: "#B81F12",
  framboise: "#C8175A",
  mirabelle: "#FFC21A",
  myrtille: "#3A3FA8",
  mure: "#2B0F1E",
  papier: "#FFFFFF",
} as const;

export const estCouleur = (v: string) => /^#[0-9a-f]{6}$/i.test(v);

export function lireCouleur(hex: string): Rvb {
  const propre = estCouleur(hex) ? hex : "#888888";
  return [1, 3, 5].map((i) => parseInt(propre.slice(i, i + 2), 16)) as Rvb;
}

export const ecrireCouleur = (rvb: Rvb) =>
  `#${rvb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;

/** `part` va de 0 (toute la première couleur) à 1 (toute la seconde). */
export function melanger(a: string, b: string, part: number) {
  const [x, y] = [lireCouleur(a), lireCouleur(b)];
  return ecrireCouleur(x.map((v, i) => v + (y[i]! - v) * part) as Rvb);
}

export const eclaircir = (c: string, part: number) => melanger(c, "#FFFFFF", part);
/** On fonce vers la mûre, pas vers le noir : l'ombre garde la chaleur du dessin. */
export const foncer = (c: string, part: number) => melanger(c, PARFUMS.mure, part);

/** Luminance perçue, de 0 (noir) à 1 (blanc). */
export function clarte(c: string) {
  const [r, v, b] = lireCouleur(c).map((x) => {
    const l = x / 255;
    return l <= 0.04045 ? l / 12.92 : ((l + 0.055) / 1.055) ** 2.4;
  }) as Rvb;
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}

/** Teinte de 0 à 360, saturation et clarté de 0 à 1. Sert à ranger les perles par couleur. */
export function teinte(c: string) {
  const [r, v, b] = lireCouleur(c).map((x) => x / 255) as Rvb;
  const max = Math.max(r, v, b);
  const min = Math.min(r, v, b);
  const l = (max + min) / 2;
  const ecart = max - min;
  if (ecart === 0) return { t: 0, s: 0, l };
  const s = ecart / (1 - Math.abs(2 * l - 1));
  const t = max === r ? ((v - b) / ecart + 6) % 6 : max === v ? (b - r) / ecart + 2 : (r - v) / ecart + 4;
  return { t: t * 60, s, l };
}
