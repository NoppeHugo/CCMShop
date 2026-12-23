/** « Rue du Test 12 bte 3 » devient une rue et un numéro : Sendcloud les veut séparés. */
export function separerNumero(rue: string) {
  const m = /^(.*?)[\s,]+(\d+\s?[a-z]?(?:\s*(?:bte|boîte|boite|\/)\s*\w+)?)$/i.exec(rue.trim());
  return m ? { rue: m[1]!, numero: m[2]! } : { rue: rue.trim(), numero: "" };
}
