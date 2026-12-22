/**
 * Dessine le logo de Colliers-Colliers Maison et toutes ses déclinaisons.
 *
 *   node scripts/marque.mjs
 *
 * Tout est vectoriel. Les textes sont convertis en tracés : le logo reste le même
 * partout (site, mails, cartes imprimées), même là où les polices ne sont pas installées.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import sharp from "sharp";

const require = createRequire(import.meta.url);
const fontkit = require("fontkit");

const RACINE = path.resolve(import.meta.dirname, "..");
const SORTIE = path.join(RACINE, "public", "marque");

/* Chaque couleur porte le nom d'une confiture. */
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
};
const P = PARFUMS;

const police = (paquet, graisse) =>
  fontkit.openSync(
    path.join(
      RACINE,
      "node_modules/@fontsource",
      paquet,
      "files",
      `${paquet}-latin-${graisse}-normal.woff2`,
    ),
  );
const cursive = police("playwrite-be-wal", 400);
const titre = police("londrina-solid", 900);

const n = (v) => Number(v.toFixed(1));

/** Convertit un texte en tracé SVG. `x` est le bord gauche, `y` la ligne de base. */
function trace(fonte, texte, { x, y, taille, interlettre = 0, ancre = "gauche" }) {
  const composition = fonte.layout(texte);
  const e = taille / fonte.unitsPerEm;
  let largeur = 0;
  composition.positions.forEach((p) => (largeur += p.xAdvance * e + interlettre));
  let curseur = ancre === "centre" ? x - largeur / 2 : ancre === "droite" ? x - largeur : x;
  const morceaux = [];
  composition.glyphs.forEach((glyphe, i) => {
    const pos = composition.positions[i];
    const gx = curseur + pos.xOffset * e;
    const gy = y - pos.yOffset * e;
    for (const { command, args } of glyphe.path.commands) {
      const lettre = { moveTo: "M", lineTo: "L", quadraticCurveTo: "Q", bezierCurveTo: "C", closePath: "Z" }[command];
      const pts = [];
      for (let k = 0; k < args.length; k += 2) pts.push(n(gx + args[k] * e), n(gy - args[k + 1] * e));
      morceaux.push(lettre + pts.join(" "));
    }
    curseur += pos.xAdvance * e + interlettre;
  });
  return { d: morceaux.join(""), largeur };
}

/** Petit hasard reproductible : le trait tremble toujours de la même façon. */
function hasard(graine) {
  let s = graine;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
}

/* ------------------------------------------------------------------ */
/* Le pot                                                              */
/* ------------------------------------------------------------------ */

const CORPS =
  "M188 352C176 470 170 640 176 806C180 912 236 972 334 982C446 993 560 993 670 980C768 968 820 908 823 802C829 640 826 470 812 350Z";

const DOME =
  "M190 276C158 176 214 98 330 80C442 63 566 62 678 82C792 102 842 180 808 276C700 312 300 314 190 276Z";

function jupe() {
  const r = hasard(41);
  const pointes = 17;
  const pts = [];
  for (let i = 0; i <= pointes * 2; i++) {
    const t = i / (pointes * 2);
    const x = 78 + t * 846;
    const creux = 66 * Math.sin(Math.PI * t);
    const y = 338 + creux + (i % 2 === 0 ? 24 : -14) + r() * 5;
    pts.push(`${n(x + r() * 4)} ${n(y)}`);
  }
  return `M186 262C150 286 112 312 78 340L${pts.join("L")}L922 340C888 312 850 286 814 262C700 300 300 300 186 262Z`;
}
const JUPE = jupe();

/**
 * Le vichy, dessiné case par case pour suivre la rondeur du tissu.
 * Case claire (mirabelle) quand les deux fils sont clairs, foncée quand les deux sont foncés,
 * le rouge du fond fait le reste. Aucun effet de transparence : ça s'imprime sans surprise.
 */
