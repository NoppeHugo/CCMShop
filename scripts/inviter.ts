/**
 * Crée un accès à l'espace de gestion et affiche le lien pour choisir son mot de passe.
 * Le lien sert une fois et reste valable une semaine. Relancer la commande en crée un nouveau.
 *
 *   npm run inviter -- adresse@exemple.be "Prénom"
 */
import { fermerBase } from "@/db";
import { inviter } from "@/securite/comptes";

const [, , email = "", nom = ""] = process.argv;

if (!email.includes("@")) {
  console.error('Indiquez une adresse mail et un prénom : npm run inviter -- adresse@exemple.be "Prénom"');
  process.exitCode = 1;
} else {
  const { compte, lien } = inviter(email, nom);
  console.log(`Accès prêt pour ${compte.nom} (${compte.email}).`);
  console.log("Lien à ouvrir pour choisir son mot de passe :");
  console.log(lien);
  fermerBase();
}
