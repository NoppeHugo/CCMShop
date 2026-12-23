import type { Metadata } from "next";
import Link from "next/link";
import { lireReglages } from "@/metier/reglages";
import { sendcloudBranche } from "@/services/envois";

export const metadata: Metadata = { title: "Vie privée" };

export default function Confidentialite() {
  const { entreprise: e } = lireReglages();
  return (
    <div className="contenu etroit page prose">
      <h1>Vie privée</h1>
      <p>
        Pas de publicité, pas de pistage, pas de statistiques vendues à qui que ce soit. Ce site ne pose aucun cookie quand vous le visitez&nbsp;: c’est pour ça qu’il n’y a pas de bandeau. Votre panier est gardé dans votre propre navigateur, et nulle part ailleurs tant que vous ne commandez pas.
      </p>

      <h2>Ce qu’on garde, et pourquoi</h2>
      <ul>
        <li>
          <strong>Quand vous commandez&nbsp;:</strong> nom, adresse, mail, contenu de la commande, mot du cadeau, et votre téléphone si vous le donnez. Il n’est obligatoire qu’en point relais, où le transporteur le demande. On en a besoin pour préparer, envoyer et facturer (exécution du contrat). Les factures se gardent aussi longtemps que la loi fiscale le demande, jusqu’à dix ans.
        </li>
        <li>
          <strong>Après une commande&nbsp;:</strong> un seul mail de remerciement, avec un lien pour ne plus en recevoir (intérêt légitime). Vous pouvez le refuser avant même qu’il parte, depuis votre mail de confirmation.
        </li>
        <li>
          <strong>Quand vous vous inscrivez aux nouvelles&nbsp;:</strong> votre adresse mail, jusqu’à ce que vous vous désinscriviez (votre accord). Un lien de désinscription figure dans chaque mail.
        </li>
        <li>
          <strong>Quand vous notez un pense-bête cadeau&nbsp;:</strong> votre mail, le prénom de la personne et la date, jusqu’à ce que vous l’effaciez (votre accord).
        </li>
        <li>
          <strong>Quand vous écrivez&nbsp;:</strong> votre message, le temps d’y répondre et de suivre la question.
        </li>
        <li>
          <strong>Quand vous scannez une carte&nbsp;:</strong> on compte un passage de plus, sans savoir qui vous êtes.
        </li>
        <li>
          <strong>Quand vous composez un collier&nbsp;:</strong> la recette du collier, sans votre nom. Les essais jamais commandés s’effacent après trois mois.
        </li>
      </ul>

      <h2>Qui d’autre les voit</h2>
      <ul>
        <li>
          <strong>Stripe</strong>, qui encaisse le paiement. Il reçoit votre mail et les données de votre carte, que nous ne voyons jamais.
        </li>
        <li>
          <strong>Le transporteur</strong>
          {sendcloudBranche() && ", par l’intermédiaire de Sendcloud"}, qui reçoit l’adresse, le mail et le téléphone pour livrer.
        </li>
        <li>
          <strong>Nos prestataires techniques</strong>, qui hébergent le site et acheminent les mails.
        </li>
      </ul>
      <p>Personne d’autre. Vos données ne sont ni vendues ni prêtées.</p>

      <h2>Vos droits</h2>
      <p>
        Vous pouvez demander à voir vos données, à les corriger, à les effacer, à les recevoir, ou vous opposer à leur usage. {e.email ? <>Écrivez à {e.email}</> : <Link href="/contact">Écrivez-nous</Link>}, on répond dans le mois. Si la réponse ne vous convient pas, vous pouvez vous adresser à l’Autorité de protection des données, à Bruxelles&nbsp;: <a href="https://www.autoriteprotectiondonnees.be" rel="noopener noreferrer" target="_blank">autoriteprotectiondonnees.be</a>.
      </p>
      <p>
        Responsable des données&nbsp;: {e.nom}, {e.gerante}, {[e.rue, `${e.codePostal} ${e.ville}`].filter(Boolean).join(", ")}.
      </p>
    </div>
  );
}