function vichy() {
  const colonnes = 23;
  const cote = (i) => Math.sin(((i / colonnes) * 2 - 1) * 1.36) / Math.sin(1.36);
  const dome = (i, v) => {
    const u = cote(i);
    const demi = 214 + 128 * Math.sin(Math.min(1, v * 1.18) * Math.PI * 0.5) - 16 * v;
    return [500 + u * demi, 58 + v * 236 + (1 - u * u) * (10 + 22 * v)];
  };
  const jupe = (i, v) => {
    const u = cote(i);
    return [500 + u * (320 + v * 128), 262 + v * 112 + (1 - u * u) * (30 + 50 * v)];
  };
  const cases = (plan, rangs, decalage) => {
    const clair = [];
    const fonce = [];
    for (let j = 0; j < rangs; j++)
      for (let i = 0; i < colonnes; i++) {
        const pair = i % 2 === 1;
        const rang = (j + decalage) % 2 === 1;
        if (pair !== rang) continue;
        const [a, b, c, d] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => plan(x, y / rangs).map(n).join(" "));
        (pair ? clair : fonce).push(`M${a}L${b}L${c}L${d}Z`);
      }
    return { clair: clair.join(""), fonce: fonce.join("") };
  };
  return { dome: cases(dome, 9, 0), jupe: cases(jupe, 5, 1) };
}

/** Le collier passé autour du col. */
function perlesDuCol() {
  const suite = [
    ["papier", 23], ["mirabelle", 25], ["framboise", 27], ["papier", 25], ["myrtille", 28], ["mirabelle", 30],
    ["framboise", 32], ["reineclaude", 40],
    ["framboise", 32], ["mirabelle", 30], ["myrtille", 28], ["papier", 25], ["framboise", 27], ["mirabelle", 25], ["papier", 23],
  ];
  const total = suite.reduce((s, [, r]) => s + r * 2, 0);
  const courbe = (t) => ({ x: 182 + t * 636, y: 272 + 92 * (1 - Math.pow(Math.abs(2 * t - 1), 2.1)) });
  // Longueur d'arc approchée, pour que les perles se touchent sans se chevaucher.
  const pas = 400;
  const cumul = [0];
  let avant = courbe(0);
  for (let i = 1; i <= pas; i++) {
    const p = courbe(i / pas);
    cumul.push(cumul[i - 1] + Math.hypot(p.x - avant.x, p.y - avant.y));
    avant = p;
  }
  const L = cumul[pas];
  const e = L / total;
  let s = 0;
  return suite.map(([couleur, r]) => {
    s += r * e;
    const i = cumul.findIndex((c) => c >= s);
    s += r * e;
    return { ...courbe(i / pas), r: r * e, couleur };
  });
}

function perleSvg({ x, y, r, couleur }) {
  const trait = Math.max(7, r * 0.26);
  return (
    `<circle cx="${n(x + 1.5)}" cy="${n(y + 2.5)}" r="${n(r + trait * 0.42)}" fill="${P.mure}"/>` +
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r - trait * 0.42)}" fill="${P[couleur]}"/>` +
    `<ellipse cx="${n(x - r * 0.26)}" cy="${n(y - r * 0.32)}" rx="${n(r * 0.2)}" ry="${n(r * 0.13)}" fill="#fff" ${couleur === "papier" ? 'opacity="0"' : ""} transform="rotate(-32 ${n(x - r * 0.26)} ${n(y - r * 0.32)})"/>`
  );
}

const ETIQUETTE = (m = 0) => {
  const [g, h, d, b, c] = [232 + m, 446 + m, 768 - m, 850 - m, 50 - m * 0.42];
  return `M${n(g + c)} ${h}L${n(d - c)} ${h}L${d} ${n(h + c)}L${d} ${n(b - c)}L${n(d - c)} ${b}L${n(g + c)} ${b}L${g} ${n(b - c)}L${g} ${n(h + c)}Z`;
};

function ecriture() {
  const cent = trace(titre, "100%", { x: 500, y: 562, taille: 96, ancre: "centre", interlettre: 4 });
  const un = trace(cursive, "Colliers-", { x: 282, y: 657, taille: 55 });
  const deux = trace(cursive, "Colliers", { x: 724, y: 736, taille: 55, ancre: "droite" });
  const trois = trace(cursive, "Maison", { x: 480, y: 814, taille: 55, ancre: "centre" });
  return { cent: cent.d, cursif: un.d + deux.d + trois.d };
}

