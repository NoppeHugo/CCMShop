import { z } from "zod";

/**
 * Ce qu'on lit quand un contrôle n'a pas sa propre phrase. Sans cela, zod répond en anglais,
 * et sa réponse s'affiche sous le champ. Tout le projet importe `z` d'ici.
 */
z.config({
  customError: (e) => {
    if (e.input === undefined || e.input === "" || e.input === null) return "À remplir.";
    if (e.code === "too_big") return e.origin === "string" ? `${e.maximum} signes au maximum.` : `Pas plus de ${e.maximum}.`;
    if (e.code === "too_small") return e.origin === "string" ? "C’est un peu court." : `Au moins ${e.minimum}.`;
    return "Cette valeur ne convient pas.";
  },
});

export { z };
