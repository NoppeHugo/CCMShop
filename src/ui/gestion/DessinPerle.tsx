import { dessinerPerle, type Apparence } from "@/atelier3d/dessin";
import { cheminPhoto } from "@/outils/photo";

/** Une perle dessinée, seule, à la taille de sa case. */
export function DessinPerle({ f, cle, taille }: { f: Apparence & { photo?: string | null }; cle: string; taille?: number }) {
  const cote = Math.max(f.tailleMm, f.longueurMm, f.type === "fermoir" ? 18 : 0) * 1.22;
  return (
    <svg
      viewBox={`${-cote / 2} ${-cote / 2} ${cote} ${cote}`}
      width={taille}
      height={taille}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: f.type === "fil" ? dessinerFilEnroule(f, cote) : dessinerPerle(f, { cle, photo: f.photo ? cheminPhoto(f.photo, 400) : null }) }}
    />
  );
}

/** Un fil n'a pas de silhouette : on le montre enroulé. */
function dessinerFilEnroule(f: Apparence, cote: number) {
  const e = cote * (f.forme === "cable" ? 0.03 : 0.052);
  const cercles = [0.4, 0.27, 0.14].map((r) => `<circle r="${cote * r}"/>`).join("");
  const maillons = f.forme === "chaine" ? ` stroke-dasharray="${cote * 0.075} ${cote * 0.045}"` : "";
  return `<g fill="none" stroke="#2B0F1E" stroke-width="${e + cote * 0.034}"${maillons}>${cercles}</g><g fill="none" stroke="${f.couleur1}" stroke-width="${e}"${maillons}>${cercles}</g>`;
}
