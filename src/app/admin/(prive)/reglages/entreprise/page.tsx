import type { Metadata } from "next";
import { garderEntreprise } from "@/actions/gestion/reglages";
import { lireReglages } from "@/metier/reglages";
import { exigerAdmin } from "@/securite/session";
import { Champ, Reglage } from "@/ui/gestion/Reglage";
import { Tete } from "@/ui/gestion/Tete";
import { REGLAGES } from "../retour";

export const metadata: Metadata = { title: "Vos coordonnées" };

export default async function ReglerEntreprise() {
  await exigerAdmin();
  const { entreprise: e } = lireReglages();
  return (
    <div className="g-page">
      <Tete titre="Vos coordonnées" retour={REGLAGES} sous="La loi demande de les afficher sur le site et sur les factures." />
      <Reglage action={garderEntreprise}>
        <section className="g-bloc">
          <Champ nom="nom" libelle="Le nom de la boutique" defaut={e.nom} />
          <Champ nom="gerante" libelle="Votre nom" defaut={e.gerante} autoComplete="name" />
          <Champ nom="bce" libelle="Numéro d'entreprise" defaut={e.bce} inputMode="numeric" placeholder="0123.456.749" aide="Dix chiffres. C'est aussi votre numéro de TVA, sans le BE." />
        </section>
        <section className="g-bloc">
          <Champ nom="rue" libelle="Rue et numéro" defaut={e.rue} autoComplete="street-address" aide="Les colis renvoyés arrivent à cette adresse." />
          <div className="rangee ville">
            <Champ nom="codePostal" libelle="Code postal" defaut={e.codePostal} inputMode="numeric" autoComplete="postal-code" />
            <Champ nom="ville" libelle="Ville" defaut={e.ville} autoComplete="address-level2" />
          </div>
        </section>
        <section className="g-bloc">
          <Champ nom="email" libelle="Mail pour les clients" type="email" defaut={e.email} inputMode="email" autoCapitalize="none" autoComplete="email" aide="Il s'affiche sur le site. Les réponses des clients y arrivent." />
          <Champ nom="telephone" libelle="Téléphone" facultatif type="tel" defaut={e.telephone} inputMode="tel" autoComplete="tel" />
          <Champ nom="facebook" libelle="Page Facebook" facultatif defaut={e.facebook} inputMode="url" autoCapitalize="none" />
          <Champ nom="instagram" libelle="Instagram" facultatif defaut={e.instagram} inputMode="url" autoCapitalize="none" placeholder="@collierscolliers" />
        </section>
      </Reglage>
    </div>
  );
}
