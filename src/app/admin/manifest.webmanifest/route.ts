import { PARFUMS } from "@/outils/couleur";

/** L'application que Sylvie pose sur son écran d'accueil. Elle ne concerne que l'espace de gestion. */
export const dynamic = "force-static";

const icone = (fichier: string, taille: number, purpose: "any" | "maskable" = "any") => ({ src: `/marque/${fichier}.png`, sizes: `${taille}x${taille}`, type: "image/png", purpose });

export const GET = () =>
  Response.json(
    {
      id: "/admin",
      name: "Colliers-Colliers, l’arrière-boutique",
      short_name: "Ma boutique",
      description: "Commandes, bijoux, stock et caisse du marché.",
      lang: "fr-BE",
      start_url: "/admin",
      scope: "/admin",
      display: "standalone",
      orientation: "any",
      background_color: PARFUMS.papier,
      theme_color: PARFUMS.fraise,
      icons: [icone("icone-192", 192), icone("icone-512", 512), icone("icone-512-masque", 512, "maskable")],
      shortcuts: [
        { name: "Commandes à préparer", url: "/admin/commandes" },
        { name: "Vendre au marché", url: "/admin/marche" },
        { name: "Ajouter un bijou", url: "/admin/bijoux/nouveau" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
