import { dessinerPerle, type Apparence } from "@/atelier3d/dessin";
import { PARFUMS as P } from "@/outils/couleur";
import s from "./Fermoir.module.css";

const perle = (couleur1: string, taille: number, v: Partial<Apparence> = {}): Apparence => ({
  type: "perle", forme: "ronde", finition: "brillant", motif: "uni", couleur1, couleur2: "#FFFFFF", couleur3: P.mirabelle, tailleMm: taille, longueurMm: taille, ...v,
});

/** La suite de perles de la marque, dans l'ordre du collier dessiné sur le pot. */
export const SUITE: Apparence[] = [
  perle(P.framboise, 32),
  perle("#FFFFFF", 22),
  perle(P.mirabelle, 27),
  perle(P.myrtille, 34, { motif: "pois" }),
  perle(P.reineclaude, 24),
  perle("#FFFFFF", 30, { motif: "raye", couleur2: P.fraise }),
  perle(P.fraise, 21),
  perle("#F6EFE8", 27, { finition: "nacre" }),
];

const LARGEUR = 1600;
/** Un fil un peu lâche, d'un bord à l'autre de l'écran. */
const hauteur = (x: number) => 26 + 58 * (1 - (2 * x) / LARGEUR) ** 2 * -1 + 58;

/**
 * Le collier qui ferme chaque page : une rangée de perles et le fermoir au milieu.
 * Sur l'accueil, le fil déroulé tout au long de la page vient s'y accrocher.
 */
export function Fermoir() {
  const cote = (sens: 1 | -1) => {
    const groupes = [];
    let x = LARGEUR / 2 + sens * 74;
    for (let i = 0; x > 0 && x < LARGEUR; i++) {
      const a = SUITE[i % SUITE.length]!;
      x += (sens * a.tailleMm) / 2;
      groupes.push(`<use href="#f${i % SUITE.length}" x="${x.toFixed(1)}" y="${hauteur(x).toFixed(1)}"/>`);
      // Des groupes de quelques perles, du fil nu entre deux.
      x += sens * (a.tailleMm / 2 + (i % 5 === 4 ? 58 : 0));
    }
    return groupes.join("");
  };
  const fil = Array.from({ length: 41 }, (_, i) => `${(i / 40) * LARGEUR} ${hauteur((i / 40) * LARGEUR).toFixed(1)}`).join("L");
  const y = hauteur(LARGEUR / 2);
  const dessin =
    `<defs>${SUITE.map((a, i) => `<g id="f${i}">${dessinerPerle(a, { cle: `fc${i}` })}</g>`).join("")}</defs>` +
    `<path d="M${fil}" fill="none" stroke="${P.mure}" stroke-width="4"/>${cote(-1)}${cote(1)}` +
    // Le mousqueton et son anneau, plus gros que nature : c'est lui qui fait « clic ».
    `<g fill="none" stroke-linecap="round"><rect x="${LARGEUR / 2 - 46}" y="${y - 9}" width="92" height="18" fill="#fff"/><circle cx="${LARGEUR / 2 + 38}" cy="${y}" r="17" stroke="${P.mure}" stroke-width="12"/><circle cx="${LARGEUR / 2 + 38}" cy="${y}" r="17" stroke="${P.mirabelle}" stroke-width="6"/></g>` +
    `<path d="M${LARGEUR / 2 + 24} ${y - 5}C${LARGEUR / 2 + 18} ${y - 33} ${LARGEUR / 2 - 30} ${y - 36} ${LARGEUR / 2 - 50} ${y - 16}C${LARGEUR / 2 - 68} ${y + 4} ${LARGEUR / 2 - 58} ${y + 30} ${LARGEUR / 2 - 32} ${y + 32}C${LARGEUR / 2 - 4} ${y + 34} ${LARGEUR / 2 + 20} ${y + 26} ${LARGEUR / 2 + 24} ${y + 7}" fill="none" stroke="${P.mure}" stroke-width="19" stroke-linecap="round"/>` +
    `<path d="M${LARGEUR / 2 + 24} ${y - 5}C${LARGEUR / 2 + 18} ${y - 33} ${LARGEUR / 2 - 30} ${y - 36} ${LARGEUR / 2 - 50} ${y - 16}C${LARGEUR / 2 - 68} ${y + 4} ${LARGEUR / 2 - 58} ${y + 30} ${LARGEUR / 2 - 32} ${y + 32}C${LARGEUR / 2 - 4} ${y + 34} ${LARGEUR / 2 + 20} ${y + 26} ${LARGEUR / 2 + 24} ${y + 7}" fill="none" stroke="${P.mirabelle}" stroke-width="12" stroke-linecap="round"/>`;
  return (
    <div className={s.zone} data-fermoir aria-hidden="true">
      <svg viewBox={`0 0 ${LARGEUR} 130`} width={LARGEUR} height={130} dangerouslySetInnerHTML={{ __html: dessin }} />
      <span className={`main ${s.clic}`}>clic&nbsp;!</span>
    </div>
  );
}
