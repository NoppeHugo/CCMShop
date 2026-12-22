import type { Metadata } from "next";
import Link from "next/link";
import type { Composition } from "@/outils/types";
import { atelierOuvert, creationParJeton, lireAtelier, modelesDisponibles } from "@/metier/creations";
import { Atelier } from "@/ui/atelier/Atelier";
import s from "./composer.module.css";

export const metadata: Metadata = {
  title: "Composer son collier en 3D",
  description: "Choisissez vos perles une par une, voyez votre collier en trois dimensions, posé ou porté. Sylvie l'enfile à la main à Luingne et vous l'envoie.",
};

export default async function Composer({ searchParams }: PageProps<"/composer">) {
  if (!atelierOuvert())
    return (
      <div className="contenu etroit page prose">
        <h1>L&apos;atelier est fermé pour le moment</h1>
        <p>
          Sylvie refait le plein de perles. En attendant, <Link href="/boutique">ses colliers à elle</Link> sont là, ou <Link href="/contact?sujet=Un%20collier%20sur%20mesure">dites-lui ce que vous cherchez</Link>.
        </p>
      </div>
    );

  const { creation, perles, modifier } = await searchParams;
  const partie = typeof creation === "string" ? creationParJeton(creation) : undefined;
  const ids = typeof perles === "string" ? perles.split(",", 200).map(Number).filter(Number.isInteger) : [];
  const depart: Partial<Composition> | null = partie?.composition ?? (ids.length > 0 ? { perles: ids } : null);
  return (
    <div className={`contenu ${s.page}`}>
      <h1>Composer le mien</h1>
      <Atelier
        reserve={lireAtelier()}
        modeles={modelesDisponibles().map(({ creation: c, prixCents }) => ({ jeton: c.jeton, nom: c.nom, prixCents, apercu: c.apercu, composition: c.composition }))}
        depart={depart}
        source={partie ? `c${partie.jeton}` : ids.length > 0 ? `p${ids.join(",")}` : ""}
        nom={partie?.modele ? "" : partie?.nom}
        remplace={modifier && partie ? partie.jeton : undefined}
      />
    </div>
  );
}
