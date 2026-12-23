import type { Metadata } from "next";
import { fournitureParId } from "@/metier/fournitures";
import { exigerAdmin } from "@/securite/session";
import { FichePerle } from "@/ui/gestion/FichePerle";
import { TYPES } from "@/ui/gestion/pieces";
import { Tete } from "@/ui/gestion/Tete";
import { departPiece, lireType } from "../outils";

export const metadata: Metadata = { title: "Nouvelle pièce" };

export default async function NouvellePiece({ searchParams }: PageProps<"/admin/perles/nouveau">) {
  await exigerAdmin();
  const q = await searchParams;
  const depuis = fournitureParId(Number(q.depuis)) ?? null;
  const type = depuis?.type ?? lireType(q.type);
  const genre = TYPES.find((t) => t.cle === type)!;
  return (
    <div className="g-page large">
      <Tete titre={genre.nouveau} retour={{ href: `/admin/perles?type=${type}`, nom: genre.nom }} sous={depuis ? `Partie de «\u00a0${depuis.nom}\u00a0».` : undefined} />
      <FichePerle key={`${type}${depuis?.id ?? ""}`} id={null} version={`neuf${depuis?.id ?? ""}`} {...departPiece(type, depuis, true)} />
    </div>
  );
}
