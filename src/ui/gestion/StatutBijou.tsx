import type { FicheBijou } from "@/metier/catalogue";
import { pluriel } from "@/outils/format";

/** Où en est un bijou, en un mot et une couleur. */
export function StatutBijou({ b }: { b: Pick<FicheBijou, "statut" | "stock" | "pieceUnique" | "seuilAlerte"> }) {
  if (b.statut === "brouillon") return <span className="pastille blanche">Pas en ligne</span>;
  if (b.statut === "archive") return <span className="pastille blanche">Rangé</span>;
  if (b.stock === 0) return <span className="pastille rouge">{b.pieceUnique ? "Vendu" : "Épuisé"}</span>;
  if (b.pieceUnique) return <span className="pastille verte">Pièce unique</span>;
  return <span className={`pastille ${b.stock <= b.seuilAlerte ? "" : "verte"}`}>{pluriel(b.stock, "en stock", "en stock")}</span>;
}
