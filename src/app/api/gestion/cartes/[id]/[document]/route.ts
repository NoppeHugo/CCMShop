import { campagneParId, type Campagne } from "@/metier/campagnes";
import { ABSENT, fichier, reserve } from "@/securite/porte";
import { pdfAffichette, pdfCarteImprimeur, pdfCartesA4, qrPng } from "@/services/documents/cartes";

const DOCUMENTS: Record<string, { nom: string; type: string; faire: (c: Campagne) => Promise<Buffer>; telecharger?: boolean }> = {
  feuille: { nom: "cartes-a-couper.pdf", type: "application/pdf", faire: pdfCartesA4 },
  imprimeur: { nom: "cartes-imprimeur.pdf", type: "application/pdf", faire: pdfCarteImprimeur, telecharger: true },
  affichette: { nom: "affichette.pdf", type: "application/pdf", faire: pdfAffichette },
  qr: { nom: "qr-code.png", type: "image/png", faire: qrPng, telecharger: true },
};

/** De quoi imprimer une carte : feuille à couper, fichier d'imprimeur, affichette, QR code seul. */
export const GET = reserve<RouteContext<"/api/gestion/cartes/[id]/[document]">>(async (_req, { params }) => {
  const { id, document } = await params;
  const c = campagneParId(Number(id));
  const d = Object.hasOwn(DOCUMENTS, document) ? DOCUMENTS[document] : undefined;
  return c && d ? fichier(await d.faire(c), `${c.slug}-${d.nom}`, d.type, d.telecharger) : ABSENT();
});
