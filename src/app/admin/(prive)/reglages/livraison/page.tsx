import type { Metadata } from "next";
import { garderLivraison } from "@/actions/gestion/reglages";
import { lireReglages, PAYS } from "@/metier/reglages";
import { NOMS_PAYS, prix } from "@/outils/format";
import { exigerAdmin } from "@/securite/session";
import { EnvoiRefuse, optionsEnvoi, sendcloudBranche, type OptionEnvoi } from "@/services/envois";
import { Bascule, Champ, Menu, Reglage } from "@/ui/gestion/Reglage";
import { Tete } from "@/ui/gestion/Tete";
import { REGLAGES } from "../retour";

export const metadata: Metadata = { title: "Livraison" };

const ecrire = (cents: number) => (cents / 100).toFixed(cents % 100 ? 2 : 0).replace(".", ",");

type Options = { liste: OptionEnvoi[]; souci: string };

/** Ce que Sendcloud propose, pays par pays. S'il ne répond pas, la page s'ouvre quand même. */
const demander = async (pays: (typeof PAYS)[number]): Promise<Options> =>
  optionsEnvoi(pays).then(
    (liste) => ({ liste, souci: liste.length === 0 ? "Sendcloud ne propose rien vers ce pays. Activez un transporteur chez eux." : "" }),
    (e) => ({ liste: [], souci: e instanceof EnvoiRefuse ? e.message : "Sendcloud ne répond pas." }),
  );

export default async function ReglerLivraison() {
  await exigerAdmin();
  const { livraison: l } = lireReglages();
  const branche = sendcloudBranche();
  const zones = await Promise.all(
    PAYS.map(async (pays) => {
      const z = l.zones.find((x) => x.pays === pays) ?? { pays, actif: false, domicileCents: 990, relaisCents: 690, offerteDesCents: 9000, optionDomicile: "", optionRelais: "" };
      return { ...z, options: branche && z.actif ? await demander(pays) : null };
    }),
  );
  return (
    <div className="g-page">
      <Tete titre="Livraison" retour={REGLAGES} sous="Ce que le client paie pour recevoir son colis, TVA comprise." />
      <Reglage action={garderLivraison}>
        {zones.map((z) => (
          <section key={z.pays} className="g-bloc">
            <Bascule nom={`actif-${z.pays}`} mot={NOMS_PAYS[z.pays]!} defaut={z.actif}>
              <div className="rangee deux">
                <Champ nom={`domicile-${z.pays}`} libelle="À la maison" defaut={ecrire(z.domicileCents)} unite="€" inputMode="decimal" />
                <Champ nom={`offerte-${z.pays}`} libelle="Offerte à partir de" facultatif defaut={z.offerteDesCents ? ecrire(z.offerteDesCents) : ""} unite="€" inputMode="decimal" />
              </div>
              {z.options && (
                <>
                  {z.options.souci ? <p className="avis alerte">{z.options.souci}</p> : <p className="discret">À côté de chaque transporteur, ce que l’envoi vous coûte chez Sendcloud.</p>}
                  <Choisir nom={`optionDomicile-${z.pays}`} libelle="Transporteur, à la maison" mode="domicile" choisi={z.optionDomicile} options={z.options.liste} rien="Je choisirai à chaque colis" />
                  <div className="rangee deux">
                    <Choisir nom={`optionRelais-${z.pays}`} libelle="Point relais" mode="relais" choisi={z.optionRelais} options={z.options.liste} rien="Ne pas proposer" />
                    <Champ nom={`relais-${z.pays}`} libelle="Prix en point relais" defaut={ecrire(z.relaisCents)} unite="€" inputMode="decimal" />
                  </div>
                </>
              )}
            </Bascule>
          </section>
        ))}
        {!branche && <p className="discret">Les points relais et les étiquettes à imprimer apparaîtront ici dès que Sendcloud sera branché.</p>}
        <section className="g-bloc">
          <Bascule nom="retrait" mot="Venir chercher à l’atelier" aide="Gratuit pour le client." defaut={l.retrait}>
            <Champ nom="retraitTexte" libelle="Où et quand" long defaut={l.retraitTexte} maxLength={300} />
          </Bascule>
        </section>
        <section className="g-bloc">
          <div style={{ maxWidth: 260 }}>
            <Champ nom="emballageGrammes" libelle="Poids d’un emballage vide" defaut={String(l.emballageGrammes)} unite="g" inputMode="numeric" aide="Boîte, papier et enveloppe. Il s’ajoute au poids des bijoux." />
          </div>
        </section>
      </Reglage>
    </div>
  );
}

function Choisir({ nom, libelle, mode, choisi, options, rien }: { nom: string; libelle: string; mode: OptionEnvoi["mode"]; choisi: string; options: OptionEnvoi[]; rien: string }) {
  const liste = options.filter((o) => o.mode === mode);
  return (
    <Menu nom={nom} libelle={libelle} defaut={choisi}>
      <option value="">{rien}</option>
      {choisi && !liste.some((o) => o.code === choisi) && <option value={choisi}>{choisi} (indisponible en ce moment)</option>}
      {liste.map((o) => (
        <option key={o.code} value={o.code}>
          {o.nom.toLowerCase().startsWith(o.transporteur.toLowerCase()) ? o.nom : `${o.transporteur}, ${o.nom}`}
          {o.prixCents !== null && `, ${prix(o.prixCents)}`}
        </option>
      ))}
    </Menu>
  );
}
