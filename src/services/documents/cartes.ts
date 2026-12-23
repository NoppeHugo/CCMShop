import "server-only";
import QRCode from "qrcode";
import { dessinerPerle, type Apparence } from "@/atelier3d/dessin";
import type { Campagne } from "@/metier/campagnes";
import { PARFUMS as P } from "@/outils/couleur";
import { decrireConditions, decrireRemise, MESSAGE_CARTE } from "@/outils/offre";
import { lienAbsolu, nomDomaine } from "@/outils/site";
import { dessinMarque, enImage, mm, nouveauDocument, terminer, type Pdf } from "./commun";

/** Format carte bancaire, celui de tous les imprimeurs, et le débord qu'ils demandent autour. */
const L = 85;
const H = 55;
const DEBORD = 3;

const perle = (couleur1: string, taille: number, v: Partial<Apparence> = {}): Apparence => ({
  type: "perle", forme: "ronde", finition: "brillant", motif: "uni", couleur1, couleur2: "#FFFFFF", couleur3: P.mirabelle, tailleMm: taille, longueurMm: taille, ...v,
});

/** Quelques perles échappées du pot, en bas de la carte. */
const PERLES: [Apparence, number, number, number][] = [
  [perle(P.framboise, 9), 50, 56, 0],
  [perle(P.myrtille, 10.5, { motif: "pois" }), 59.5, 57, 0],
  [perle(P.mirabelle, 7), 67.8, 58.6, 0],
  [perle("#FFFFFF", 10, { motif: "raye", couleur2: P.fraise }), 76, 57, 24],
  [perle("#F6EFE8", 7.6, { finition: "nacre" }), 84.4, 58.4, 0],
  [perle(P.fraise, 6.4), 71.6, 52.6, 0],
];

const enSvg = (contenu: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L + DEBORD * 2} ${H + DEBORD * 2}">${contenu}</svg>`;

/** Le fond d'un côté de la carte, pour la montrer à l'écran pendant qu'on la prépare. */
export const fondDeCarte = (cote: string) => (cote === "recto" ? enSvg(dessinRecto()) : cote === "verso" ? enSvg(dessinVerso()) : null);

function dessinRecto() {
  const [nappe, pot] = [dessinMarque("nappe"), dessinMarque("pot-decoupe")];
  const perles = PERLES.map(([a, x, y, r], i) => `<g transform="translate(${x} ${y}) rotate(${r})">${dessinerPerle(a, { cle: `k${i}` })}</g>`).join("");
  return (
    `<rect width="91" height="61" fill="${P.reineclaude}"/>` +
    // Le reflet du verre, comme sur le logo.
    `<path d="M91 14V61H78C86 48 87 30 85 14Z" fill="${P.reineclaudeFonce}"/>` +
    nappe.poser(0, -5.2, 64) +
    nappe.poser(64, -5.2, 64) +
    perles +
    pot.poser(5.4, 7.6, 43)
  );
}

function dessinVerso() {
  const cases = [];
  const m = 2.2;
  for (let j = 0; j * m < 61; j++)
    for (let i = 0; i * m < 91; i++)
      if (i % 2 === j % 2) cases.push(`<path fill="${i % 2 ? P.mirabelle : P.fraiseFonce}" d="M${(i * m).toFixed(1)} ${(j * m).toFixed(1)}h${m}v${m}h-${m}z"/>`);
  const etiquette = (e: number) => {
    const [g, h, d, b, c] = [7.6 + e, 7.6 + e, 83.4 - e, 53.4 - e, 4.6 - e * 0.42];
    return `M${g + c} ${h}H${d - c}L${d} ${h + c}V${b - c}L${d - c} ${b}H${g + c}L${g} ${b - c}V${h + c}Z`;
  };
  return (
    `<rect width="91" height="61" fill="${P.fraise}"/>${cases.join("")}` +
    `<path d="${etiquette(-0.5)}" fill="${P.mure}" transform="translate(.6 .9)"/>` +
    `<path d="${etiquette(0)}" fill="#fff" stroke="${P.framboise}" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="${etiquette(1.7)}" fill="none" stroke="${P.framboise}" stroke-width=".35"/>`
  );
}

