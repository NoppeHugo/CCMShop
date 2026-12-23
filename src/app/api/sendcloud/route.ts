import { traiterAvisSendcloud } from "@/services/avis";

export async function POST(req: Request) {
  const statut = await traiterAvisSendcloud(await req.text(), req.headers.get("sendcloud-signature"));
  return new Response(null, { status: statut });
}
