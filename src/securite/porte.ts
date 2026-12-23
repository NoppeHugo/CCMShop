import "server-only";
import { utilisateurConnecte, type Utilisateur } from "./session";

const NON = () => new Response("Il faut d’abord se connecter.", { status: 401, headers: { "Cache-Control": "no-store" } });

/**
 * La porte des fichiers réservés à la gestion : PDF, exports, photos envoyées.
 * Un autre site ne peut pas s'en servir au nom de Sylvie, même si elle est connectée.
 */
export function reserve<C>(travail: (req: Request, contexte: C, u: Utilisateur) => Response | Promise<Response>) {
  return async (req: Request, contexte: C) => {
    const origine = req.headers.get("sec-fetch-site");
    if (req.method !== "GET" && origine && origine !== "same-origin") return NON();
    const u = await utilisateurConnecte();
    return u ? travail(req, contexte, u) : NON();
  };
}

/** Un fichier fabriqué à la demande, montré dans le navigateur ou téléchargé. */
export const fichier = (contenu: Buffer | string, nom: string, type: string, telecharger = false) =>
  new Response(typeof contenu === "string" ? contenu : new Uint8Array(contenu), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `${telecharger ? "attachment" : "inline"}; filename="${nom}"`,
      "Cache-Control": "private, no-store",
    },
  });

export const ABSENT = () => new Response("Ce document n’existe pas.", { status: 404 });
