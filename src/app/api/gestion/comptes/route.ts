import { z } from "@/outils/zod";
import { exporterCsv } from "@/metier/statistiques";
import { fichier, reserve } from "@/securite/porte";

const jour = z.iso.date();

/** Les ventes d'une période, dans un fichier que le tableur ouvre d'un clic. */
export const GET = reserve((req) => {
  const p = new URL(req.url).searchParams;
  const lu = z.object({ debut: jour, fin: jour }).safeParse({ debut: p.get("debut"), fin: p.get("fin") });
  if (!lu.success || lu.data.fin < lu.data.debut) return new Response("Choisissez deux dates, dans l’ordre.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const { debut, fin } = lu.data;
  return fichier(exporterCsv(debut, fin), `ventes-${debut}-${fin}.csv`, "text/csv; charset=utf-8", true);
});
