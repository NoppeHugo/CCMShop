/**
 * Un numéro unique, tiré par l'appareil. `crypto.randomUUID` ferait la même chose, mais il n'existe
 * qu'en HTTPS : la caisse se bloquerait sur un téléphone relié en Wi-Fi à l'ordinateur d'essai.
 */
export function tirerCle(): string {
  const o = crypto.getRandomValues(new Uint8Array(16));
  // Ce que le format UUID impose : la version (4) et la variante.
  o[6] = (o[6]! & 0x0f) | 0x40;
  o[8] = (o[8]! & 0x3f) | 0x80;
  const h = Array.from(o, (n) => n.toString(16).padStart(2, "0")).join("");
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
}
