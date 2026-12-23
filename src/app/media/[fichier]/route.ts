import { lirePhoto } from "@/services/photos";

/** Une photo ne change jamais : une nouvelle version porte un nouveau nom. Le navigateur la garde un an. */
export async function GET(_requete: Request, { params }: { params: Promise<{ fichier: string }> }) {
  const { fichier } = await params;
  const image = await lirePhoto(fichier);
  if (!image) return new Response("Introuvable", { status: 404 });
  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": fichier.endsWith(".jpg") ? "image/jpeg" : "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
