import type { Metadata } from "next";
import Link from "next/link";
import { tousLesMarches, type Marche } from "@/metier/relations";
import { enFrancais, jourCivil, periode } from "@/outils/format";
import { exigerAdmin } from "@/securite/session";
import { Ephemeride } from "@/ui/gestion/Ephemeride";
import { Tete, Vide } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";

export const metadata: Metadata = { title: "Dates des marchés" };

export default async function PageMarches() {
  await exigerAdmin();
  const aujourdhui = jourCivil();
  const tous = tousLesMarches();
  const futurs = tous.filter((m) => m.fin >= aujourdhui).toReversed();
  const passes = tous.filter((m) => m.fin < aujourdhui);
  const ligne = (m: Marche, passe: boolean) => (
    <li key={m.id}>
      <Link href={`/admin/marches/${m.id}`} className="g-rang">
        <Ephemeride debut={m.debut} fin={m.fin} passe={passe} />
        <span>
          <strong>{m.nom}</strong>
          <span className="discret">
            <span className="lecteur-seul">{periode(m.debut, m.fin)}. </span>
            {enFrancais([m.lieu, m.horaires].filter(Boolean).join(", "))}
          </span>
          {!m.visible ? <span className="pastille blanche">Caché</span> : !passe && m.debut <= aujourdhui && <span className="pastille verte" style={{ marginTop: 6 }}>En ce moment</span>}
        </span>
        <Icone nom="droite" taille={20} />
      </Link>
    </li>
  );
  return (
    <div className="g-page">
      <Tete titre="Dates des marchés" sous="Elles s’affichent sur le site. Le jour même, «&nbsp;Aujourd’hui&nbsp;» vous ouvre la caisse.">
        <Link href="/admin/marches/nouveau" className="bouton petit">
          <Icone nom="plus" taille={22} />
          Ajouter
        </Link>
      </Tete>
      <div className="g-pile">
        {futurs.length > 0 ? (
          <ul className="g-liste">{futurs.map((m) => ligne(m, false))}</ul>
        ) : (
          <Vide mot="Pas de marché prévu. Ajoutez le prochain, vos clients le cherchent.">
            <Link href="/admin/marches/nouveau" className="bouton">
              Ajouter une date
            </Link>
          </Vide>
        )}
        {passes.length > 0 && (
          <details className="g-plus">
            <summary>Les marchés passés</summary>
            <ul className="g-liste">{passes.map((m) => ligne(m, true))}</ul>
          </details>
        )}
      </div>
    </div>
  );
}