/** Le QR code en vectoriel : il reste net quelle que soit la taille d'impression. */
function poserQr(doc: Pdf, contenu: string, x: number, y: number, cote: number) {
  const { data, size } = QRCode.create(contenu, { errorCorrectionLevel: "M" }).modules;
  const pas = cote / size;
  doc.save().fillColor(P.mure);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      if (!data[j * size + i]) continue;
      let suite = 1;
      while (i + suite < size && data[j * size + i + suite]) suite++;
      // Un cheveu de recouvrement évite les fines lignes blanches entre deux rangées.
      doc.rect(x + i * pas, y + j * pas, suite * pas + 0.02, pas + 0.05);
      i += suite;
    }
  doc.fill().restore();
}

/** Réduit la taille jusqu'à ce que le texte tienne dans la hauteur donnée. */
function ajuster(doc: Pdf, texte: string, largeur: number, hauteur: number, tailles: number[], options: PDFKit.Mixins.TextOptions = {}) {
  for (const taille of tailles) {
    doc.fontSize(taille);
    if (doc.heightOfString(texte, { width: largeur, ...options }) <= hauteur) return taille;
  }
  return tailles.at(-1)!;
}

type Dessins = { recto: Buffer; verso: Buffer };

/** Pose un côté de carte. (x, y) est le coin de la carte coupée ; `debord` laisse dépasser le fond. */
function poserFond(doc: Pdf, image: Buffer, x: number, y: number, debord: boolean) {
  const d = debord ? DEBORD : 0;
  doc.save().rect(x - mm(d), y - mm(d), mm(L + d * 2), mm(H + d * 2)).clip();
  doc.image(image, x - mm(DEBORD), y - mm(DEBORD), { width: mm(L + DEBORD * 2) });
  doc.restore();
}

function poserRecto(doc: Pdf, dessins: Dessins, x: number, y: number, debord: boolean) {
  poserFond(doc, dessins.recto, x, y, debord);
  doc.font("titre").fontSize(16.5).fillColor(P.mure);
  doc.text("COLLIERS\nFAITS MAISON,\nCOMME LA\nCONFITURE.", x + mm(46.5), y + mm(15.5), { width: mm(37), lineGap: -3.6 });
}

function poserVerso(doc: Pdf, dessins: Dessins, c: Campagne, x: number, y: number, debord: boolean) {
  poserFond(doc, dessins.verso, x, y, debord);
  const [gauche, largeur] = [x + mm(9.2), mm(35)];
  let haut = y + mm(9);
  if (c.titre) {
    doc.font("main").fillColor(P.myrtille);
    ajuster(doc, c.titre, largeur, mm(5.4), [8.6, 7.8, 7, 6.2, 5.6]);
    doc.text(c.titre, gauche, y + mm(7.7), { width: largeur + mm(3), height: mm(5.6), ellipsis: true });
    haut = y + mm(13.4);
  }
  // La remise aussi grande que possible, tant que le petit mot tient en dessous.
  const remise = decrireRemise(c).toUpperCase();
  const message = c.message || MESSAGE_CARTE;
  const [bas, ecart] = [y + mm(36), mm(1.6)];
  let [gros, petit] = [13, 5.4];
  for (const taille of [21, 19, 17, 15, 13]) {
    doc.font("titre").fontSize(taille);
    const reste = bas - haut - ecart * 2 - doc.heightOfString(remise, { width: largeur, lineGap: -4 });
    const lisible = [8.2, 7.6, 7, 6.6].find((t) => doc.font("texte").fontSize(t).heightOfString(message, { width: largeur, lineGap: 0.4 }) <= reste);
    if (!lisible) continue;
    [gros, petit] = [taille, lisible];
    break;
  }
  doc.font("titre").fontSize(gros).fillColor(P.framboise).text(remise, gauche, haut, { width: largeur, lineGap: -4 });
  const hautMessage = doc.y + ecart;
  doc.font("texte").fontSize(petit).fillColor(P.mure).text(message, gauche, hautMessage, { width: largeur, lineGap: 0.4, height: bas - hautMessage, ellipsis: true });

  doc.font("gras").fontSize(9);
  const code = `Code ${c.code}`;
  const large = doc.widthOfString(code) + mm(5);
  doc.roundedRect(gauche, bas, large, mm(5.6), 2.4).lineWidth(0.9).dash(2, { space: 1.6 }).strokeColor(P.mure).stroke().undash();
  doc.fillColor(P.mure).text(code, gauche + mm(2.5), bas + mm(0.95), { lineBreak: false });
  const conditions = decrireConditions(c);
  if (conditions) {
    doc.font("texte");
    ajuster(doc, conditions, mm(66), mm(3.4), [5.8, 5.4, 5]);
    doc.text(conditions, gauche, bas + mm(6.6), { width: mm(66), height: mm(3.6), ellipsis: true });
  }

  const cote = 26;
  poserQr(doc, lienAbsolu(`/c/${c.slug}`), x + mm(L - 9.4 - cote), y + mm(9.6), mm(cote));
  doc.font("gras").fontSize(6.4).fillColor(P.mure);
  doc.text(nomDomaine(), x + mm(L - 9.4 - cote - 4), y + mm(37.8), { width: mm(cote + 8), align: "center" });
}

