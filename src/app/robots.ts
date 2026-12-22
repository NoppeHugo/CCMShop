import type { MetadataRoute } from "next";
import { lienAbsolu } from "@/outils/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/panier", "/commander", "/commande/", "/c/", "/creation/", "/desinscription/"] },
    sitemap: lienAbsolu("/sitemap.xml"),
  };
}