/** Le pot complet. `texte: false` donne la version icône, lisible en tout petit. */
export function pot({ texte = true, decoupe = false, ombre = false, id = "p" } = {}) {
  const v = vichy();
  const t = ecriture();
  const silhouette = [CORPS, JUPE, DOME].map((d) => `<path d="${d}"/>`).join("");
  const perles = perlesDuCol();
  return [
    `<defs><clipPath id="${id}-tissu"><path d="${JUPE}"/></clipPath><clipPath id="${id}-dome"><path d="${DOME}"/></clipPath><clipPath id="${id}-corps"><path d="${CORPS}"/></clipPath></defs>`,
    ombre ? `<g fill="${P.mure}" stroke="${P.mure}" stroke-width="92" stroke-linejoin="round" transform="translate(20 24)">${silhouette}</g>` : "",
    decoupe ? `<g fill="#fff" stroke="${P.mure}" stroke-width="92" stroke-linejoin="round">${silhouette}</g><g fill="#fff" stroke="#fff" stroke-width="74" stroke-linejoin="round">${silhouette}</g>` : "",

    // Corps du pot : l'encre déborde un peu de la couleur, comme un tampon mal calé.
    `<path d="${CORPS}" fill="${P.mure}" stroke="${P.mure}" stroke-width="20" stroke-linejoin="round" transform="translate(5 6)"/>`,
    `<path d="${CORPS}" fill="${P.reineclaude}"/>`,
    `<g clip-path="url(#${id}-corps)"><path d="M762 340C792 500 798 690 786 806C776 892 726 930 640 942C540 954 430 956 330 946C360 1000 700 1010 780 980L870 900L870 340Z" fill="${P.reineclaudeFonce}"/><path d="M212 452C207 530 204 610 206 690" stroke="#fff" stroke-width="20" stroke-linecap="round" fill="none"/><path d="M208 740L209 766" stroke="#fff" stroke-width="20" stroke-linecap="round"/></g>`,
    `<g stroke="${P.mure}" stroke-width="13" stroke-linecap="round" fill="none"><path d="M318 894C320 914 323 932 328 948"/><path d="M440 902C441 922 442 940 444 958"/><path d="M562 902C562 922 561 940 559 958"/><path d="M684 892C682 912 679 930 674 946"/></g>`,

    // Le tissu : la jupe d'abord, le dôme ensuite.
    `<path d="${JUPE}" fill="${P.mure}" stroke="${P.mure}" stroke-width="20" stroke-linejoin="round" transform="translate(4 7)"/>`,
    `<g clip-path="url(#${id}-tissu)"><rect x="40" y="230" width="920" height="260" fill="${P.fraise}"/><path d="${v.jupe.fonce}" fill="${P.fraiseFonce}"/><path d="${v.jupe.clair}" fill="${P.mirabelle}"/></g>`,
    `<g stroke="${P.mure}" stroke-width="9" stroke-linecap="round" fill="none"><path d="M204 306C176 326 156 340 138 350"/><path d="M286 332C268 356 256 372 246 392"/><path d="M714 332C732 356 744 372 754 392"/><path d="M796 306C824 326 844 340 862 350"/></g>`,
    `<path d="${DOME}" fill="${P.mure}" stroke="${P.mure}" stroke-width="20" stroke-linejoin="round" transform="translate(3 6)"/>`,
    `<g clip-path="url(#${id}-dome)"><rect x="140" y="40" width="720" height="290" fill="${P.fraise}"/><path d="${v.dome.fonce}" fill="${P.fraiseFonce}"/><path d="${v.dome.clair}" fill="${P.mirabelle}"/></g>`,

    // Le collier.
    perles.map(perleSvg).join(""),

    // L'étiquette.
    `<path d="${ETIQUETTE(-6)}" fill="${P.mure}" transform="translate(7 9)"/>`,
    `<path d="${ETIQUETTE(0)}" fill="#fff" stroke="${P.framboise}" stroke-width="13" stroke-linejoin="round"/>`,
    texte
      ? `<path d="${ETIQUETTE(19)}" fill="none" stroke="${P.framboise}" stroke-width="4" stroke-linejoin="round"/><path d="${t.cent}" fill="${P.framboise}"/><path d="${t.cursif}" fill="${P.framboise}" stroke="${P.framboise}" stroke-width="4.6" stroke-linejoin="round" stroke-linecap="round"/>`
      : `<path d="${trace(titre, "100%", { x: 500, y: 722, taille: 220, ancre: "centre", interlettre: 4 }).d}" fill="${P.framboise}"/>`,
  ].join("");
}

