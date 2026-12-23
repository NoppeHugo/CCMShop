import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import sharp, { type Sharp } from "sharp";
import { dossierPhotos } from "@/outils/chemins";
import { TAILLES } from "@/outils/photo";
import { nomAleatoire } from "@/securite/jetons";

/** Un vieux téléphone sort des photos de 12 millions de pixels, un récent jusqu'à 50. */
const PIXELS_MAX = 64_000_000;
/** Une photo envoyée depuis l'espace de gestion est déjà réduite par le navigateur. */
export const POIDS_MAX = 25 * 1024 * 1024;

export class PhotoIllisible extends Error {
  constructor() {
    super("Cette image n’a pas pu être lue. Prenez une nouvelle photo, ou choisissez une capture d’écran de celle-ci.");
    this.name = "PhotoIllisible";
  }
}

export type PhotoEnregistree = { fichier: string; largeur: number; hauteur: number };

const nomsDe = (fichier: string) => [...TAILLES.map((t) => `${fichier}-${t}.webp`), `${fichier}-partage.jpg`];

/** Seuls nos propres noms passent : aucun chemin venu de l'extérieur n'atteint le disque. */
export const NOM_VALIDE = /^[a-z0-9]{8,40}-(?:(?:400|800|1600)\.webp|partage\.jpg)$/;

async function ecrire(image: Sharp): Promise<PhotoEnregistree> {
  const fichier = nomAleatoire();
  const dossier = dossierPhotos();
  await fs.mkdir(dossier, { recursive: true });
  try {
    // Une seule lecture de l'original, puis une image par taille.
    const { data, info } = await image
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .toColourspace("srgb")
      .flatten({ background: "#ffffff" })
      .png({ compressionLevel: 1 })
      .toBuffer({ resolveWithObject: true });
    await Promise.all([
      ...TAILLES.map((t) =>
        sharp(data)
          .resize(t, t, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: t === 400 ? 80 : 84 })
          .toFile(path.join(dossier, `${fichier}-${t}.webp`)),
      ),
      sharp(data)
        .resize(1200, 1200, { fit: "cover" })
        .jpeg({ quality: 82, mozjpeg: true })
        .toFile(path.join(dossier, `${fichier}-partage.jpg`)),
    ]);
    return { fichier, largeur: info.width, hauteur: info.height };
  } catch {
    await supprimerPhoto(fichier);
    throw new PhotoIllisible();
  }
}

/**
 * Prépare une photo venue d'un téléphone. `rotate()` applique l'orientation de l'appareil ;
 * les données cachées, dont le lieu de la prise de vue, ne sont pas recopiées.
 */
export async function enregistrerPhoto(source: Buffer): Promise<PhotoEnregistree> {
  let format: string | undefined;
  try {
    format = (await sharp(source, { limitInputPixels: PIXELS_MAX }).metadata()).format;
  } catch {
    throw new PhotoIllisible();
  }
  // Un SVG peut contenir des liens et des scripts : on n'accepte que de vraies photos.
  if (!format || !["jpeg", "png", "webp", "heif", "tiff", "gif"].includes(format)) throw new PhotoIllisible();
  return ecrire(sharp(source, { limitInputPixels: PIXELS_MAX }).rotate());
}

/** Transforme un de nos dessins en image, servie comme n'importe quelle photo. */
export const enregistrerDessin = (svg: string) => ecrire(sharp(Buffer.from(svg), { density: 300, limitInputPixels: PIXELS_MAX }));

export async function supprimerPhoto(fichier: string | null | undefined) {
  if (!fichier) return;
  await Promise.all(
    nomsDe(fichier)
      .filter((n) => NOM_VALIDE.test(n))
      .map((n) => fs.rm(path.join(dossierPhotos(), n), { force: true })),
  );
}

export async function lirePhoto(nom: string): Promise<Buffer | null> {
  if (!NOM_VALIDE.test(nom)) return null;
  return fs.readFile(path.join(dossierPhotos(), nom)).catch(() => null);
}
