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
