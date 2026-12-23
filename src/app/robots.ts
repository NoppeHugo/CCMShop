import type { MetadataRoute } from "next";
import { lienAbsolu } from "@/outils/site";

/** L'adresse du site n'est connue qu'au démarrage, pas à la construction. */
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/panier", "/commander", "/commande/", "/c/", "/creation/", "/desinscription/"] },
    sitemap: lienAbsolu("/sitemap.xml"),
  };
}
