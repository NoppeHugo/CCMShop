import type { Metadata } from "next";
import Link from "next/link";
import { atelierOuvert } from "@/metier/creations";
import { toutesLesFournitures } from "@/metier/fournitures";
import { lireReglages } from "@/metier/reglages";
import { enumerer } from "@/outils/format";
import { exigerAdmin } from "@/securite/session";
import { GardeManger } from "@/ui/gestion/GardeManger";
import { TYPES } from "@/ui/gestion/pieces";
import { Tete, Vide } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";
import { lireType } from "./outils";

export const metadata: Metadata = { title: "Perles et fournitures" };

export default async function PagePerles({ searchParams }: PageProps<"/admin/perles">) {
  await exigerAdmin();
  const type = lireType((await searchParams).type);
  const toutes = toutesLesFournitures();
  const genre = TYPES.find((t) => t.cle === type)!;
  const pieces = toutes
    .filter((f) => f.type === type)
    // Ce qui est de côté va au bout de l'étagère.
    .toSorted((a, b) => Number(b.actif) - Number(a.actif))
    .map(({ seuilAlerte, creeLe: _c, ordre: _o, ...f }) => ({ ...f, bas: f.actif && f.stock <= seuilAlerte }));
  const ouvert = atelierOuvert();
  const manque = TYPES.filter((g) => g.cle !== "pendentif" && !toutes.some((f) => f.type === g.cle && f.actif && f.stock > 0));
  return (
    <div className="g-page large">
      <Tete titre="Perles et fournitures" sous="Ce que les clients peuvent enfiler dans l'atelier en 3D.">
        <Link href={`/admin/perles/nouveau?type=${type}`} className="bouton">
          <Icone nom={type === "perle" || type === "pendentif" ? "photo" : "plus"} />
          Ajouter {genre.un}
        </Link>
      </Tete>
      {!ouvert && (
        <p className="avis soleil" style={{ marginBottom: 20 }}>
          {!lireReglages().creation.active ? (
            <>
              L&apos;atelier est fermé pour l&apos;instant. <Link href="/admin/reglages/atelier">L&apos;ouvrir</Link>
            </>
          ) : (
            `L'atelier ouvrira aux clients dès qu'il y aura ${enumerer(manque.map((m) => m.un))} en stock.`
          )}
        </p>
      )}
      <nav className="g-filtres" aria-label="Quelles fournitures">
        {TYPES.map((t) => {
          const combien = toutes.filter((f) => f.type === t.cle).length;
          return (
            <Link key={t.cle} href={t.cle === "perle" ? "/admin/perles" : `/admin/perles?type=${t.cle}`} className="languette" aria-current={t.cle === type ? "page" : undefined}>
              {t.nom}
              {combien > 0 && <span className="discret">{combien}</span>}
            </Link>
          );
        })}
      </nav>
      {pieces.length === 0 ? <Vide mot={genre.aide} /> : <GardeManger key={type} pieces={pieces} />}
    </div>
  );
}
