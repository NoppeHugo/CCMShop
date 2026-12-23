import type { Metadata } from "next";
import Link from "next/link";
import { atelierOuvert } from "@/metier/creations";
import { lireReglages } from "@/metier/reglages";
import { NOMS_PAYS, pluriel, prix } from "@/outils/format";
import { modesPossibles } from "@/services/envois";
import s from "./questions.module.css";

export const metadata: Metadata = { title: "Livraison et questions", description: "Délais, tarifs de livraison, retours, cadeaux\u00a0: les réponses." };

export default function Questions() {
  const r = lireReglages();
  const zones = r.livraison.zones.filter((z) => z.actif);
  const relais = zones.some((z) => modesPossibles(z.pays).includes("relais"));
  const composer = atelierOuvert();
  return (
    <div className="contenu etroit page">
      <h1>Livraison et questions</h1>

      <section className={s.tarifs} aria-labelledby="tarifs">
        <h2 id="tarifs">Ce que coûte l’envoi</h2>
        <div className={s.tableau}>
          <table>
            <thead>
              <tr>
                <th scope="col">Pays</th>
                <th scope="col">À domicile</th>
                {relais && <th scope="col">Point relais</th>}
                <th scope="col">Offert dès</th>
              </tr>
            </thead>
            <tbody>
              {zones.map((z) => (
                <tr key={z.pays}>
                  <th scope="row">{NOMS_PAYS[z.pays]}</th>
                  <td>{prix(z.domicileCents)}</td>
                  {relais && <td>{modesPossibles(z.pays).includes("relais") ? prix(z.relaisCents) : "Non"}</td>}
                  <td>{z.offerteDesCents > 0 ? prix(z.offerteDesCents) : "Jamais"}</td>
                </tr>
              ))}
              {r.livraison.retrait && (
                <tr>
                  <th scope="row">À l’atelier</th>
                  <td colSpan={relais ? 3 : 2}>Gratuit. {r.livraison.retraitTexte}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className={s.questions}>
        <Question titre="Quand est-ce que je le reçois&nbsp;?">
          <p>
            {r.boutique.vacances
              ? r.boutique.vacancesMessage
              : `Votre commande est emballée et postée sous ${pluriel(Math.max(1, r.boutique.delaiJours), "jour ouvrable", "jours ouvrables")}. Comptez ensuite un à trois jours pour la Belgique, un peu plus pour les autres pays. Vous recevez un mail avec le suivi dès que le colis part.`}
          </p>
        </Question>
        <Question titre="Mon adresse est fausse, ou aucun mail n’est arrivé">
          <p>
            <Link href="/contact?sujet=Corriger%20ma%20commande">Écrivez vite à Sylvie</Link>, avec votre nom et la date de la commande. Tant que le colis n’est pas étiqueté, elle corrige l’adresse. Et si c’est votre mail qui était mal écrit, la confirmation et la facture repartent aussitôt au bon endroit.
          </p>
        </Question>
        {composer && (
          <Question titre="Et si je compose mon collier moi-même&nbsp;?">
            <p>
              Sylvie reçoit votre recette perle par perle et l’enfile telle quelle. Les délais sont les mêmes. Si une perle a une petite particularité, elle vous écrit avant de couper le fil.
            </p>
            <p>
              <Link href="/composer">Composer un collier</Link>
            </p>
          </Question>
        )}
        <Question titre="C’est un cadeau. Comment faire&nbsp;?">
          <p>
            Dans le panier, cochez l’emballage et écrivez votre mot&nbsp;: Sylvie le recopie à la main. Vous pouvez aussi faire envoyer le colis directement chez la personne. La facture arrive par mail, chez vous. <Link href="/cadeaux">Tout sur les cadeaux</Link>.
          </p>
        </Question>
        <Question titre="J’ai une carte avec un code. Où est-ce que je le mets&nbsp;?">
          <p>Scannez le QR code de la carte&nbsp;: le code se range tout seul dans votre panier. Sinon, tapez-le dans le panier, juste au-dessus du total.</p>
        </Question>
        <Question titre="Il ne me plaît pas. Je peux le rendre&nbsp;?">
          <p>
            Oui, dans les 14 jours après la réception, sans devoir dire pourquoi. <Link href="/retractation">Remplissez ce formulaire</Link>, renvoyez le bijou bien protégé, et Sylvie vous rembourse, livraison de départ comprise. Le timbre du retour est à votre charge.
            {composer && !r.creation.retractable && " Un collier que vous avez composé vous-même est fait rien que pour vous\u00a0: celui-là ne peut pas être rendu."}
          </p>
        </Question>
        <Question titre="Il s’est cassé&nbsp;!">
          <p>
            Ça arrive, surtout avec les petits qui tirent dessus. <Link href="/contact?sujet=Un%20collier%20%C3%A0%20r%C3%A9parer">Écrivez à Sylvie</Link>, avec une photo si possible. Un défaut de fabrication est réparé ou remplacé sans frais&nbsp;: la garantie légale est de deux ans.
          </p>
        </Question>
        <Question titre="Comment en prendre soin&nbsp;?">
          <p>Enlevez-le pour la douche, la piscine et la nuit. Parfum et crème d’abord, collier ensuite. Un chiffon doux suffit pour le nettoyer.</p>
        </Question>
        <Question titre="Comment est-ce que je paie&nbsp;?">
          <p>Avec Bancontact ou votre carte, sur la page sécurisée de Stripe. Votre numéro de carte ne passe jamais par ce site.</p>
        </Question>
      </div>

      <p className={s.autre}>
        Une autre question&nbsp;? <Link href="/contact">Demandez à Sylvie</Link>.
      </p>
    </div>
  );
}

const Question = ({ titre, children }: { titre: string; children: React.ReactNode }) => (
  <details>
    <summary>
      {titre}
      <span className={s.perle} aria-hidden="true" />
    </summary>
    <div className="prose">{children}</div>
  </details>
);