const preparer = async (): Promise<Dessins> => {
  const [recto, verso] = await Promise.all([dessinRecto(), dessinVerso()].map((d) => enImage(d, L + DEBORD * 2, H + DEBORD * 2, 600)));
  return { recto: recto!, verso: verso! };
};

/** Pour l'imprimeur : une page par côté, avec le débord et les cadres de coupe déclarés dans le fichier. */
export async function pdfCarteImprimeur(c: Campagne): Promise<Buffer> {
  const dessins = await preparer();
  const doc = nouveauDocument(`Carte ${c.nom}`);
  const [l, h] = [mm(L + DEBORD * 2), mm(H + DEBORD * 2)];
  for (const poser of [
    () => poserRecto(doc, dessins, mm(DEBORD), mm(DEBORD), true),
    () => poserVerso(doc, dessins, c, mm(DEBORD), mm(DEBORD), true),
  ]) {
    doc.addPage({ size: [l, h], margin: 0 });
    const cadres = (doc.page as unknown as { dictionary: { data: Record<string, unknown> } }).dictionary.data;
    cadres.BleedBox = [0, 0, l, h];
    cadres.TrimBox = [mm(DEBORD), mm(DEBORD), l - mm(DEBORD), h - mm(DEBORD)];
    poser();
  }
  return terminer(doc);
}

/** Pour l'imprimante de la maison : dix cartes par feuille A4, recto puis verso, avec les repères de coupe. */
export async function pdfCartesA4(c: Campagne): Promise<Buffer> {
  const dessins = await preparer();
  const doc = nouveauDocument(`Cartes ${c.nom}`);
  const [margeX, margeY] = [(210 - L * 2) / 2, (297 - H * 5) / 2];
  for (const recto of [true, false]) {
    doc.addPage({ size: "A4", margin: 0 });
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 2; i++) {
        const [x, y] = [mm(margeX + i * L), mm(margeY + j * H)];
        if (recto) poserRecto(doc, dessins, x, y, false);
        else poserVerso(doc, dessins, c, x, y, false);
      }
    doc.lineWidth(0.5).strokeColor("#000000");
    for (let i = 0; i <= 2; i++) {
      const x = mm(margeX + i * L);
      doc.moveTo(x, mm(margeY - 6)).lineTo(x, mm(margeY - 1.5)).moveTo(x, mm(297 - margeY + 1.5)).lineTo(x, mm(297 - margeY + 6));
    }
    for (let j = 0; j <= 5; j++) {
      const y = mm(margeY + j * H);
      doc.moveTo(mm(margeX - 8), y).lineTo(mm(margeX - 1.5), y).moveTo(mm(210 - margeX + 1.5), y).lineTo(mm(210 - margeX + 8), y);
    }
    doc.stroke();
  }
  return terminer(doc);
}

