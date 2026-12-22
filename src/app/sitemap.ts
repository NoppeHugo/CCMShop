import type { MetadataRoute } from "next";
import { bijouxEnLigne } from "@/metier/catalogue";
import { atelierOuvert } from "@/metier/creations";
import { cheminPhoto } from "@/outils/photo";
import { lienAbsolu } from "@/outils/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["/", "/boutique", ...(atelierOuvert() ? ["/composer"] : []), "/cadeaux", "/atelier", "/marches", "/questions", "/contact", "/conditions", "/confidentialite", "/mentions-legales"];
  return [
    ...pages.map((p) => ({ url: lienAbsolu(p) })),
    ...bijouxEnLigne().map((b) => ({ url: lienAbsolu(`/boutique/${b.slug}`), lastModified: b.majLe, images: b.photos.slice(0, 3).map((p) => lienAbsolu(cheminPhoto(p.fichier, 1600))) })),
  ];
}
