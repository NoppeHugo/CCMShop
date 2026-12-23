import "server-only";
import crypto from "node:crypto";

const COUT = 2 ** 15;
const REGLAGES = { N: COUT, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
/** Sert à faire le même travail quand le compte n'existe pas : le temps de réponse ne trahit rien. */
const LEURRE = "scrypt.0.AAAAAAAAAAAAAAAAAAAAAA==.";

function deriver(motDePasse: string, sel: Buffer) {
  return new Promise<Buffer>((accepter, refuser) =>
    crypto.scrypt(motDePasse.normalize("NFKC"), sel, 32, REGLAGES, (erreur, cle) =>
      erreur ? refuser(erreur) : accepter(cle),
    ),
  );
}

export async function chiffrerMotDePasse(motDePasse: string) {
  const sel = crypto.randomBytes(16);
  const cle = await deriver(motDePasse, sel);
  return ["scrypt", COUT, sel.toString("base64"), cle.toString("base64")].join(".");
}

export async function verifierMotDePasse(motDePasse: string, garde: string | null | undefined) {
  const [, , sel = "", cleGardee = ""] = (garde ?? LEURRE).split(".");
  const cle = await deriver(motDePasse, Buffer.from(sel, "base64"));
  const attendue = Buffer.from(cleGardee, "base64");
  return attendue.length === cle.length && crypto.timingSafeEqual(cle, attendue);
}
