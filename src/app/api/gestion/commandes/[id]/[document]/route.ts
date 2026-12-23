import { commandeParId } from "@/metier/commandes";
import { ABSENT, fichier, reserve } from "@/securite/porte";
import { pdfFacture } from "@/services/documents/facture";
import { pdfPreparation } from "@/services/documents/preparation";
import { lireEtiquette } from "@/services/envois";

const PDF = "application/pdf";

/** Les papiers d'une commande : fiche de préparation, étiquette, factures et notes de crédit. */
export const GET = reserve<RouteContext<"/api/gestion/commandes/[id]/[document]">>(async (_req, { params }) => {
  const { id, document } = await params;
  const c = commandeParId(Number(id));
  if (!c) return ABSENT();
  if (document === "preparation") return fichier(await pdfPreparation(c), `commande-${c.numero}.pdf`, PDF);
  if (document === "etiquette") {
    const pdf = await lireEtiquette(c).catch(() => null);
    return pdf ? fichier(pdf, `etiquette-${c.numero}.pdf`, PDF) : new Response("Sendcloud ne répond pas. Réessayez dans un instant.", { status: 502 });
  }
  const f = c.factures.find((x) => x.numero === document);
  return f ? fichier(await pdfFacture(f), `${f.type === "facture" ? "facture" : "note-de-credit"}-${f.numero}.pdf`, PDF) : ABSENT();
});
