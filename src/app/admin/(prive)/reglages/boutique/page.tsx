import type { Metadata } from "next";
import { garderBoutique } from "@/actions/gestion/reglages";
import { lireReglages } from "@/metier/reglages";
import { exigerAdmin } from "@/securite/session";
import { Bascule, Champ, Reglage } from "@/ui/gestion/Reglage";
import { Tete } from "@/ui/gestion/Tete";
import { REGLAGES } from "../retour";

export const metadata: Metadata = { title: "Ouverture et vacances" };

export default async function ReglerBoutique() {
  await exigerAdmin();
  const { boutique: b } = lireReglages();
  return (
    <div className="g-page">
      <Tete titre="Ouverture et vacances" retour={REGLAGES} />
      <Reglage action={garderBoutique}>
        <section className="g-bloc pomme">
          <Bascule nom="ouverte" mot="La boutique est ouverte" aide="Fermée, on peut encore regarder les colliers, mais plus commander." defaut={b.ouverte} />
        </section>
        <section className="g-bloc">
          <Bascule nom="vacances" mot="Je suis en vacances" aide="On peut commander, mais tout le monde voit que ça partira plus tard." defaut={b.vacances}>
            <Champ nom="vacancesMessage" libelle="Ce que les clients liront" long defaut={b.vacancesMessage} maxLength={300} />
          </Bascule>
        </section>
        <section className="g-bloc">
          <div style={{ maxWidth: 260 }}>
            <Champ nom="delaiJours" libelle="Postée en combien de jours&nbsp;?" defaut={String(b.delaiJours)} unite="jours" inputMode="numeric" aide="Jours ouvrables, annoncés aux clients." />
          </div>
          <Champ nom="annonce" libelle="Un mot tout en haut du site" facultatif defaut={b.annonce} maxLength={140} placeholder="Commandez avant le 18 pour l’avoir à Noël" />
        </section>
      </Reglage>
    </div>
  );
}
