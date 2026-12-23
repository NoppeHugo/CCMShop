import "server-only";
import sharp from "sharp";
import type { CommandeComplete } from "@/metier/commandes";
import { lireAtelier } from "@/metier/creations";
import { lignesAdresse, lignesRelais, nomSurColis } from "@/metier/factures";
import { PARFUMS as P } from "@/outils/couleur";
import { dateLongue } from "@/outils/format";
import { dessinDeCollier } from "../apercus";
import { lirePhoto } from "../photos";
import { mm, nouveauDocument, poserNappe, terminer, type Pdf } from "./commun";

const GAUCHE = mm(16);
const DROITE = mm(194);

const caseACocher = (doc: Pdf, x: number, y: number) =>
  doc.lineWidth(1.3).strokeColor(P.mure).rect(x, y, mm(4.4), mm(4.4)).stroke();

/** La fiche à garder à côté de soi sur la table : quoi sortir, dans quel ordre, et pour qui. */
export async function pdfPreparation(c: CommandeComplete): Promise<Buffer> {
  const doc = nouveauDocument(`Commande ${c.numero}`);
  doc.addPage({ size: "A4", margin: 0 });
  await poserNappe(doc);
  let y = mm(16);
  const place = (hauteur: number) => {
    if (y + hauteur < mm(284)) return;
    doc.addPage({ size: "A4", margin: 0 });
    y = mm(16);
  };

  doc.font("titre").fontSize(34).fillColor(P.mure).text(`COMMANDE ${c.numero}`, GAUCHE, y);
  doc.font("texte").fontSize(11).text(c.payeeLe ? `Payée le ${dateLongue(c.payeeLe)}` : "", GAUCHE, y + mm(5), { width: DROITE - GAUCHE, align: "right" });
  y += mm(17);

  const destination =
    c.modeLivraison === "retrait"
      ? ["Vient la chercher à l’atelier"]
      : c.modeLivraison === "relais"
        ? [`Point relais ${c.relais?.transporteur ?? ""}`, ...lignesRelais(c.relais)]
        : lignesAdresse(c.adresse);
  doc.font("gras").fontSize(13).text(nomSurColis(c), GAUCHE, y);
  doc.font("texte").fontSize(11).text([...destination, c.telephone].filter(Boolean).join("\n"), GAUCHE, y + mm(6), { lineGap: 1 });
  y = Math.max(doc.y, y) + mm(6);

  for (const [titre, texte] of [
    ["CADEAU", [c.emballageCadeau ? "À emballer." : "", c.adresse?.destinataire ? `Offert par ${c.prenom} ${c.nom}, envoyé directement.` : "", c.emballageCadeau || c.adresse?.destinataire ? "Pas de facture dans le colis." : ""].filter(Boolean).join(" ")],
    ["LE MOT À RECOPIER", c.messageCadeau],
    ["LE CLIENT A ÉCRIT", c.noteClient],
  ] as const) {
    if (!texte) continue;
    doc.font("texte").fontSize(12);
    const h = doc.heightOfString(texte, { width: DROITE - GAUCHE - mm(12) }) + mm(14);
    place(h);
    doc.roundedRect(GAUCHE, y, DROITE - GAUCHE, h, 8).lineWidth(1.6).fillAndStroke("#fff6d6", P.mirabelle);
    doc.font("titre").fontSize(11).fillColor(P.framboise).text(titre, GAUCHE + mm(6), y + mm(4));
    doc.font("texte").fontSize(12).fillColor(P.mure).text(texte, GAUCHE + mm(6), y + mm(9), { width: DROITE - GAUCHE - mm(12) });
    y += h + mm(5);
  }

  const atelier = lireAtelier();
  for (const l of c.lignes) {
    place(mm(l.details ? 112 : 34));
    doc.moveTo(GAUCHE, y).lineTo(DROITE, y).lineWidth(1.6).dash(5, { space: 4 }).strokeColor(P.framboise).stroke().undash();
    y += mm(5);
    caseACocher(doc, GAUCHE, y + mm(1));
    doc.font("gras").fontSize(14).fillColor(P.mure).text(`${l.quantite > 1 ? `${l.quantite} × ` : ""}${l.nom}`, GAUCHE + mm(9), y, { width: mm(120) });

    if (!l.details) {
      const photo = l.photo ? await lirePhoto(`${l.photo}-400.webp`) : null;
      if (photo) doc.image(await sharp(photo).resize(300, 300, { fit: "cover" }).jpeg({ quality: 88 }).toBuffer(), DROITE - mm(24), y, { width: mm(24) });
      y = Math.max(doc.y, y + mm(photo ? 26 : 10)) + mm(4);
      continue;
    }

    const d = l.details;
    y = doc.y + mm(3);
    const haut = y;
    const dessin = await sharp(Buffer.from(await dessinDeCollier(d.composition, atelier, { fond: "#ffffff" })), { density: 220 })
      .resize(1000, 1000, { fit: "contain", background: "#ffffff" })
      .png()
      .toBuffer();
    doc.image(dessin, DROITE - mm(80), haut, { width: mm(80) });

    const largeur = mm(88);
    const point = (texte: string) => {
      const h = doc.font("texte").fontSize(12).heightOfString(texte, { width: largeur - mm(8) });
      place(h + mm(3));
      caseACocher(doc, GAUCHE, y);
      doc.fillColor(P.mure).text(texte, GAUCHE + mm(8), y - mm(0.4), { width: largeur - mm(8) });
      y += h + mm(2);
    };
    doc.font("titre").fontSize(12).fillColor(P.framboise).text("À SORTIR DES BOCAUX", GAUCHE, y);
    y += mm(7);
    point(`${d.fil}, à couper à ${d.longueurCm + 8}\u00a0cm (${d.longueurCm}\u00a0cm fini)`);
    point(d.fermoir);
    if (d.pendentif) point(`Pendentif\u00a0: ${d.pendentif}`);
    for (const p of d.aPreparer) point(`${p.nombre} × ${p.nom}`);

    y = Math.max(y + mm(3), haut + mm(82));
    place(mm(24));
    doc.font("titre").fontSize(12).fillColor(P.framboise).text("À ENFILER, DE GAUCHE À DROITE", GAUCHE, y);
    y += mm(7);
    doc.font("texte").fontSize(13).fillColor(P.mure).text(d.suite.map((s) => `${s.nombre} ${s.nom}`.replace(/ /g, "\u00a0")).join("  ·  "), GAUCHE, y, { width: DROITE - GAUCHE, lineGap: 4 });
    y = doc.y + mm(6);
  }
  return terminer(doc);
}
