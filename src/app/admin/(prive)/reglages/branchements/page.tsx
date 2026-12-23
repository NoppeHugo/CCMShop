import type { Metadata } from "next";
import Link from "next/link";
import { essayerLesMails, essayerNotification, essayerSendcloud, renvoyerLesMails } from "@/actions/gestion/branchements";
import { garderAlertes } from "@/actions/gestion/reglages";
import { lireReglages } from "@/metier/reglages";
import { dateHeure, ilYa, pluriel } from "@/outils/format";
import { lienAbsolu } from "@/outils/site";
import { exigerAdmin } from "@/securite/session";
import { mailsBloques, smtpRegle } from "@/services/courriels/file";
import { sendcloudBranche } from "@/services/envois";
import { appareilsAbonnes } from "@/services/notifications";
import { dernierAvis, modeDemonstration, stripeBranche, stripeEnTest } from "@/services/paiement";
import { Bouton } from "@/ui/gestion/Bouton";
import { Bascule, Champ, Reglage } from "@/ui/gestion/Reglage";
import { Tete } from "@/ui/gestion/Tete";
import { REGLAGES } from "../retour";
import s from "../reglages.module.css";

export const metadata: Metadata = { title: "Branchements" };

type Etat = "oui" | "essai" | "non";
const ETATS: Record<Etat, [mot: string, classe: string]> = { oui: ["Branché", "pastille verte"], essai: ["En essai", "pastille"], non: ["Pas branché", "pastille blanche"] };

const Branche = ({ titre, etat, children }: { titre: string; etat: Etat; children: React.ReactNode }) => (
  <section className={`g-bloc ${s.branche}`}>
    <header>
      <h2>{titre}</h2>
      <span className={ETATS[etat][1]}>{ETATS[etat][0]}</span>
    </header>
    {children}
  </section>
);

/** Pour Hugo surtout : ce qui est branché, ce qui ne l'est pas, et un bouton d'essai pour chacun. */
export default async function Branchements() {
  await exigerAdmin();
  const { alertes, entreprise } = lireReglages();
  const bloques = smtpRegle() ? mailsBloques() : [];
  const avis = dernierAvis();
  const appareils = appareilsAbonnes().length;
  return (
    <div className="g-page">
      <Tete titre="Branchements" retour={REGLAGES} sous="C’est le coin de Hugo. Les clés s’écrivent dans le fichier .env du serveur, jamais ici." />
      <Reglage action={garderAlertes} mot="Enregistrer les alertes">
        <Branche titre="Paiements" etat={stripeBranche() ? (stripeEnTest() ? "essai" : "oui") : modeDemonstration() ? "essai" : "non"}>
          {stripeBranche() ? (
            <>
              <p>{stripeEnTest() ? "Stripe est en mode test\u00a0: aucun argent ne bouge. Pour ouvrir, remplacez la clé sk_test_ par la clé sk_live_, et le secret des avis par celui du mode réel." : "Stripe encaisse pour de vrai."}</p>
              <p className="discret">
                {avis ? `Stripe a donné des nouvelles ${ilYa(avis)}.` : "Stripe n’a encore jamais prévenu la boutique d’un paiement."} Son adresse d’avis&nbsp;: <code>{lienAbsolu("/api/stripe")}</code>
              </p>
            </>
          ) : (
            <p>
              {modeDemonstration() ? "Les paiements sont imités, pour visiter la boutique. " : "Personne ne peut payer. "}
              Il manque <code>STRIPE_CLE_SECRETE</code> et <code>STRIPE_SECRET_WEBHOOK</code>.
            </p>
          )}
        </Branche>

        <Branche titre="Mails" etat={smtpRegle() ? "oui" : "non"}>
          {smtpRegle() ? (
            <>
              <p>Les mails partent au nom de {entreprise.nom}.</p>
              <Bouton action={essayerLesMails} className="bouton petit clair" icone="enveloppe">
                M’envoyer un mail d’essai
              </Bouton>
            </>
          ) : (
            <p>
              Personne ne reçoit de confirmation. Il manque <code>SMTP_HOTE</code>, <code>SMTP_UTILISATEUR</code> et <code>SMTP_MOT_DE_PASSE</code>.
            </p>
          )}
          {bloques.length > 0 && (
            <div className="avis alerte">
              <p>
                <strong>{pluriel(bloques.length, "mail n’est pas parti", "mails ne sont pas partis")}</strong>
              </p>
              <ul className={s.bloques}>
                {bloques.slice(0, 6).map((c) => (
                  <li key={c.id}>
                    {c.sujet}, à {c.destinataire}
                    <span className="discret">
                      {dateHeure(c.creeLe)}. {c.erreur}
                    </span>
                  </li>
                ))}
              </ul>
              <Bouton action={renvoyerLesMails} className="bouton petit" icone="repeter">
                Les renvoyer maintenant
              </Bouton>
            </div>
          )}
        </Branche>

        <Branche titre="Notifications" etat={appareils > 0 ? "oui" : "non"}>
          <p>
            {appareils > 0 ? `${pluriel(appareils, "appareil sonne", "appareils sonnent")} à chaque commande. ` : "Aucun téléphone n’est relié. "}
            <Link href="/admin/telephone">Relier ce téléphone</Link>
          </p>
          {appareils > 0 && (
            <Bouton action={essayerNotification} className="bouton petit clair" icone="cloche">
              Faire sonner les miens
            </Bouton>
          )}
        </Branche>

        <Branche titre="Sendcloud" etat={sendcloudBranche() ? "oui" : "non"}>
          {sendcloudBranche() ? (
            <>
              <p>
                Les étiquettes s’impriment depuis chaque commande. Les transporteurs se choisissent dans <Link href="/admin/reglages/livraison">Livraison</Link>.
              </p>
              <p className="discret">
                Adresse à donner à Sendcloud pour le suivi&nbsp;: <code>{lienAbsolu("/api/sendcloud")}</code>
              </p>
              <Bouton action={essayerSendcloud} className="bouton petit clair" icone="camion">
                Vérifier que Sendcloud répond
              </Bouton>
            </>
          ) : (
            <p>
              On peut déjà expédier à la main, en recopiant le numéro de suivi. Pour les étiquettes et les points relais, il manque <code>SENDCLOUD_CLE_PUBLIQUE</code> et <code>SENDCLOUD_CLE_SECRETE</code>.
            </p>
          )}
        </Branche>

        <section className="g-bloc">
          <h2>Qui est prévenu</h2>
          <Champ nom="copie" libelle="Envoyer aussi les mails de commande à" facultatif defaut={alertes.copie} inputMode="email" autoCapitalize="none" placeholder="une@adresse.be, une@autre.be" aide="En plus des personnes qui ont un accès." />
          <Bascule nom="stockBas" mot="Prévenir quand un stock devient bas" defaut={alertes.stockBas} />
        </section>
      </Reglage>
    </div>
  );
}
