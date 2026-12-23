import "server-only";
import { codeLibre, type Campagne, type EtatCampagne, type SaisieCampagne } from "@/metier/campagnes";
import { decalerJour, jourCivil } from "@/outils/format";

/** Les deux cartes auxquelles on a pensé pour elle : un geste, et c'est prêt. */
export type Modele = "marche" | "colis";

const enEuros = (cents: number) => (cents === 0 ? "" : (cents / 100).toFixed(cents % 100 ? 2 : 0).replace(".", ","));

/** Le dernier jour du mois, `mois` mois plus loin. */
function finDeMois(jour: string, mois: number) {
  const [a, m] = jour.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(a, m + mois, 0)).toISOString().slice(0, 10);
}

export function departCarte(modele: Modele | null, aujourdhui = jourCivil()): SaisieCampagne {
  const [annee, mois] = aujourdhui.split("-").map(Number) as [number, number];
  const commun = { genre: "pourcentage", montant: "", debut: "", fin: "", titre: "", message: "", minimum: "", maxUtilisations: null, unParClient: true, actif: true } as const;
  if (modele === "marche") {
    const noel = mois >= 11;
    return {
      ...commun,
      support: "marche",
      nom: noel ? `Marché de Noël ${annee}` : `Marchés ${annee}`,
      code: codeLibre(noel ? "NOEL20" : "MARCHE20"),
      pourcent: 20,
      fin: finDeMois(aujourdhui, 2),
      titre: "Merci de votre visite\u00a0!",
    };
  }
  if (modele === "colis")
    return { ...commun, support: "colis", nom: "La carte dans les colis", code: codeLibre("MERCI15"), pourcent: 15, titre: "Il vous plaît\u00a0?", message: "Pour le prochain, ou pour en offrir un\u00a0: scannez, c'est déjà déduit." };
  return { ...commun, support: "autre", nom: "", code: codeLibre("SYLVIE10"), pourcent: 10 };
}

export const saisieDe = (c: Campagne): SaisieCampagne => ({
  nom: c.nom,
  support: c.support,
  genre: c.genre,
  pourcent: c.genre === "pourcentage" ? c.valeur : 10,
  montant: c.genre === "montant" ? enEuros(c.valeur) : "",
  code: c.code,
  debut: c.debutLe ? jourCivil(c.debutLe) : "",
  fin: c.finLe ? jourCivil(c.finLe) : "",
  titre: c.titre,
  message: c.message,
  minimum: enEuros(c.minimumCents),
  maxUtilisations: c.maxUtilisations,
  unParClient: c.unParClient,
  actif: c.actif,
});

export const ETATS: Record<EtatCampagne, { mot: string; classe: string }> = {
  active: { mot: "En cours", classe: "pastille verte" },
  a_venir: { mot: "Pas encore", classe: "pastille" },
  finie: { mot: "Terminée", classe: "pastille blanche" },
  arretee: { mot: "Arrêtée", classe: "pastille blanche" },
};

/** Où elle passe de main en main. */
export const OU = { marche: "Donnée au marché", colis: "Glissée dans les colis", mail: "Envoyée par mail", autre: "Donnée ailleurs" };

/** Assez de temps pour l'imprimeur : on prévient quand une carte va s'arrêter. */
export const bientotFinie = (c: Campagne) => c.finLe !== null && jourCivil(c.finLe) <= decalerJour(jourCivil(), 14);
