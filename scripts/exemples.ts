/**
 * Remplit la boutique d'exemples, ou les retire.
 *
 *   npm run exemples
 *   npm run exemples -- effacer
 */
import { fermerBase } from "@/db";
import { effacerExemples, installerExemples } from "@/services/exemples/installer";

async function principal() {
  if (process.argv[2] === "effacer") {
    const { bijoux, gardees } = await effacerExemples();
    console.log(`Exemples effacés : ${bijoux} bijoux, leurs photos, les perles et les idées de départ.`);
    if (gardees) console.log(`${gardees} fournitures restent de côté : un vrai collier s'en sert.`);
  } else {
    const r = await installerExemples();
    console.log(
      r.fournitures === 0
        ? "Les exemples sont déjà là."
        : `Exemples installés : ${r.bijoux} bijoux, ${r.fournitures} fournitures, ${r.modeles} modèles.`,
    );
  }
  fermerBase();
}

void principal();
