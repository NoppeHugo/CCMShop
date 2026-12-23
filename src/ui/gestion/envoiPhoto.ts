"use client";

export type PhotoPrete = { fichier: string; largeur: number; hauteur: number };

/** Au-delà, une photo de téléphone n'apporte plus rien à l'écran, et met une minute à partir du marché. */
const COTE_MAX = 2200;

/** Réduit la photo dans le téléphone avant de l'envoyer. Si l'image résiste, elle part telle quelle. */
export async function reduire(source: Blob, cote = COTE_MAX): Promise<Blob> {
  try {
    const image = await createImageBitmap(source, { imageOrientation: "from-image" });
    const k = Math.min(1, cote / Math.max(image.width, image.height));
    if (k === 1 && source.size < 1_500_000) return source;
    const toile = document.createElement("canvas");
    toile.width = Math.round(image.width * k);
    toile.height = Math.round(image.height * k);
    toile.getContext("2d")!.drawImage(image, 0, 0, toile.width, toile.height);
    image.close();
    return (await new Promise<Blob | null>((fini) => toile.toBlob(fini, "image/jpeg", 0.88))) ?? source;
  } catch {
    return source;
  }
}

export async function envoyerPhoto(source: Blob): Promise<{ ok: true; photo: PhotoPrete } | { ok: false; erreur: string }> {
  try {
    const corps = await reduire(source);
    const r = await fetch("/api/gestion/photos", { method: "POST", headers: { "Content-Type": corps.type || "application/octet-stream" }, body: corps });
    if (r.status === 401) return { ok: false, erreur: "Il faut vous reconnecter." };
    if (r.status === 413) return { ok: false, erreur: "Cette photo est trop lourde. Choisissez-en une autre." };
    const lu = await r.json();
    return r.ok ? { ok: true, photo: lu } : { ok: false, erreur: lu.erreur };
  } catch {
    return { ok: false, erreur: "La photo n’est pas partie. Vérifiez le réseau." };
  }
}
