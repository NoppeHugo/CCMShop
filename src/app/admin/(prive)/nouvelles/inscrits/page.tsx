import type { Metadata } from "next";
import { retirerInscrit } from "@/actions/gestion/nouvelles";
import { abonnesActifs } from "@/metier/relations";
import { dateLongue } from "@/outils/format";
import { exigerAdmin } from "@/securite/session";
import { AjouterInscrit } from "@/ui/gestion/AjouterInscrit";
import { Bouton } from "@/ui/gestion/Bouton";
import { Tete, Vide } from "@/ui/gestion/Tete";

export const metadata: Metadata = { title: "Les inscrits" };

const ORIGINES: Record<string, string> = { site: "sur le site", commande: "en commandant", carte: "avec une carte", marche: "ajouté par vous" };

export default async function Inscrits() {
  await exigerAdmin();
  const inscrits = abonnesActifs();
  return (
    <div className="g-page">
      <Tete titre="Les inscrits" retour={{ href: "/admin/nouvelles", nom: "Écrire aux clients" }} sous="Chacun peut partir quand il veut&nbsp;: un lien est au bas de chaque mail." />
      <div className="g-pile">
        <AjouterInscrit />
        {inscrits.length === 0 ? (
          <Vide mot="Personne pour l'instant. On peut s'inscrire au bas de chaque page du site, et en commandant." />
        ) : (
          <ul className="g-liste">
            {inscrits.map((a) => (
              <li key={a.id} className="g-rang" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
                <span style={{ overflowWrap: "anywhere" }}>
                  <strong>{a.prenom ? `${a.prenom}, ${a.email}` : a.email}</strong>
                  <span className="discret">
                    Le {dateLongue(a.creeLe)}
                    {ORIGINES[a.origine] && `, ${ORIGINES[a.origine]}`}
                  </span>
                </span>
                <Bouton action={retirerInscrit.bind(null, a.id)} className="lien-simple" question={`Ne plus écrire à ${a.email}\u00a0?`} oui="Retirer">
                  Retirer
                </Bouton>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
