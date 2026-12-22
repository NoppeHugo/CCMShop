import "server-only";
import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import sharp from "sharp";
import { dossierRessources } from "@/outils/chemins";

export type Pdf = InstanceType<typeof PDFDocument>;

/** Un millimètre, dans l'unité du PDF. */
export const MM = 72 / 25.4;
export const mm = (v: number) => v * MM;

const police = (nom: string) => path.join(dossierRessources(), "polices", `${nom}.ttf`);

/** `texte`, `gras`, `titre` et `main` : les quatre écritures de la marque. */
export function nouveauDocument(titre: string, options: PDFKit.PDFDocumentOptions = {}): Pdf {
  const doc = new PDFDocument({
    autoFirstPage: false,
    font: police("andika"),
    info: { Title: titre, Author: "Colliers-Colliers Maison", Creator: "Colliers-Colliers Maison" },
    lang: "fr-BE",
    ...options,
  });
  doc.registerFont("texte", police("andika"));
  doc.registerFont("gras", police("andika-gras"));
  doc.registerFont("titre", police("londrina"));
  doc.registerFont("main", police("playwrite"));
  return doc;
}

export function terminer(doc: Pdf): Promise<Buffer> {
  return new Promise((accepter, refuser) => {
    const morceaux: Buffer[] = [];
    doc.on("data", (m: Buffer) => morceaux.push(m));
    doc.on("end", () => accepter(Buffer.concat(morceaux)));
    doc.on("error", refuser);
    doc.end();
  });
}

/** Un dessin de la marque (pot, nappe), prêt à être posé dans un autre dessin. */
export function dessinMarque(nom: "pot" | "pot-decoupe" | "nappe") {
  const source = fs.readFileSync(path.join(process.cwd(), "public", "marque", `${nom}.svg`), "utf8");
  const boite = /viewBox="([^"]+)"/.exec(source)![1]!;
  const [, , largeur, hauteur] = boite.split(" ").map(Number) as [number, number, number, number];
  const contenu = source.slice(source.indexOf(">") + 1, source.lastIndexOf("</svg>"));
  return {
    rapport: largeur / hauteur,
    poser: (x: number, y: number, l: number) => `<svg x="${x}" y="${y}" width="${l}" height="${(l * hauteur) / largeur}" viewBox="${boite}">${contenu}</svg>`,
  };
}

/** Transforme un dessin en image à la finesse voulue. Les cotes du dessin sont en millimètres. */
export const enImage = (contenu: string, largeurMm: number, hauteurMm: number, dpi: number) => {
  const [l, h] = [Math.round((largeurMm / 25.4) * dpi), Math.round((hauteurMm / 25.4) * dpi)];
  return sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${h}" viewBox="0 0 ${largeurMm} ${hauteurMm}">${contenu}</svg>`),
    { limitInputPixels: 80_000_000 },
  )
    .png({ palette: true, quality: 100, compressionLevel: 9 })
    .toBuffer();
};

/** Le bord haut des documents : la même nappe que sur le site. */
export async function poserNappe(doc: Pdf) {
  const nappe = dessinMarque("nappe");
  const image = await enImage([0, 1, 2, 3].map((i) => nappe.poser(i * 56, -6.4, 56)).join(""), 210, 9.4, 300);
  doc.image(image, 0, 0, { width: mm(210) });
}
