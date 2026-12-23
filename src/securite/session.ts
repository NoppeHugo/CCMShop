import "server-only";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { bd, t } from "@/db";
import { adresseSite } from "@/outils/site";
import { empreinte, jetonAleatoire } from "./jetons";

const COOKIE = "ccm_gestion";
const JOUR = 86_400_000;
/** Une session s'éteint après 90 jours sans visite. Sylvie n'a donc jamais à se reconnecter. */
const DUREE = 90 * JOUR;
/** Durée maximale acceptée par les navigateurs pour un cookie. */
const COOKIE_SECONDES = 400 * 86_400;

export type Utilisateur = { id: number; email: string; nom: string };

/** « iPhone », « Android », « Ordinateur » : assez pour reconnaître ses appareils. */
export async function nomAppareil() {
  const ua = (await headers()).get("user-agent") ?? "";
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Téléphone Android" : "Tablette Android";
  if (/Macintosh/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Ordinateur Windows";
  return "Ordinateur";
}

export async function ouvrirSession(utilisateurId: number) {
  const jeton = jetonAleatoire(32);
  bd().delete(t.sessions).where(lt(t.sessions.expireLe, new Date())).run();
  bd()
    .insert(t.sessions)
    .values({ id: empreinte(jeton), utilisateurId, appareil: await nomAppareil(), expireLe: new Date(Date.now() + DUREE) })
    .run();
  (await cookies()).set(COOKIE, jeton, {
    httpOnly: true,
    secure: adresseSite().startsWith("https:"),
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_SECONDES,
  });
}

export async function fermerSession() {
  const boite = await cookies();
  const jeton = boite.get(COOKIE)?.value;
  if (jeton) bd().delete(t.sessions).where(eq(t.sessions.id, empreinte(jeton))).run();
  boite.delete(COOKIE);
}

/** La personne connectée, ou null. Une seule lecture par page. */
export const utilisateurConnecte = cache(async (): Promise<(Utilisateur & { sessionId: string }) | null> => {
  const jeton = (await cookies()).get(COOKIE)?.value;
  if (!jeton) return null;
  const id = empreinte(jeton);
  const maintenant = new Date();
  const lu = bd()
    .select({ session: t.sessions, utilisateur: t.utilisateurs })
    .from(t.sessions)
    .innerJoin(t.utilisateurs, eq(t.utilisateurs.id, t.sessions.utilisateurId))
    .where(and(eq(t.sessions.id, id), gt(t.sessions.expireLe, maintenant)))
    .get();
  if (!lu) return null;
  if (maintenant.getTime() - lu.session.vueLe.getTime() > JOUR)
    bd()
      .update(t.sessions)
      .set({ vueLe: maintenant, expireLe: new Date(maintenant.getTime() + DUREE) })
      .where(eq(t.sessions.id, id))
      .run();
  const { id: utilisateurId, email, nom } = lu.utilisateur;
  return { id: utilisateurId, email, nom, sessionId: id };
});

/**
 * À appeler en tête de chaque page et de chaque action de gestion.
 * La mise en page ne suffit pas : une action peut être appelée directement.
 */
export async function exigerAdmin() {
  const u = await utilisateurConnecte();
  if (!u) redirect("/admin/connexion");
  return u;
}
