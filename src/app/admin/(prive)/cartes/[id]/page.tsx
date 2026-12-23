import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { effacerCarte } from "@/actions/gestion/cartes";
import { bilans, campagneParId, etatCampagne } from "@/metier/campagnes";
import { lireReglages } from "@/metier/reglages";
import { dateLongue, prix } from "@/outils/format";
import { nomDomaine } from "@/outils/site";
import { exigerAdmin } from "@/securite/session";
import { aMontrer, qrSvg } from "@/services/documents/cartes";
import { Bouton } from "@/ui/gestion/Bouton";
import { CarteVisite } from "@/ui/gestion/CarteVisite";
import { Papier } from "@/ui/gestion/Papier";
import { QrPleinEcran } from "@/ui/gestion/QrPleinEcran";
import { ReglagesCarte } from "@/ui/gestion/ReglagesCarte";
import { Tete } from "@/ui/gestion/Tete";
import { Icone, type NomIcone } from "@/ui/icones";
import s from "../cartes.module.css";
import { bientotFinie, ETATS, OU } from "../outils";

export async function generateMetadata({ params }: PageProps<"/admin/cartes/[id]">): Promise<Metadata> {
  await exigerAdmin();
  return { title: campagneParId(Number((await params).id))?.nom ?? "Carte" };
}

const A_IMPRIMER: { cle: string; icone: NomIcone; titre: string; aide: string }[] = [
  { cle: "feuille", icone: "imprimante", titre: "Imprimer chez vous", aide: "Dix cartes par feuille A4. Recto verso, à 100\u00a0%, puis on coupe sur les traits." },
  { cle: "imprimeur", icone: "enveloppe", titre: "Envoyer à un imprimeur", aide: "85 × 55\u00a0mm, avec 3\u00a0mm de bord à couper. Demandez un papier épais et mat." },
  { cle: "affichette", icone: "drapeau", titre: "Une affichette pour l'étal", aide: "Une feuille A4 à glisser dans un cadre, pour ceux qui passent sans acheter." },
  { cle: "qr", icone: "qr", titre: "Le QR code seul", aide: "Une image, pour Facebook ou une affiche faite ailleurs." },
];

export default async function PageCarte({ params }: PageProps<"/admin/cartes/[id]">) {
  await exigerAdmin();
  const c = campagneParId(Number((await params).id));
  if (!c) notFound();
  const etat = etatCampagne(c);
  const b = bilans().get(c.id) ?? { visites: 0, commandes: 0, ventesCents: 0 };
  const { merciActif, merciCampagneId } = lireReglages().marketing;
  return (
    <div className="g-page">
      <Tete titre={c.nom} retour={{ href: "/admin/cartes", nom: "Cartes et codes" }} sous={`${OU[c.support]}, ${c.finLe ? `jusqu'au ${dateLongue(c.finLe)}` : "sans date de fin"}.`}>
        <span className={ETATS[etat].classe}>{ETATS[etat].mot}</span>
      </Tete>
      <div className="g-pile">
        {etat === "active" && bientotFinie(c) && <p className="avis soleil">Cette carte s&apos;arrête bientôt. N&apos;en imprimez plus beaucoup, ou reculez sa date.</p>}
        <section className={s.scene} aria-label="La carte">
          <CarteVisite carte={{ ...c, finLe: c.finLe?.toISOString() ?? null }} domaine={nomDomaine()} qr={await qrSvg(c)} />
          <div className="g-boutons" style={{ justifyContent: "center" }}>
            <QrPleinEcran carte={await aMontrer(c)} />
            <Link href={`/admin/cartes/${c.id}/changer`} className="bouton clair">
              <Icone nom="crayon" />
              La changer
            </Link>
          </div>
        </section>

        <section className="g-pile serree" aria-labelledby="imprimer">
          <h2 id="imprimer">La fabriquer</h2>
          <ul className="g-liste">
            {A_IMPRIMER.map((d) => (
              <li key={d.cle}>
                <Papier href={`/api/gestion/cartes/${c.id}/${d.cle}`} nom={`${c.code.toLowerCase()}-${d.cle}.${d.cle === "qr" ? "png" : "pdf"}`} icone={d.icone} taille={30} className="g-rang">
                  <span>
                    <strong>{d.titre}</strong>
                    <span className="discret">{d.aide}</span>
                  </span>
                  <Icone nom="droite" taille={20} />
                </Papier>
              </li>
            ))}
          </ul>
        </section>

        <section className="g-bloc pomme" aria-labelledby="bilan">
          <h2 id="bilan">Ce qu&apos;elle rapporte</h2>
          <dl className={s.bilan}>
            <div>
              <dt>Scans</dt>
              <dd>{b.visites}</dd>
            </div>
            <div>
              <dt>Commandes</dt>
              <dd>{b.commandes}</dd>
            </div>
            <div>
              <dt>Ventes</dt>
              <dd>{prix(b.ventesCents)}</dd>
            </div>
          </dl>
        </section>

        <ReglagesCarte id={c.id} actif={c.actif} merci={merciActif && merciCampagneId === c.id} />
        <Bouton action={effacerCarte.bind(null, c.id)} className="bouton petit clair" icone="poubelle" question="L'effacer pour de bon&nbsp;?" oui="Oui, effacer">
          Effacer cette carte
        </Bouton>
      </div>
    </div>
  );
}
