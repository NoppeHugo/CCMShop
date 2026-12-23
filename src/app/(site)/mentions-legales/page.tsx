import type { Metadata } from "next";
import Link from "next/link";
import { lireReglages } from "@/metier/reglages";

export const metadata: Metadata = { title: "Mentions légales" };

export default function Mentions() {
  const { entreprise: e } = lireReglages();
  const lignes = [
    ["Entreprise", e.nom],
    ["Responsable", e.gerante],
    ["Adresse", [e.rue, `${e.codePostal} ${e.ville}`, "Belgique"].filter(Boolean).join(", ")],
    ["Numéro d'entreprise et de TVA", e.bce && `BE\u00a0${e.bce}`],
    ["Mail", e.email],
    ["Téléphone", e.telephone],
  ].filter(([, v]) => v);
  return (
    <div className="contenu etroit page prose">
      <h1>Mentions légales</h1>
      <ul>
        {lignes.map(([nom, valeur]) => (
          <li key={nom}>
            <strong>{nom}&nbsp;:</strong> {valeur}
          </li>
        ))}
      </ul>
      <p>
        Les textes, les dessins, les photos et le logo appartiennent à {e.nom}. Merci de demander avant de les réutiliser.
      </p>
      <p>
        <Link href="/conditions">Conditions de vente</Link>, <Link href="/confidentialite">vie privée</Link>, <Link href="/retractation">rétractation</Link>.
      </p>
    </div>
  );
}
