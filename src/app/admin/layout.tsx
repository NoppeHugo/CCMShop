import type { Metadata } from "next";
import { Bulle } from "@/ui/Bulle";
import "./gestion.css";

export const metadata: Metadata = {
  title: { default: "L’arrière-boutique", template: "%s | L’arrière-boutique" },
  description: "L’espace de gestion de Colliers-Colliers Maison.",
  robots: { index: false, follow: false },
  manifest: "/admin/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Ma boutique", statusBarStyle: "default" },
  openGraph: null,
};

export default function MiseEnPageGestion({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Bulle />
    </>
  );
}
