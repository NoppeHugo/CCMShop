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
  const e = Math.max(cote * 0.05, Math.min(cote * 0.1, f.tailleMm));
  const cercles = [0.38, 0.28, 0.18].map((r) => `<circle r="${cote * r}"/>`).join("");
  return `<g fill="none" stroke="#2B0F1E" stroke-width="${e * 1.9}">${cercles}</g><g fill="none" stroke="${f.couleur1}" stroke-width="${e}"${f.forme === "chaine" ? ` stroke-dasharray="${e * 1.4} ${e * 0.5}"` : ""}>${cercles}</g>`;
}