/** Version minuscule (onglet du navigateur, pastille) : moins de détails, traits plus gras. */
export function potMini() {
  const collier = [
    [14.5, 25.4, 3.4, "papier"], [21.6, 28.2, 4, "framboise"], [32, 29.6, 5, "myrtille"], [42.4, 28.2, 4, "framboise"], [49.5, 25.4, 3.4, "papier"],
  ];
  return [
    `<path d="M13 26C11.6 38 11.6 47 13 54C14.2 59.6 18 61.4 24 61.8C29 62.2 35 62.2 40 61.8C46 61.4 49.8 59.6 51 54C52.4 47 52.4 38 51 26Z" fill="${P.reineclaude}" stroke="${P.mure}" stroke-width="3.2" stroke-linejoin="round"/>`,
    `<path d="M12 23L4 30L9 32L13 30L18 34L24 31L32 36L40 31L46 34L51 30L55 32L60 30L52 23Z" fill="${P.fraise}" stroke="${P.mure}" stroke-width="3" stroke-linejoin="round"/>`,
    `<path d="M12.5 23.5C10 12 16 4.4 24 3C29 2.2 35 2.2 40 3C48 4.4 54 12 51.5 23.5C44 26.6 20 26.6 12.5 23.5Z" fill="${P.fraise}" stroke="${P.mure}" stroke-width="3" stroke-linejoin="round"/>`,
    `<g fill="${P.mirabelle}"><path d="M18.6 8.6h5.2v4.6h-5.6z"/><path d="M29.2 7.6h5.6v4.8h-5.6z"/><path d="M40.2 8.6h5.2l.4 4.6h-5.6z"/><path d="M17.4 16.6h6v4.6h-6z"/><path d="M29 16.6h6v4.6h-6z"/><path d="M40.6 16.6h6v4.6h-6z"/></g>`,
    collier.map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${P[c]}" stroke="${P.mure}" stroke-width="2.2"/>`).join(""),
    `<path d="M21 38h22l3 3v11l-3 3h-22l-3-3v-11z" fill="#fff" stroke="${P.framboise}" stroke-width="2.6" stroke-linejoin="round"/><path d="M24 46.5h16" stroke="${P.framboise}" stroke-width="3" stroke-linecap="round"/>`,
  ].join("");
}

/**
 * La nappe : une bande de vichy au bord cranté qui ondule à peine, faite pour se répéter à l'infini
 * vers la droite. Le même tissu que sur le pot, posé en haut des pages et des mails.
 */
export function nappe({ largeur = 480, hauteur = 132, maille = 12, vague = 3.5, cran = 11 } = {}) {
  const bas = hauteur - cran - vague - 5;
  const dents = largeur / (maille * 2);
  const onde = (x) => bas + vague * Math.sin((x / largeur) * Math.PI * 2);
  const bord = [];
  for (let i = -1; i <= dents * 2 + 1; i++) {
    const x = i * maille;
    bord.push(`${n(x)} ${n(onde(x) + (i % 2 === 0 ? 0 : cran))}`);
  }
  const trait = `M${bord.join("L")}`;
  const cases = [];
  // Mêmes règles que sur le logo : deux fils foncés, deux fils clairs, le rouge entre les deux.
  for (let y = 0, j = 0; y < hauteur; y += maille, j++)
    for (let i = 0; i < largeur / maille; i++)
      if (i % 2 === j % 2) cases.push(`<path fill="${i % 2 ? P.mirabelle : P.fraiseFonce}" d="M${i * maille} ${y}h${maille}v${maille}h-${maille}z"/>`);
  const plis = [[86, 22], [203, 15], [338, 24], [427, 14]]
    .map(([x, l]) => `<path d="M${x} ${n(onde(x) - l - 4)}q-3 ${n(l * 0.5)} -7 ${l}"/>`)
    .join("");
  return (
    `<defs><clipPath id="t"><path d="${trait}V-9H-${maille}Z"/></clipPath></defs>` +
    `<path d="${trait}" fill="none" stroke="${P.mure}" stroke-width="6" stroke-linejoin="round" transform="translate(1 2.5)"/>` +
    `<g clip-path="url(#t)"><rect width="${largeur}" height="${hauteur}" fill="${P.fraise}"/>${cases.join("")}</g>` +
    `<path d="${trait}" fill="none" stroke="${P.mure}" stroke-width="2.6" stroke-linejoin="round"/>` +
    `<g fill="none" stroke="${P.mure}" stroke-width="2.2" stroke-linecap="round">${plis}</g>`
  );
}