/** Un QR code net à toutes les tailles, vers une page de la boutique. */
export const qrVers = (chemin: string) => QRCode.toString(lienAbsolu(chemin), { type: "svg", errorCorrectionLevel: "M", margin: 2, color: { dark: P.mure, light: "#ffffff" } });
export const qrSvg = (c: Campagne) => qrVers(`/c/${c.slug}`);

/** Le même en image, pour le glisser dans une publication ou une affiche faite ailleurs. */
export const qrPng = (c: Campagne) => QRCode.toBuffer(lienAbsolu(`/c/${c.slug}`), { type: "png", errorCorrectionLevel: "M", margin: 2, width: 1400, color: { dark: P.mure, light: "#ffffff" } });

/** Une feuille A4 à poser sur l'étal, pour ceux qui passent sans acheter. */
export async function pdfAffichette(c: Campagne): Promise<Buffer> {
  const doc = nouveauDocument(`Affichette ${c.nom}`);
  doc.addPage({ size: "A4", margin: 0 });
  const [nappe, pot] = [dessinMarque("nappe"), dessinMarque("pot-decoupe")];
  const perles = PERLES.map(([a, x, y, r], i) => `<g transform="translate(${(x - 50) * 5.6 + 12} ${292 + (y - 57) * 4}) rotate(${r}) scale(3.6)">${dessinerPerle(a, { cle: `a${i}` })}</g>`).join("");
  const fond =
    `<rect width="210" height="297" fill="${P.reineclaude}"/>` +
    [0, 1].map((i) => nappe.poser(i * 128, -10, 128)).join("") +
    `<path d="M66 118H194L204 128V251L194 261H66L56 251V128Z" fill="${P.mure}" transform="translate(1.6 2.4)"/>` +
    `<path d="M66 118H194L204 128V251L194 261H66L56 251V128Z" fill="#fff" stroke="${P.framboise}" stroke-width="2.6" stroke-linejoin="round"/>` +
    perles +
    pot.poser(8, 34, 66);
  doc.image(await enImage(fond, 210, 297, 200), 0, 0, { width: mm(210) });

  doc.font("titre").fontSize(58).fillColor(P.mure).text("LA BOUTIQUE\nEST AUSSI\nEN LIGNE", mm(82), mm(42), { width: mm(122), lineGap: -12 });
  const [gauche, largeur] = [mm(76), mm(114)];
  doc.font("titre").fontSize(50).fillColor(P.framboise);
  const remise = decrireRemise(c).toUpperCase();
  ajuster(doc, remise, largeur, mm(20), [50, 44, 38, 32]);
  doc.text(remise, mm(66), mm(126), { width: mm(128), align: "center" });
  doc.font("texte").fontSize(17).fillColor(P.mure).text("sur votre prochaine commande", gauche, doc.y - mm(1), { width: largeur, align: "center" });
  const cote = 78;
  poserQr(doc, lienAbsolu(`/c/${c.slug}`), mm(130 - cote / 2), mm(158), mm(cote));
  doc.font("gras").fontSize(15).text(`${nomDomaine()}, code ${c.code}`, mm(60), mm(241), { width: mm(140), align: "center" });
  const conditions = decrireConditions(c);
  if (conditions) doc.font("texte").fontSize(10.5).text(conditions, mm(60), mm(249), { width: mm(140), align: "center" });
  return terminer(doc);
}

/** De quoi montrer le QR code sur l'écran du téléphone, à un client du marché. */
export const aMontrer = async (c: Campagne) => ({ svg: await qrSvg(c), promesse: `${decrireRemise(c)} sur votre prochaine commande`, code: c.code });
