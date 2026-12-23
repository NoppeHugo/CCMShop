import type { CodePays } from "./types";

const INDICATIFS: Record<CodePays, string> = { BE: "32", FR: "33", LU: "352", NL: "31" };

/** Les numéros qu'on sait relire. Un chiffre oublié ne passe pas : le SMS du transporteur n'arriverait jamais. */
const FORMES = [/^\+32(4[5-9]\d{7}|(?!4[5-9])[1-9]\d{7})$/, /^\+33[1-9]\d{8}$/, /^\+31[1-9]\d{8}$/, /^\+352\d{5,9}$/, /^\+(?!3[123]|352)\d{8,15}$/];

/**
 * Le numéro comme on le compose de partout : « 0470/12.34.56 » devient « +32470123456 ».
 * Rend null si on n'arrive pas à le lire.
 */
export function telephoneInternational(saisie: string, pays: CodePays): string | null {
  // « +32 (0)470… » : le zéro entre parenthèses ne se compose pas.
  const n = saisie.replace(/\(0\)/g, "").replace(/[^\d+]/g, "").replace(/^00/, "+");
  // À la frontière, un portable français va souvent avec une adresse belge. Dix chiffres en 06 ou 07 : aucun numéro belge n'est fait ainsi.
  const indicatif = pays === "BE" && /^0[67]\d{8}$/.test(n) ? INDICATIFS.FR : INDICATIFS[pays];
  const lectures = n.startsWith("+")
    ? [n]
    : n.startsWith("0")
      ? [`+${indicatif}${n.slice(1)}`]
      : // Le zéro oublié, ou le + que le téléphone a laissé tomber en remplissant la case.
        [`+${indicatif}${n}`, ...(n.startsWith(indicatif) ? [`+${n}`] : [])];
  return lectures.find((l) => FORMES.some((f) => f.test(l))) ?? null;
}

/** Faux pour un fixe qu'on reconnaît. Hors des pays livrés, on ne sait pas, et on laisse passer. */
export const estPortable = (international: string) => !/^\+(32(?!4[5-9])|33(?![67])|31(?!6)|352(?!6))/.test(international);
