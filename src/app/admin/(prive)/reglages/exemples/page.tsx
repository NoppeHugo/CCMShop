import type { Metadata } from "next";
import { and, count, eq } from "drizzle-orm";
import { enleverExemples, remettreExemples } from "@/actions/gestion/reglages";
import { bd, t } from "@/db";
import { dateLongue, pluriel } from "@/outils/format";
import { exigerAdmin } from "@/securite/session";
import { exemplesPresents } from "@/services/exemples/installer";
import { listerSauvegardes } from "@/services/taches";
import { Bouton } from "@/ui/gestion/Bouton";
import { Tete } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";
import { REGLAGES } from "../retour";

export const metadata: Metadata = { title: "Exemples et copies de sécurité" };

export default async function Exemples() {
  await exigerAdmin();
  const presents = exemplesPresents();
  const bijoux = bd().select({ n: count() }).from(t.bijoux).where(eq(t.bijoux.exemple, true)).get()!.n;
  const perles = bd().select({ n: count() }).from(t.fournitures).where(eq(t.fournitures.exemple, true)).get()!.n;
  const vraies = bd().select({ n: count() }).from(t.fournitures).where(and(eq(t.fournitures.exemple, false), eq(t.fournitures.type, "perle"))).get()!.n;
  const copies = await listerSauvegardes();
  return (
    <div className="g-page">
      <Tete titre="Exemples et copies de sécurité" retour={REGLAGES} />
      <div className="g-pile">
        <section className="g-bloc soleil">
          <h2>Les exemples</h2>
          {presents ? (
            <>
              <p>
                {[bijoux > 0 && pluriel(bijoux, "bijou inventé", "bijoux inventés"), perles > 0 && pluriel(perles, "fourniture inventée", "fournitures inventées")].filter(Boolean).join(" et ")}, pour voir à quoi ressemble la boutique remplie. Enlevez-les avant d&apos;ouvrir&nbsp;: ils ne sont pas à vous.
              </p>
              {vraies === 0 && <p>Sans eux, l&apos;atelier en 3D se ferme jusqu&apos;à ce que vous ayez encodé vos premières perles.</p>}
              <Bouton action={enleverExemples} className="bouton petit" icone="poubelle" question="Enlever tous les exemples&nbsp;? Vos propres bijoux et vos propres perles restent." oui="Oui, les enlever">
                Enlever les exemples
              </Bouton>
            </>
          ) : (
            <>
              <p>Il n&apos;y a plus d&apos;exemple. Tout ce qui est dans la boutique est à vous.</p>
              <Bouton action={remettreExemples} className="lien-simple" question="Remettre des bijoux et des perles inventés dans la boutique&nbsp;? Les clients les verront." oui="Oui, les remettre">
                Remettre les exemples
              </Bouton>
            </>
          )}
        </section>
        <section className="g-bloc">
          <h2>Les copies de sécurité</h2>
          <p>{copies.length > 0 ? `Une copie des commandes, des clients et du stock est faite chaque nuit. La dernière date du ${dateLongue(copies[0]!)}.` : "Une copie des commandes, des clients et du stock sera faite cette nuit."}</p>
          <a href="/api/gestion/sauvegarde" className="bouton petit clair" style={{ justifySelf: "start" }} download>
            <Icone nom="bas" taille={22} />
            Télécharger une copie
          </a>
          <p className="discret">Ce fichier contient des adresses de clients&nbsp;: ne l&apos;envoyez à personne. Les photos sont sur le serveur, Hugo les copie à part.</p>
        </section>
      </div>
    </div>
  );
}
