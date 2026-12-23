import type { Metadata } from "next";
import Link from "next/link";
import { lireReglages } from "@/metier/reglages";
import { enumerer, NOMS_PAYS, pluriel } from "@/outils/format";

export const metadata: Metadata = { title: "Conditions de vente" };

export default function Conditions() {
  const r = lireReglages();
  const e = r.entreprise;
  const adresse = [e.rue, `${e.codePostal} ${e.ville}`, "Belgique"].filter(Boolean).join(", ");
  const pays = enumerer(r.livraison.zones.filter((z) => z.actif).map((z) => NOMS_PAYS[z.pays]!));
  return (
    <div className="contenu etroit page prose">
      <h1>Conditions de vente</h1>
      <p>Elles s&apos;appliquent à toute commande passée sur ce site par un particulier. On a essayé de les écrire simplement.</p>

      <h2>1. Qui vend</h2>
      <p>
        {e.nom}, {e.gerante}, {adresse}.{e.bce && <> Numéro d&apos;entreprise et de TVA&nbsp;: BE {e.bce}.</>}
        {e.email && <> Mail&nbsp;: {e.email}.</>}
        {e.telephone && <> Téléphone&nbsp;: {e.telephone}.</>}
      </p>

      <h2>2. Les bijoux</h2>
      <p>
        Chaque collier est monté à la main. De petites différences de couleur, de taille ou de place d&apos;une perle à l&apos;autre sont normales, et les photos ou la 3D ne rendent pas toujours la couleur exacte. Les perles sont petites&nbsp;: ces bijoux ne sont pas des jouets et ne conviennent pas aux enfants de moins de trois ans.
      </p>

      <h2>3. Les prix</h2>
      <p>
        Les prix sont en euros, toutes taxes comprises{r.tva.taux > 0 && <> (TVA de {r.tva.taux / 100} %)</>}. Les frais de livraison s&apos;affichent dans le panier, avant de payer. Le prix qui compte est celui affiché au moment de la commande.
      </p>

      <h2>4. La commande</h2>
      <p>
        Vous choisissez vos articles, vous vérifiez votre panier, vous remplissez vos coordonnées puis vous touchez «&nbsp;Commander et payer&nbsp;». Ce bouton vous engage à payer. La vente est conclue quand le paiement est accepté, et vous recevez aussitôt une confirmation et une facture par mail. Si une pièce manque malgré tout, on vous prévient et on vous rembourse sans attendre.
      </p>

      <h2>5. Le paiement</h2>
      <p>Il se fait en une fois, en ligne, par Bancontact ou par carte, sur la page sécurisée de Stripe. Ce site ne voit jamais votre numéro de carte.</p>

      <h2>6. La livraison</h2>
      <p>
        {pays && <>Nous livrons dans ces pays&nbsp;: {pays}. </>}
        {r.livraison.retrait && <>Vous pouvez aussi venir chercher votre commande à l&apos;atelier. </>}
        Une commande est postée sous {pluriel(Math.max(1, r.boutique.delaiJours), "jour ouvrable", "jours ouvrables")} environ, et au plus tard trente jours après l&apos;achat. Le risque de perte ou de casse passe chez vous quand vous recevez le colis, pas avant. Si le colis n&apos;arrive pas ou arrive abîmé, écrivez-nous&nbsp;: c&apos;est à nous de régler le problème.
      </p>

      <h2>7. Changer d&apos;avis</h2>
      <p>
        Vous avez quatorze jours pour vous rétracter, sans donner de raison et sans pénalité. Le délai commence le lendemain du jour où vous, ou la personne que vous avez désignée, recevez le dernier article de la commande. Pour cela, utilisez <Link href="/retractation">le formulaire de rétractation en ligne</Link>, ou dites-le nous clairement par mail ou par courrier. Un message envoyé avant la fin du délai suffit.
      </p>
      <p>
        Renvoyez ensuite les bijoux dans les quatorze jours, à l&apos;adresse de l&apos;atelier. Les frais de renvoi sont à votre charge. Nous vous remboursons tout ce que vous avez payé, y compris la livraison normale à l&apos;aller, au plus tard quatorze jours après votre message, par le même moyen de paiement. Nous pouvons attendre d&apos;avoir reçu les bijoux, ou la preuve de leur envoi. Un bijou abîmé ou porté plus que pour l&apos;essayer peut être remboursé en partie seulement.
      </p>
      {!r.creation.retractable && (
        <p>
          Un collier que vous avez composé vous-même est fabriqué selon vos choix et nettement personnalisé. Le droit de rétractation ne s&apos;y applique pas (article VI.53, 3°, du Code de droit économique).
        </p>
      )}

      <h2>8. La garantie</h2>
      <p>
        Tous les bijoux sont couverts par la garantie légale de conformité&nbsp;: deux ans à partir de la livraison. En cas de défaut, écrivez-nous avec une photo. Nous réparons, nous remplaçons ou, si ce n&apos;est pas possible, nous remboursons, sans frais pour vous. La garantie ne couvre pas l&apos;usure normale, les chocs, l&apos;eau, les produits ou un fil tiré trop fort.
      </p>

      <h2>9. Les codes de réduction</h2>
      <p>Un code s&apos;utilise une fois par personne, sauf mention contraire, jusqu&apos;à la date écrite sur la carte. Un seul code par commande. Il ne s&apos;échange pas contre de l&apos;argent.</p>

      <h2>10. Une plainte, un désaccord</h2>
      <p>
        Écrivez-nous d&apos;abord, on trouve presque toujours une solution. Sinon, le Service de médiation pour le consommateur vous aide gratuitement&nbsp;: <a href="https://mediationconsommateur.be" rel="noopener noreferrer" target="_blank">mediationconsommateur.be</a>, boulevard du Roi Albert II 8, boîte 1, 1000 Bruxelles. Le droit belge s&apos;applique. Si vous habitez un autre pays de l&apos;Union européenne, vous gardez la protection des règles impératives de votre pays.
      </p>
    </div>
  );
}
