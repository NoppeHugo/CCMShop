import { traiterAvisStripe } from "@/services/avis";

export async function POST(req: Request) {
  const statut = await traiterAvisStripe(await req.text(), req.headers.get("stripe-signature") ?? "");
  return new Response(null, { status: statut });
}
