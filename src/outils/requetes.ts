import "server-only";

export const reponseJson = (donnees: unknown, statut = 200) => Response.json(donnees, { status: statut, headers: { "Cache-Control": "no-store" } });

export const TROP_DE_DEMANDES = () => reponseJson({ erreur: "Beaucoup de demandes d'un coup. Réessayez dans quelques minutes." }, 429);

/** Lit le JSON envoyé par nos propres pages. Un autre site, un corps énorme ou illisible : undefined. */
export async function lireCorps(req: Request, maximum = 100_000): Promise<unknown> {
  const origine = req.headers.get("sec-fetch-site");
  if (origine && origine !== "same-origin") return undefined;
  if (!req.headers.get("content-type")?.startsWith("application/json")) return undefined;
  if (Number(req.headers.get("content-length") ?? 0) > maximum) return undefined;
  const texte = await req.text();
  if (texte.length > maximum) return undefined;
  try {
    return JSON.parse(texte);
  } catch {
    return undefined;
  }
}

/** Les erreurs de zod, une par champ : « adresse.rue » donne { "adresse.rue": "Votre rue" }. */
export const erreursParChamp = (e: { issues: { path: PropertyKey[]; message: string }[] }) =>
  Object.fromEntries(e.issues.toReversed().map((i) => [i.path.map(String).join("."), i.message]));
