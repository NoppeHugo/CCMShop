/** Ce qu'on écrit à tous les inscrits. Partagé entre la page d'écriture et l'envoi. */

export const DESTINATIONS = {
  boutique: { mot: "Voir les colliers", lien: "/boutique" },
  atelier: { mot: "Composer le mien", lien: "/composer" },
  marches: { mot: "Voir les dates", lien: "/marches" },
} as const;

export type SaisieNouvelle = {
  sujet: string;
  texte: string;
  bijoux: number[];
  campagneId: number | null;
  bouton: keyof typeof DESTINATIONS | "aucun";
};

const mots = (ligne: string) => ligne.split(/\s+/).length;

/** La lettre sans son « Bonjour, », son « À bientôt, » ni sa signature : ce qu'elle raconte vraiment. */
export function corpsDeLettre(texte: string) {
  const lignes = texte.split("\n").map((l) => l.trim()).filter(Boolean);
  return lignes.filter((l, i) => !(l.endsWith(",") && mots(l) <= 4) && !(i > 0 && i === lignes.length - 1 && mots(l) <= 3)).join(" ");
}

/** Ce qui manque encore avant de l'envoyer, champ par champ. Un mail parti ne se rattrape pas. */
export function manquesDeLettre(v: Pick<SaisieNouvelle, "sujet" | "texte">) {
  return {
    ...(v.sujet.trim() ? {} : { sujet: "Il faut un titre." }),
    ...(corpsDeLettre(v.texte).length >= 10 ? {} : { texte: "Écrivez-leur quelques mots." }),
  };
}