const svg = (contenu, boite, attrs = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${boite}" ${attrs}>${contenu}</svg>`;

if (process.argv[1] === import.meta.filename) {
  fs.mkdirSync(SORTIE, { recursive: true });
  const ecrire = (nom, contenu) => fs.writeFileSync(path.join(SORTIE, nom), contenu);

  ecrire("pot.svg", svg(`<title>Colliers-Colliers Maison</title>${pot()}`, "60 40 880 970"));
  ecrire("pot-decoupe.svg", svg(`<title>Colliers-Colliers Maison</title>${pot({ decoupe: true })}`, "14 8 972 1032"));
  ecrire("pot-icone.svg", svg(`<title>Colliers-Colliers Maison</title>${pot({ texte: false })}`, "60 40 880 970"));

  ecrire("pot-mini.svg", svg(`<title>Colliers-Colliers Maison</title>${potMini()}`, "0 0 64 64"));
  fs.writeFileSync(path.join(RACINE, "src/app/icon.svg"), svg(potMini(), "0 0 64 64"));

  ecrire("nappe.svg", svg(nappe(), "0 0 480 132", 'width="480" height="132"'));

  const icone = (taille, fond, marge) =>
    sharp(Buffer.from(svg(`${fond ? `<rect width="1000" height="1000" fill="${fond}"/>` : ""}<g transform="translate(${500 - 500 * marge} ${500 - 525 * marge}) scale(${marge})">${pot({ texte: false })}</g>`, "0 0 1000 1000", `width="${taille}" height="${taille}"`)))
      .resize(taille, taille)
      .png({ compressionLevel: 9 });

  await Promise.all([
    icone(180, P.mirabelle, 0.82).toFile(path.join(SORTIE, "icone-180.png")),
    icone(192, P.mirabelle, 0.82).toFile(path.join(SORTIE, "icone-192.png")),
    icone(512, P.mirabelle, 0.82).toFile(path.join(SORTIE, "icone-512.png")),
    icone(512, P.mirabelle, 0.62).toFile(path.join(SORTIE, "icone-512-masque.png")),
    icone(180, P.mirabelle, 0.82).toFile(path.join(RACINE, "src/app/apple-icon.png")),
    // Pour les mails : beaucoup de messageries n'affichent pas le SVG.
    sharp(Buffer.from(svg(pot({ decoupe: true }), "14 8 972 1032", 'width="372" height="395"')))
      .png({ palette: true, quality: 90 })
      .toFile(path.join(SORTIE, "mail-pot.png")),
    sharp(Buffer.from(svg(`${[0, 480, 960].map((x) => `<svg x="${x}" width="480" height="132">${nappe().replaceAll('"t"', `"t${x}"`).replaceAll("#t)", `#t${x})`)}</svg>`).join("")}`, "0 52 1200 80", 'width="1200" height="80"')))
      .png({ palette: true })
      .toFile(path.join(SORTIE, "mail-nappe.png")),
    // Pastille monochrome des notifications Android : seule la silhouette compte.
    sharp(Buffer.from(svg(`<path fill="#fff" d="${DOME}"/><path fill="#fff" d="${JUPE}"/><path fill="#fff" fill-rule="evenodd" d="${CORPS}${ETIQUETTE(0)}"/>`, "0 0 1000 1040", 'width="96" height="96"')))
      .png()
      .toFile(path.join(SORTIE, "badge-96.png")),
  ]);
  console.log("Logo écrit dans", path.relative(RACINE, SORTIE));
}
