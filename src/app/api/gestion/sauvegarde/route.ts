import fs from "node:fs/promises";
import { jourCivil } from "@/outils/format";
import { fichier, reserve } from "@/securite/porte";
import { copieDuMoment } from "@/services/taches";

/** Une copie complète de la base, telle qu'elle est maintenant. */
export const GET = reserve(async () => {
  const chemin = await copieDuMoment();
  try {
    return fichier(await fs.readFile(chemin), `colliers-${jourCivil()}.db`, "application/vnd.sqlite3", true);
  } finally {
    await fs.rm(chemin, { force: true });
  }
});
