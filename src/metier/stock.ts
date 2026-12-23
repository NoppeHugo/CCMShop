import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import { t, type Lien } from "@/db";
import type { RAISONS } from "@/db/schema";

export type Raison = (typeof RAISONS)[number];

/** Ce qu'une commande prend dans le stock. */
export type Besoin =
  | { varianteId: number; quantite: number }
  | { fournitureId: number; quantite: number };

export class StockInsuffisant extends Error {
  constructor(
    public besoin: Besoin,
    public reste: number,
  ) {
    super("Stock insuffisant");
    this.name = "StockInsuffisant";
  }
}

/** Regroupe les besoins identiques : deux colliers avec la même perle font un seul retrait. */
export function regrouper(besoins: Besoin[]): Besoin[] {
  const total = new Map<string, Besoin>();
  for (const b of besoins) {
    if (b.quantite <= 0) continue;
    const cle = "varianteId" in b ? `v${b.varianteId}` : `f${b.fournitureId}`;
    const deja = total.get(cle);
    total.set(cle, deja ? { ...deja, quantite: deja.quantite + b.quantite } : { ...b });
  }
  return [...total.values()];
}

/**
 * Retire du stock, tout ou rien. À appeler dans une transaction :
 * si une seule pièce manque, l'erreur annule le reste.
 */
export function retirer(tx: Lien, besoins: Besoin[], raison: Raison, commandeId: number | null = null) {
  for (const b of regrouper(besoins)) {
    // La condition « stock >= quantité » est dans la requête : deux acheteurs ne peuvent pas prendre la dernière pièce.
    if ("varianteId" in b) {
      const [apres] = tx
        .update(t.variantes)
        .set({ stock: sql`${t.variantes.stock} - ${b.quantite}` })
        .where(and(eq(t.variantes.id, b.varianteId), gte(t.variantes.stock, b.quantite)))
        .returning({ stock: t.variantes.stock })
        .all();
      if (!apres) {
        const reste = tx.select({ s: t.variantes.stock }).from(t.variantes).where(eq(t.variantes.id, b.varianteId)).get();
        throw new StockInsuffisant(b, reste?.s ?? 0);
      }
      tx.insert(t.mouvements)
        .values({ varianteId: b.varianteId, delta: -b.quantite, stockApres: apres.stock, raison, commandeId })
        .run();
    } else {
      const [apres] = tx
        .update(t.fournitures)
        .set({ stock: sql`${t.fournitures.stock} - ${b.quantite}` })
        .where(and(eq(t.fournitures.id, b.fournitureId), gte(t.fournitures.stock, b.quantite)))
        .returning({ stock: t.fournitures.stock })
        .all();
      if (!apres) {
        const reste = tx
          .select({ s: t.fournitures.stock })
          .from(t.fournitures)
          .where(eq(t.fournitures.id, b.fournitureId))
          .get();
        throw new StockInsuffisant(b, reste?.s ?? 0);
      }
      tx.insert(t.mouvements)
        .values({ fournitureId: b.fournitureId, delta: -b.quantite, stockApres: apres.stock, raison, commandeId })
        .run();
    }
  }
}

/** Remet en stock. Une pièce supprimée entre-temps est simplement ignorée. */
export function remettre(tx: Lien, besoins: Besoin[], raison: Raison, commandeId: number | null = null) {
  for (const b of regrouper(besoins)) {
    if ("varianteId" in b) {
      const [apres] = tx
        .update(t.variantes)
        .set({ stock: sql`${t.variantes.stock} + ${b.quantite}` })
        .where(eq(t.variantes.id, b.varianteId))
        .returning({ stock: t.variantes.stock })
        .all();
      if (apres)
        tx.insert(t.mouvements)
          .values({ varianteId: b.varianteId, delta: b.quantite, stockApres: apres.stock, raison, commandeId })
          .run();
    } else {
      const [apres] = tx
        .update(t.fournitures)
        .set({ stock: sql`${t.fournitures.stock} + ${b.quantite}` })
        .where(eq(t.fournitures.id, b.fournitureId))
        .returning({ stock: t.fournitures.stock })
        .all();
      if (apres)
        tx.insert(t.mouvements)
          .values({ fournitureId: b.fournitureId, delta: b.quantite, stockApres: apres.stock, raison, commandeId })
          .run();
    }
  }
}

/** Fixe un stock à une valeur précise, après un comptage par exemple. */
export function fixerStock(tx: Lien, cible: { varianteId: number } | { fournitureId: number }, valeur: number) {
  const nouveau = Math.max(0, Math.round(valeur));
  if ("varianteId" in cible) {
    const avant = tx.select().from(t.variantes).where(eq(t.variantes.id, cible.varianteId)).get();
    if (!avant || avant.stock === nouveau) return avant?.stock ?? 0;
    tx.update(t.variantes).set({ stock: nouveau }).where(eq(t.variantes.id, cible.varianteId)).run();
    tx.insert(t.mouvements)
      .values({ varianteId: cible.varianteId, delta: nouveau - avant.stock, stockApres: nouveau, raison: "ajustement" })
      .run();
  } else {
    const avant = tx.select().from(t.fournitures).where(eq(t.fournitures.id, cible.fournitureId)).get();
    if (!avant || avant.stock === nouveau) return avant?.stock ?? 0;
    tx.update(t.fournitures).set({ stock: nouveau }).where(eq(t.fournitures.id, cible.fournitureId)).run();
    tx.insert(t.mouvements)
      .values({ fournitureId: cible.fournitureId, delta: nouveau - avant.stock, stockApres: nouveau, raison: "ajustement" })
      .run();
  }
  return nouveau;
}
