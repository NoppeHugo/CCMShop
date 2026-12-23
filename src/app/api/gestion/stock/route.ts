import { eq } from "drizzle-orm";
import { z } from "@/outils/zod";
import { bd, t } from "@/db";
import { fixerStock } from "@/metier/stock";
import { lireCorps, reponseJson } from "@/outils/requetes";
import { reserve } from "@/securite/porte";

const schema = z
  .object({
    /** « v12 » pour une couleur de bijou, « f3 » pour une perle ou un fil. */
    cle: z.string().regex(/^[vf]\d+$/),
    /** Ajouter ou enlever, sans écraser une vente faite au même moment. */
    ecart: z.number().int().min(-99_999).max(99_999).optional(),
    /** Ou fixer un nombre, après avoir compté. */
    valeur: z.number().int().min(0).max(999_999).optional(),
  })
  .refine((v) => (v.ecart === undefined) !== (v.valeur === undefined));

/** Change un stock d'un geste. Répond avec le nouveau compte. */
export const POST = reserve(async (req) => {
  const lu = schema.safeParse(await lireCorps(req));
  if (!lu.success) return reponseJson({ erreur: "Ce nombre ne va pas." }, 400);
  const { cle, ecart, valeur } = lu.data;
  const id = Number(cle.slice(1));
  const stock = bd().transaction((tx) => {
    const avant =
      cle[0] === "v"
        ? tx.select({ s: t.variantes.stock }).from(t.variantes).where(eq(t.variantes.id, id)).get()
        : tx.select({ s: t.fournitures.stock }).from(t.fournitures).where(eq(t.fournitures.id, id)).get();
    if (!avant) return null;
    return fixerStock(tx, cle[0] === "v" ? { varianteId: id } : { fournitureId: id }, valeur ?? avant.s + ecart!);
  });
  return stock === null ? reponseJson({ erreur: "Il n’existe plus. Rechargez la page." }, 404) : reponseJson({ stock });
});
