import "server-only";
import crypto from "node:crypto";

/** Jeton impossible à deviner, sans caractère gênant dans une adresse web. */
export const jetonAleatoire = (octets = 18) => crypto.randomBytes(octets).toString("base64url");

/** On ne garde en base que l'empreinte des jetons d'accès. */
export const empreinte = (jeton: string) => crypto.createHash("sha256").update(jeton).digest("hex");
