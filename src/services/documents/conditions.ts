import "server-only";
import { conditionsDeVente } from "@/metier/conditions";
import { PARFUMS as P } from "@/outils/couleur";
import { dateLongue } from "@/outils/format";
import { lienAbsolu } from "@/outils/site";
import type { Phrase } from "@/outils/types";
import { mm, nouveauDocument, poserNappe, terminer } from "./commun";

const GAUCHE = mm(20);
const LARGEUR = mm(170);

/** Les conditions de vente du jour, jointes à chaque confirmation de commande : le client les garde. */
export async function pdfConditions(): Promise<Buffer> {
  const { intro, articles, formulaire } = conditionsDeVente();
  const doc = nouveauDocument("Conditions de vente", { size: "A4", margins: { top: mm(20), bottom: mm(14), left: GAUCHE, right: GAUCHE } });
  doc.addPage();
  await poserNappe(doc);

  const ecrire = (phrase: Phrase) => {
    const morceaux = typeof phrase === "string" ? [phrase] : phrase;
    doc.font("texte").fontSize(9.5).fillColor(P.mure);
    morceaux.forEach((m, i) => {
      const lien = typeof m === "string" ? null : m.lien.startsWith("/") ? lienAbsolu(m.lien) : m.lien;
      // Sans `link: null`, le lien d'un morceau déborderait sur le suivant.
      doc.text(typeof m === "string" ? m : m.mot, { width: LARGEUR, lineGap: 1.6, continued: i < morceaux.length - 1, link: lien, underline: Boolean(lien) });
    });
  };
  const titre = (mot: string) => {
    // Un titre ne reste jamais seul en bas d'une page.
    if (doc.y > mm(258)) doc.addPage();
    doc.moveDown(0.75).font("titre").fontSize(13).fillColor(P.framboise).text(mot, GAUCHE, doc.y, { width: LARGEUR, characterSpacing: 0.3 }).moveDown(0.15);
  };

  doc.font("titre").fontSize(26).fillColor(P.mure).text("CONDITIONS DE VENTE", GAUCHE, mm(18), { width: LARGEUR });
  doc.font("texte").fontSize(9).fillColor(P.framboise).text(`Telles qu’elles étaient le ${dateLongue(new Date())}`, { width: LARGEUR }).moveDown(0.6);
  ecrire(intro);
  for (const a of articles) {
    titre(a.titre);
    a.paragraphes.forEach((p, i) => {
      if (i > 0) doc.moveDown(0.35);
      ecrire(p);
    });
  }

  // Le formulaire tient sur une seule page : on peut l'imprimer et l'envoyer.
  const hauteur = mm(98);
  if (doc.y + hauteur > mm(283)) doc.addPage();
  else doc.moveDown(1.2);
  const haut = doc.y;
  doc.font("titre").fontSize(13).fillColor(P.framboise).text(formulaire.titre, GAUCHE + mm(6), haut + mm(6), { width: LARGEUR - mm(12), characterSpacing: 0.3 });
  doc.font("texte").fontSize(9.5).fillColor(P.mure).text(formulaire.consigne, { width: LARGEUR - mm(12) }).moveDown(0.7);
  for (const l of formulaire.lignes) doc.text(l, { width: LARGEUR - mm(12), lineGap: 1.4 }).moveDown(0.95);
  doc.roundedRect(GAUCHE, haut, LARGEUR, doc.y - haut + mm(1), 8).lineWidth(1.4).strokeColor(P.mure).stroke();
  return terminer(doc);
}
