import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { PARFUMS } from "@/outils/couleur";
import { adresseSite } from "@/outils/site";
import "./globals.css";

const texte = localFont({
  src: [
    { path: "../../node_modules/@fontsource/andika/files/andika-latin-400-normal.woff2", weight: "400" },
    { path: "../../node_modules/@fontsource/andika/files/andika-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--police-texte",
  display: "swap",
});

const titre = localFont({
  src: "../../node_modules/@fontsource/londrina-solid/files/londrina-solid-latin-900-normal.woff2",
  weight: "900",
  variable: "--police-titre",
  display: "swap",
});

const main = localFont({
  src: "../../node_modules/@fontsource/playwrite-be-wal/files/playwrite-be-wal-latin-400-normal.woff2",
  weight: "400",
  variable: "--police-main",
  display: "swap",
  preload: false,
});

/** Stock, prix et réglages se lisent à chaque visite ; la politique de sécurité change à chaque page. */
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(adresseSite()),
    title: { default: "Colliers-Colliers Maison, colliers faits main à Luingne", template: "%s | Colliers-Colliers Maison" },
    description: "Des colliers faits maison, comme la confiture. Choisissez un collier de Sylvie, ou composez le vôtre perle par perle, en 3D.",
    applicationName: "Colliers-Colliers Maison",
    openGraph: { type: "website", locale: "fr_BE", siteName: "Colliers-Colliers Maison" },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = { themeColor: PARFUMS.fraise, width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function MiseEnPage({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr-BE" data-scroll-behavior="smooth" className={`${texte.variable} ${titre.variable} ${main.variable}`}>
      <body>{children}</body>
    </html>
  );
}
