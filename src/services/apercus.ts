import "server-only";
import sharp from "sharp";
import { dessinerCollier, fondPour } from "@/atelier3d/dessin";
import { index, type Atelier } from "@/metier/composition";
import type { Composition } from "@/outils/types";
import { enregistrerDessin, lirePhoto } from "./photos";

/** Les perles photographiées entrent dans le dessin sous forme de petites images intégrées. */
async function photosIntegrees(c: Composition, atelier: Atelier) {
  const parId = index(atelier.fournitures);
  const utiles = [...new Set([...c.perles, ...(c.pendentifId ? [c.pendentifId] : [])])]
    .map((id) => parId.get(id))
    .filter((p) => p?.motif === "photo" && p.photo);
  const paires = await Promise.all(
    utiles.map(async (p) => {
      const image = await lirePhoto(`${p!.photo}-400.webp`);
      if (!image) return null;
      const png = await sharp(image).resize(160, 160, { fit: "cover" }).png().toBuffer();
      return [p!.id, `data:image/png;base64,${png.toString("base64")}`] as const;
    }),
  );
  return new Map(paires.filter((p) => p !== null));
}

/** Le dessin complet d'un collier composé, prêt à devenir une image ou une illustration de fiche. */
export async function dessinDeCollier(c: Composition, atelier: Atelier, { fond }: { fond?: string } = {}) {
  const pieces = index(atelier.fournitures);
  const couleurs = c.perles.flatMap((id) => pieces.get(id)?.couleur1 ?? []);
  return dessinerCollier(c, pieces, {
    fond: fond ?? fondPour(couleurs),
    marge: 18,
    photos: await photosIntegrees(c, atelier),
  });
}

/** L'image du collier : panier, mails, partages et fiche de préparation. Le navigateur n'envoie rien. */
export async function creerApercu(c: Composition, atelier: Atelier) {
  const { fichier } = await enregistrerDessin(await dessinDeCollier(c, atelier));
  return fichier;
}
