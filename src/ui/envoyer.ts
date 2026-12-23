/** Parle à notre serveur. Une coupure de réseau devient une phrase lisible, jamais une exception. */
export type Reponse<T> = { ok: true; donnees: T } | { ok: false; statut: number; erreur: string; champs?: Record<string, string> };

export async function envoyer<T>(chemin: string, corps?: unknown, signal?: AbortSignal): Promise<Reponse<T>> {
  let statut = 0;
  try {
    const r = await fetch(chemin, corps === undefined ? { signal } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps), signal });
    statut = r.status;
    const donnees = await r.json();
    if (r.ok) return { ok: true, donnees };
    return { ok: false, statut, erreur: donnees.erreur ?? "Quelque chose a coincé. Réessayez.", champs: donnees.champs };
  } catch {
    return { ok: false, statut, erreur: statut >= 500 ? "La boutique a un souci. Réessayez dans un instant." : "Pas de réseau. Vérifiez votre connexion et réessayez." };
  }
}
