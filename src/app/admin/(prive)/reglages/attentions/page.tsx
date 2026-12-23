import type { Metadata } from "next";
import Link from "next/link";
import { garderAttentions } from "@/actions/gestion/reglages";
import { etatCampagne, toutesLesCampagnes } from "@/metier/campagnes";
import { lireReglages } from "@/metier/reglages";
import { decrireRemise } from "@/outils/offre";
import { exigerAdmin } from "@/securite/session";
import { Bascule, Champ, Menu, Reglage } from "@/ui/gestion/Reglage";
import { Tete } from "@/ui/gestion/Tete";
import { REGLAGES } from "../retour";

export const metadata: Metadata = { title: "Petites attentions" };

export default async function ReglerAttentions() {
  await exigerAdmin();
  const { cadeau, marketing: m } = lireReglages();
  const cartes = toutesLesCampagnes().filter((c) => etatCampagne(c) === "active" || c.id === m.merciCampagneId);
  return (
    <div className="g-page">
      <Tete titre="Petites attentions" retour={REGLAGES} sous="Ce qui donne envie de revenir, sans que vous ayez à y penser." />
      <Reglage action={garderAttentions}>
        <section className="g-bloc">
          <Bascule nom="cadeau" mot="Proposer l'emballage cadeau" aide="Avec un mot que vous recopiez à la main." defaut={cadeau.actif}>
            <div style={{ maxWidth: 200 }}>
              <Champ nom="cadeauPrix" libelle="Son prix" defaut={(cadeau.prixCents / 100).toFixed(cadeau.prixCents % 100 ? 2 : 0).replace(".", ",")} unite="€" inputMode="decimal" />
            </div>
          </Bascule>
        </section>
        <section className="g-bloc">
          <Bascule nom="merciActif" mot="Remercier après la livraison" aide="Un petit mail part tout seul&nbsp;: «&nbsp;Il vous va bien&nbsp;?&nbsp;»" defaut={m.merciActif}>
            <div style={{ maxWidth: 260 }}>
              <Champ nom="merciJours" libelle="Combien de jours après&nbsp;?" defaut={String(m.merciJours)} unite="jours" inputMode="numeric" />
            </div>
            <Menu nom="merciCampagneId" libelle="Avec une réduction&nbsp;?" defaut={String(m.merciCampagneId ?? "")}>
              <option value="">Non, juste le mot</option>
              {cartes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}&nbsp;: {decrireRemise(c)}
                </option>
              ))}
            </Menu>
            <p className="discret">
              Les réductions se préparent dans <Link href="/admin/cartes">Cartes et codes</Link>.
            </p>
          </Bascule>
        </section>
        <section className="g-bloc">
          <Bascule nom="rappelsActifs" mot="Le pense-bête des cadeaux" aide="Les gens notent un anniversaire sur le site. Deux semaines avant, un mail le leur rappelle, avec vos colliers." defaut={m.rappelsActifs} />
        </section>
      </Reglage>
    </div>
  );
}
