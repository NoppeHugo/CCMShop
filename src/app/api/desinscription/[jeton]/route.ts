import { redirect } from "next/navigation";
import { rappelParJeton, refuserTout, supprimerRappel } from "@/metier/relations";

/** Le bouton « Se désabonner » des messageries : elles envoient un POST, sans ouvrir de page. */
export async function POST(_req: Request, { params }: RouteContext<"/api/desinscription/[jeton]">) {
  const { jeton } = await params;
  if (rappelParJeton(jeton)) supprimerRappel(jeton);
  else refuserTout(jeton);
  return new Response(null, { status: 200 });
}

export async function GET(_req: Request, { params }: RouteContext<"/api/desinscription/[jeton]">) {
  redirect(`/desinscription/${encodeURIComponent((await params).jeton)}`);
}
