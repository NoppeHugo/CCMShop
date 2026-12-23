import { ABSENT, reserve } from "@/securite/porte";
import { fondDeCarte } from "@/services/documents/cartes";

/** Le dessin d'un côté de la carte, sans le texte, pour l'aperçu à l'écran. */
export const GET = reserve<RouteContext<"/api/gestion/cartes/fond/[cote]">>(async (_req, { params }) => {
  const svg = fondDeCarte((await params).cote);
  return svg ? new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "private, max-age=86400" } }) : ABSENT();
});
