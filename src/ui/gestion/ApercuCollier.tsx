import { dessinerCollier, enAdresse, fondPour } from "@/atelier3d/dessin";
import type { Fourniture } from "@/metier/composition";
import { cheminPhoto } from "@/outils/photo";
import type { Composition } from "@/outils/types";

/** Le collier dessiné à plat, sans charger la 3D. */
export function ApercuCollier({ composition, pieces }: { composition: Composition; pieces: Fourniture[] }) {
  const parId = new Map(pieces.map((p) => [p.id, p]));
  const photos = new Map(pieces.flatMap((p) => (p.photo ? [[p.id, cheminPhoto(p.photo, 400)] as const] : [])));
  const fond = fondPour(composition.perles.flatMap((id) => parId.get(id)?.couleur1 ?? []));
  return <img src={enAdresse(dessinerCollier(composition, parId, { fond, marge: 18, photos }))} alt="" />;
}
