"use client";

/**
 * Ce qui est en train d'être écrit, gardé dans le téléphone. Sur un petit Android, prendre une photo
 * suffit à faire recharger la page : sans cela, tout serait à refaire.
 */
const nomDe = (cle: string) => `brouillon:${cle}`;

export function lireBrouillon<T extends object>(cle: string): T | null {
  try {
    const lu = JSON.parse(localStorage.getItem(nomDe(cle)) ?? "null") as { quand: number; valeurs: T } | null;
    return lu && Date.now() - lu.quand < 3 * 86_400_000 ? lu.valeurs : null;
  } catch {
    return null;
  }
}

export function garderBrouillon(cle: string, valeurs: object | null) {
  try {
    if (valeurs) localStorage.setItem(nomDe(cle), JSON.stringify({ quand: Date.now(), valeurs }));
    else localStorage.removeItem(nomDe(cle));
  } catch {
    // Pas de place dans ce navigateur : la page marche quand même.
  }
}
