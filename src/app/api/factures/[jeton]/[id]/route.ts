import { commandeParJeton } from "@/metier/commandes";
import { pdfFacture } from "@/services/documents/facture";

/** La facture en PDF, pour qui connaît le lien secret de sa commande. */
export async function GET(_req: Request, { params }: RouteContext<"/api/factures/[jeton]/[id]">) {
  const { jeton, id } = await params;
  const facture = commandeParJeton(jeton)?.factures.find((f) => f.id === Number(id));
  if (!facture) return new Response("Introuvable", { status: 404 });
  return new Response(new Uint8Array(await pdfFacture(facture)), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${facture.numero}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
