import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { changerMonMotDePasse, deconnecterAppareil, retirerAcces } from "@/actions/gestion/acces";
import { bd, t } from "@/db";
import { ilYa } from "@/outils/format";
import { listerComptes } from "@/securite/comptes";
import { utilisateurConnecte, exigerAdmin } from "@/securite/session";
import { Bouton } from "@/ui/gestion/Bouton";
import { Deconnexion } from "@/ui/gestion/Deconnexion";
import { Inviter } from "@/ui/gestion/Inviter";
import { Tete } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";
import { REGLAGES } from "../retour";

export const metadata: Metadata = { title: "Qui a accès" };

export default async function PageAcces() {
  const u = await exigerAdmin();
  const ici = (await utilisateurConnecte())?.sessionId;
  const comptes = listerComptes();
  const sessions = bd().select().from(t.sessions).where(eq(t.sessions.utilisateurId, u.id)).orderBy(desc(t.sessions.vueLe)).all();
  return (
    <div className="g-page">
      <Tete titre="Qui a accès" retour={REGLAGES} sous="Chacun entre avec sa propre adresse et son propre mot de passe." />
      <div className="g-pile">
        <ul className="g-liste">
          {comptes.map((c) => (
            <li key={c.id} className="g-rang">
              <Icone nom="cle" taille={26} />
              <span>
                <strong>
                  {c.nom}
                  {c.id === u.id && " (vous)"}
                </strong>
                <span className="discret">
                  {c.email}
                  {c.invite && ", pas encore venu"}
                </span>
              </span>
              {c.id !== u.id && (
                <Bouton action={retirerAcces.bind(null, c.id)} className="lien-simple" question={`Retirer l'accès de ${c.nom}\u00a0?`} oui="Retirer">
                  Retirer
                </Bouton>
              )}
            </li>
          ))}
        </ul>
        <Inviter />
        <section className="g-pile serree" aria-labelledby="appareils">
          <h2 id="appareils">Vos appareils</h2>
          <ul className="g-liste">
            {sessions.map((x) => (
              <li key={x.id} className="g-rang">
                <Icone nom="telephone" taille={26} />
                <span>
                  <strong>{x.appareil || "Appareil"}</strong>
                  <span className="discret">{x.id === ici ? "Celui-ci" : `Vu ${ilYa(x.vueLe)}`}</span>
                </span>
                {x.id !== ici && (
                  <Bouton action={deconnecterAppareil.bind(null, x.id)} className="lien-simple">
                    Déconnecter
                  </Bouton>
                )}
              </li>
            ))}
          </ul>
          <div className="g-boutons">
            <Bouton action={changerMonMotDePasse} className="bouton petit clair" icone="cle">
              Changer mon mot de passe
            </Bouton>
            <Deconnexion />
          </div>
        </section>
      </div>
    </div>
  );
}
