import "server-only";
import QRCode from "qrcode";
import { dessinerPerle, type Apparence } from "@/atelier3d/dessin";
import type { Campagne } from "@/metier/campagnes";
import { decrireRemise } from "@/metier/campagnes";
import { PARFUMS as P } from "@/outils/couleur";
import { dateLongue } from "@/outils/format";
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
  const titre = (c.titre || decrireRemise(c)).toUpperCase();
  doc.font("titre").fillColor(P.framboise);
  ajuster(doc, titre, largeur, mm(16), [21, 19, 17, 15, 13], { lineGap: -4 });
  doc.text(titre, gauche, y + mm(9), { width: largeur, lineGap: -4 });

  const bas = y + mm(36.4);
  const message = c.message || "Scannez, choisissez : c'est déjà déduit.";
  const hautMessage = doc.y + mm(1.8);
  doc.font("texte").fillColor(P.mure);
  ajuster(doc, message, largeur, bas - hautMessage - mm(1), [8.2, 7.6, 7, 6.4, 5.8], { lineGap: 0.4 });
  doc.text(message, gauche, hautMessage, { width: largeur, lineGap: 0.4, height: bas - hautMessage, ellipsis: true });

  doc.font("gras").fontSize(9);
  const code = `Code ${c.code}`;
  const large = doc.widthOfString(code) + mm(5);
  doc.roundedRect(gauche, bas, large, mm(5.6), 2.4).lineWidth(0.9).dash(2, { space: 1.6 }).strokeColor(P.mure).stroke().undash();
  doc.fillColor(P.mure).text(code, gauche + mm(2.5), bas + mm(0.95), { lineBreak: false });
  if (c.finLe) doc.font("texte").fontSize(5.8).text(`Jusqu'au ${dateLongue(c.finLe)}`, gauche, bas + mm(6.7), { width: largeur });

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

/** Le QR code seul, pour une affiche ou une étiquette faite ailleurs. */
export const qrSvg = (c: Campagne) => QRCode.toString(lienAbsolu(`/c/${c.slug}`), { type: "svg", errorCorrectionLevel: "M", margin: 2, color: { dark: P.mure, light: "#ffffff" } });

/** De quoi montrer le QR code sur l'écran du téléphone, à un client du marché. */
export const aMontrer = async (c: Campagne) => ({ svg: await qrSvg(c), promesse: `${decrireRemise(c)} sur votre prochaine commande`, code: c.code });
