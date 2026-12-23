import { reponseJson } from "@/outils/requetes";
import { reserve } from "@/securite/porte";
import { enregistrerPhoto, PhotoIllisible, POIDS_MAX } from "@/services/photos";

/** Reçoit une photo, telle quelle, et la prépare en trois tailles. */
export const POST = reserve(async (req) => {
  if (Number(req.headers.get("content-length") ?? 0) > POIDS_MAX) return reponseJson({ erreur: "Cette photo est trop lourde." }, 413);
  const contenu = Buffer.from(await req.arrayBuffer());
  if (contenu.length === 0 || contenu.length > POIDS_MAX) return reponseJson({ erreur: "Cette photo est trop lourde, ou vide." }, 413);
  try {
    return reponseJson(await enregistrerPhoto(contenu));
  } catch (e) {
    if (e instanceof PhotoIllisible) return reponseJson({ erreur: e.message }, 422);
    console.error("Photo\u00a0:", e);
    return reponseJson({ erreur: "La photo n’a pas pu être enregistrée. Réessayez." }, 500);
  }
});
