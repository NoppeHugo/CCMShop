import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

const adressesDeCetOrdinateur = () =>
  Object.values(networkInterfaces()).flatMap((carte) => (carte ?? []).filter((a) => a.family === "IPv4" && !a.internal).map((a) => a.address));

const nextConfig: NextConfig = {
  // Un téléphone du même Wi-Fi arrive par l'adresse de l'ordinateur. Sans ça, `next dev` lui refuse
  // sa connexion : la page reste inerte, sans perles ni boutons, puis se recharge toute seule.
  allowedDevOrigins: process.env.NODE_ENV === "development" ? adressesDeCetOrdinateur() : [],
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
