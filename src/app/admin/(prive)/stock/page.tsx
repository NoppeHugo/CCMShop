import type { Metadata } from "next";
import { asc, desc, eq } from "drizzle-orm";
import { bd, t } from "@/db";
import { tousLesBijoux } from "@/metier/catalogue";
import { exigerAdmin } from "@/securite/session";
import { Stock, type LigneStock } from "@/ui/gestion/Stock";
import { Tete } from "@/ui/gestion/Tete";

export const metadata: Metadata = { title: "Le stock" };

const GROUPES = { perle: "perles", fil: "fils", fermoir: "montures", pendentif: "montures" } as const;

export default async function PageStock({ searchParams }: PageProps<"/admin/stock">) {
  await exigerAdmin();
  const { montrer } = await searchParams;
  const bijoux = tousLesBijoux().flatMap((b) =>
    b.variantes.map((v): LigneStock => ({ cle: `v${v.id}`, groupe: "bijoux", nom: b.nom, detail: v.nom ?? (b.pieceUnique ? "Pièce unique" : ""), stock: v.stock, seuil: b.pieceUnique || b.statut !== "en_ligne" ? -1 : b.seuilAlerte, lien: `/admin/bijoux/${b.id}`, photo: b.photos[0]?.fichier ?? null, piece: null })),
  );
  const fournitures = bd()
    .select()
    .from(t.fournitures)
    .where(eq(t.fournitures.actif, true))
    .orderBy(desc(t.fournitures.type), asc(t.fournitures.famille), asc(t.fournitures.ordre), asc(t.fournitures.nom))
    .all()
    .map((f): LigneStock => {
      const { type, forme, finition, motif, couleur1, couleur2, couleur3, tailleMm, longueurMm, photo } = f;
      return {
        cle: `f${f.id}`,
        groupe: GROUPES[f.type],
        nom: f.nom,
        detail: f.type === "perle" ? [f.famille, `${f.tailleMm.toLocaleString("fr-BE")}\u00a0mm`].filter(Boolean).join(", ") : { fil: "au mètre", fermoir: "Fermoir", pendentif: "Pendentif" }[f.type],
        stock: f.stock,
        seuil: f.seuilAlerte,
        lien: `/admin/perles/${f.id}`,
        photo: null,
        piece: { type, forme, finition, motif, couleur1, couleur2, couleur3, tailleMm, longueurMm, photo },
      };
    });
  return (
    <div className="g-page">
      <Tete titre="Le stock" sous="Touchez + ou −, ou écrivez le nombre après avoir compté. C'est enregistré tout de suite." />
      <Stock lignes={[...bijoux, ...fournitures]} depart={montrer === "bas" ? "bas" : "bijoux"} />
    </div>
  );
}
