import "server-only";
import type { Facture } from "@/metier/factures";
import { PARFUMS as P } from "@/outils/couleur";
import { dateLongue, prixExact } from "@/outils/format";
import { dessinMarque, enImage, mm, nouveauDocument, poserNappe, terminer } from "./commun";

const GAUCHE = mm(18);
const DROITE = mm(192);
const LARGEUR = DROITE - GAUCHE;

/** La facture ou la note de crédit, telle qu'elle a été figée à l'émission. */
export async function pdfFacture(f: Facture): Promise<Buffer> {
  const d = f.donnees;
  const note = f.type === "note_credit";
  const doc = nouveauDocument(`${note ? "Note de crédit" : "Facture"} ${f.numero}`);
  doc.addPage({ size: "A4", margin: 0 });
  await poserNappe(doc);

  const pot = dessinMarque("pot");
  doc.image(await enImage(pot.poser(0, 0, 26), 26, 26 / pot.rapport, 300), GAUCHE, mm(17), { width: mm(26) });

  doc.font("titre").fontSize(30).fillColor(P.mure);
  doc.text(note ? "NOTE DE CRÉDIT" : "FACTURE", GAUCHE, mm(17), { width: LARGEUR, align: "right" });
  doc.font("gras").fontSize(13).fillColor(P.framboise).text(f.numero, GAUCHE, mm(29.5), { width: LARGEUR, align: "right" });
  doc.font("texte").fontSize(10).fillColor(P.mure);
  const details = [
    `Date\u00a0: ${dateLongue(f.emiseLe)}`,
    `Commande n°\u00a0${d.commande}`,
    ...(d.corrige ? [`Corrige la facture ${d.corrige}`] : []),
    ...(f.annee === 0 ? ["Document d’essai, sans valeur"] : []),
  ];
  doc.text(details.join("\n"), GAUCHE, mm(36), { width: LARGEUR, align: "right", lineGap: 1 });

  const colonne = (titre: string, lignes: string[], x: number) => {
    doc.font("titre").fontSize(12).fillColor(P.framboise).text(titre, x, mm(60), { characterSpacing: 0.4 });
    doc.font("texte").fontSize(10.5).fillColor(P.mure).text(lignes.filter(Boolean).join("\n"), x, mm(66), { width: mm(80), lineGap: 1.5 });
    return doc.y;
  };
  const basVendeur = colonne("VENDEUR", [d.vendeur.nom, d.vendeur.gerante, ...d.vendeur.adresse, d.vendeur.tva && `TVA ${d.vendeur.tva}`, d.vendeur.email].filter(Boolean) as string[], GAUCHE);
  const basClient = colonne("CLIENT", [d.client.nom, ...d.client.adresse, d.client.email], mm(112));

  // Le tableau des articles. Les prix sont TVA comprise, comme sur le site.
  let y = Math.max(mm(104), basVendeur + mm(9), basClient + mm(9));
  const cols = { quantite: mm(128), prix: mm(143), total: mm(168) };
  const entete = () => {
    doc.font("gras").fontSize(9.5).fillColor(P.mure);
    doc.text("Article", GAUCHE, y);
    doc.text("Quantité", cols.quantite - mm(6), y, { width: mm(18), align: "right" });
    doc.text("Prix TVAC", cols.prix, y, { width: mm(22), align: "right" });
    doc.text("Total TVAC", cols.total, y, { width: DROITE - cols.total, align: "right" });
    y += mm(6);
    doc.moveTo(GAUCHE, y).lineTo(DROITE, y).lineWidth(1.6).strokeColor(P.framboise).stroke();
    y += mm(3);
  };
  entete();
  for (const l of d.lignes) {
    doc.font("texte").fontSize(10.5);
    const hauteur = Math.max(mm(6), doc.heightOfString(l.nom, { width: mm(100) }));
    if (y + hauteur > mm(235)) {
      doc.addPage({ size: "A4", margin: 0 });
      y = mm(20);
      entete();
      doc.font("texte").fontSize(10.5);
    }
    doc.fillColor(P.mure).text(l.nom, GAUCHE, y, { width: mm(100) });
    doc.text(String(l.quantite), cols.quantite - mm(6), y, { width: mm(18), align: "right" });
    doc.text(prixExact(l.prixCents), cols.prix, y, { width: mm(22), align: "right" });
    doc.text(prixExact(l.totalCents), cols.total, y, { width: DROITE - cols.total, align: "right" });
    y += hauteur + mm(2.4);
  }
  doc.moveTo(GAUCHE, y).lineTo(DROITE, y).lineWidth(0.6).strokeColor(P.mure).stroke();
  y += mm(4);
  if (y > mm(215)) {
    doc.addPage({ size: "A4", margin: 0 });
    y = mm(20);
  }

  const somme = (libelle: string, cents: number, fort = false) => {
    doc.font(fort ? "gras" : "texte").fontSize(fort ? 13 : 10.5).fillColor(P.mure);
    doc.text(libelle, mm(92), y, { width: mm(72), align: "right" });
    doc.text(prixExact(cents), cols.total - mm(4), y, { width: DROITE - cols.total + mm(4), align: "right" });
    y += mm(fort ? 8 : 6);
  };
  if (d.remiseCents) somme(`Remise${d.code ? ` (code ${d.code})` : ""}`, -d.remiseCents);
  if (d.emballageCents) somme("Emballage cadeau", d.emballageCents);
  if (!note) somme("Livraison", d.livraisonCents);
  y += mm(1);
  somme("Total TVA comprise", d.totalCents, true);
  somme("Base hors TVA", d.totalCents - d.tvaCents);
  somme(`TVA ${d.tauxTva / 100} %`, d.tvaCents);

  y += mm(6);
  doc.font("texte").fontSize(10.5).fillColor(P.mure);
  doc.text([d.paiement, d.motif ? `Motif\u00a0: ${d.motif}` : ""].filter(Boolean).join("\n"), GAUCHE, y, { width: mm(110), lineGap: 2 });

  doc.font("main").fontSize(15).fillColor(P.myrtille).text(note ? "À bientôt" : "Merci\u00a0!", GAUCHE, mm(262), { width: LARGEUR, align: "center" });
  doc.font("texte").fontSize(8.5).fillColor(P.mure);
  doc.text([d.vendeur.nom, d.vendeur.adresse.join(", "), d.vendeur.tva && `TVA ${d.vendeur.tva}`].filter(Boolean).join("  ·  "), GAUCHE, mm(278), { width: LARGEUR, align: "center" });
  return terminer(doc);
}
