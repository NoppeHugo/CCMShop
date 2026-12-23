import { unstable_isUnrecognizedActionError } from "next/navigation";

/**
 * La boutique a été mise à jour pendant que cette page était ouverte : ses boutons s'adressent
 * à une version qui n'existe plus. Seul un rechargement complet la remet d'accord avec le serveur.
 */
export const pageDepassee = (e: unknown) => unstable_isUnrecognizedActionError(e) || (e instanceof Error && e.name === "ChunkLoadError");
