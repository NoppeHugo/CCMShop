import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le serveur produit un dossier autonome : l'image Docker n'embarque que le nécessaire.
  output: "standalone",
  outputFileTracingIncludes: {
    "/*": ["./drizzle/**/*", "./ressources/**/*"],
  },
  outputFileTracingExcludes: {
    "/*": ["./donnees/**/*", "./tests/**/*", "./docs/**/*"],
  },
  // Modules natifs ou qui lisent leurs propres fichiers : on ne les empaquette pas.
  serverExternalPackages: ["better-sqlite3", "sharp", "pdfkit", "nodemailer", "web-push"],
  poweredByHeader: false,
  images: { unoptimized: true },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;
