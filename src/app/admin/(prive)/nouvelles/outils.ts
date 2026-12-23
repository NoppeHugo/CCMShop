import "server-only";
import { campagneAMontrer, etatCampagne, toutesLesCampagnes, type Campagne } from "@/metier/campagnes";
import { bijouxEnLigne } from "@/metier/catalogue";
import { atelierOuvert } from "@/metier/creations";
import { marcheParId, marchesAVenir, type Marche } from "@/metier/relations";
import { periode } from "@/outils/format";
import type { SaisieNouvelle } from "@/outils/nouvelle";
import { decrireRemise } from "@/outils/offre";
import type { NomIcone } from "@/ui/icones";

export type SujetNouvelle = "bijoux" | "marche" | "reduction" | "libre";

export const reductionsEnCours = () => toutesLesCampagnes().filter((c) => etatCampagne(c) === "active");
const aProposer = (): Campagne | undefined => campagneAMontrer() ?? reductionsEnCours()[0];

/** Les sujets auxquels on a pensé pour elle, seulement ceux qui ont un sens aujourd'hui. */
export function sujets(): { cle: SujetNouvelle; icone: NomIcone; titre: string; aide: string }[] {
  const marche = marchesAVenir(1)[0];
  const reduction = aProposer();
  return [
    ...(bijouxEnLigne({ limite: 1 }).length > 0 ? [{ cle: "bijoux" as const, icone: "collier" as const, titre: "De nouveaux colliers", aide: "Avec leurs photos et leurs prix" }] : []),
    ...(marche ? [{ cle: "marche" as const, icone: "calendrier" as const, titre: "Un marché", aide: `${marche.nom}, ${periode(marche.debut, marche.fin)}` }] : []),
    ...(reduction ? [{ cle: "reduction" as const, icone: "cadeau" as const, titre: "Une réduction", aide: `${decrireRemise(reduction)}, avec le code ${reduction.code}` }] : []),
    { cle: "libre", icone: "crayon", titre: "Autre chose", aide: "Une page blanche" },
  ];
}

export const estSujet = (s: unknown): s is SujetNouvelle => s === "bijoux" || s === "marche" || s === "reduction" || s === "libre";

const lettre = (...lignes: string[]) => ["Bonjour,", ...lignes, "À bientôt,\nSylvie"].join("\n\n");

function marcheAnnonce(m: Marche): Pick<SaisieNouvelle, "sujet" | "texte"> {
  const heures = m.horaires ? `, ${m.horaires}` : "";
  return {
    sujet: /^march[eé]/i.test(m.nom) ? `On se voit au ${m.nom.charAt(0).toLowerCase()}${m.nom.slice(1)}\u00a0?` : `On se voit bientôt\u00a0? ${m.nom}`,
    texte: lettre(`Je déballe mes colliers ${periode(m.debut, m.fin)}${heures}\u00a0: ${m.nom}, ${m.lieu}.`, "Venez les essayer, toucher les perles et papoter un peu. Si l’un d’eux vous a tapé dans l'œil sur le site, dites-le-moi avant\u00a0: je l’emporte."),
  };
}

export function departNouvelle(sujet: SujetNouvelle, marcheId: number): SaisieNouvelle {
  const commun: SaisieNouvelle = { sujet: "", texte: "", bijoux: [], campagneId: null, bouton: "boutique" };
  if (sujet === "bijoux") {
    const derniers = bijouxEnLigne()
      .filter((b) => b.stock > 0)
      .toSorted((a, b) => b.id - a.id)
      .slice(0, 4);
    return { ...commun, sujet: "De nouveaux colliers sont sortis de l’atelier", texte: lettre("J’ai enfilé de nouveaux colliers ces derniers temps. Les voici, à peine sortis de la boîte à perles."), bijoux: derniers.map((b) => b.id) };
  }
  if (sujet === "marche") {
    const m = marcheParId(marcheId) ?? marchesAVenir(1)[0];
    if (m) return { ...commun, ...marcheAnnonce(m), bouton: "marches" };
  }
  if (sujet === "reduction") {
    const c = aProposer();
    if (c)
      return {
        ...commun,
        sujet: c.genre === "livraison" ? "La livraison est pour moi" : `${decrireRemise(c)} sur votre prochain collier`,
        texte: lettre(`Un petit merci pour votre fidélité. Il marche aussi sur les colliers ${atelierOuvert() ? "que vous composez vous-même, perle par perle" : "de la boutique"}.`),
        campagneId: c.id,
      };
  }
  return { ...commun, texte: "Bonjour,\n\n\n\nÀ bientôt,\nSylvie" };
}
