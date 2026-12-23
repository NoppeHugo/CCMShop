/** Un bocal rempli de perles : la façon dont l'atelier range tout. Même trait que le logo. */
import { PARFUMS as P } from "@/outils/couleur";
import { dessinerPerle, hasard, type Apparence } from "./dessin";

const n = (v: number) => String(Math.round(v * 10) / 10);

const CORPS = "M27 21C27 28 13 30 12 43V98Q12 114 28 114H72Q88 114 88 98V43C87 30 73 28 73 21Z";

export type OptionsBocal = {
  /** Préfixe des identifiants, différent pour chaque bocal de la page. */
  cle: string;
  photo?: string | null;
  /** De 0 (vide) à 1 (plein). */
  niveau?: number;
  couvercle?: string;
};

export function dessinerBocal(a: Apparence, { cle, photo, niveau = 0.85, couvercle = P.fraise }: OptionsBocal): string {
  const alea = hasard(Math.round(a.tailleMm * 100) + a.couleur1.charCodeAt(2) * 31 + a.couleur1.charCodeAt(5));
  // Une petite perle reste petite dans son bocal, sans devenir illisible.
  const cote = Math.max(13, Math.min(31, 7 + a.tailleMm * 1.55));
  const grand = Math.max(a.tailleMm, a.longueurMm);
  const echelle = cote / grand;
  const [l, h] = [Math.max(cote * 0.62, a.longueurMm * echelle), Math.max(cote * 0.7, a.tailleMm * echelle)];
  const haut = 112 - Math.max(0, Math.min(1, niveau)) * 78;
  const posees: string[] = [];
  for (let y = 111 - h / 2, rang = 0; y > haut - h * 0.2; y -= h * 0.8, rang++)
    for (let x = 14 + l * (rang % 2 ? 0.95 : 0.45); x < 88; x += l * 0.98)
      posees.push(`<use href="#${cle}" transform="translate(${n(x + (alea() - 0.5) * 3)} ${n(y + (alea() - 0.5) * 3)}) rotate(${n((alea() - 0.5) * 50)}) scale(${n(echelle * 10) === "0" ? 0.1 : (Math.round(echelle * 100) / 100).toString()})"/>`);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 119"><defs><clipPath id="${cle}-b"><path d="${CORPS}"/></clipPath><g id="${cle}">${dessinerPerle(a, { cle: `${cle}-p`, photo })}</g></defs>` +
    `<path d="${CORPS}" fill="${P.mure}" stroke="${P.mure}" stroke-width="5" stroke-linejoin="round" transform="translate(1.6 2.2)"/>` +
    `<g clip-path="url(#${cle}-b)"><rect width="100" height="119" fill="#fff"/>${posees.reverse().join("")}<path d="M92 20V119H78C84 92 85 56 80 20Z" fill="${P.mure}" opacity=".1"/></g>` +
    `<path d="${CORPS}" fill="none" stroke="${P.mure}" stroke-width="3.2" stroke-linejoin="round"/>` +
    `<path d="M20.500 46V74M20.500 82V86" stroke="#fff" stroke-width="5" stroke-linecap="round"/>` +
    `<rect x="20" y="4" width="60" height="18" rx="4.500" fill="${couvercle}" stroke="${P.mure}" stroke-width="3.2"/><path d="M27 9.500H52" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".75"/></svg>`
  );
}

/** Le bocal se vide à mesure que le stock baisse. */
export const niveauBocal = (stock: number) => (stock <= 0 ? 0 : Math.min(0.92, 0.22 + stock / 60));
