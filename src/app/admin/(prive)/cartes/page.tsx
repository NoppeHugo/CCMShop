import type { Metadata } from "next";
import Link from "next/link";
import { bilans, etatCampagne, toutesLesCampagnes } from "@/metier/campagnes";
import { pluriel, prix } from "@/outils/format";
import { exigerAdmin } from "@/securite/session";
import { MiniCarte } from "@/ui/gestion/CarteVisite";
import { Tete } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";
import s from "./cartes.module.css";
import { ETATS, OU } from "./outils";

export const metadata: Metadata = { title: "Cartes et codes" };

const MODELES = [
  { cle: "marche", offre: 20, titre: "La carte du marché", aide: "À donner à chaque client, avec son sac. Il scanne chez lui, et sa prochaine commande coûte 20\u00a0% de moins." },
  { cle: "colis", offre: 15, titre: "La carte dans les colis", aide: "Celle ou celui qui reçoit le collier en cadeau la trouve dans la boîte, et revient pour son propre collier." },
] as const;

export default async function PageCartes() {
  await exigerAdmin();
  const cartes = toutesLesCampagnes();
  const comptes = bilans();
  const encours = new Set(cartes.filter((c) => ["active", "a_venir"].includes(etatCampagne(c))).map((c) => c.support));
  const modeles = MODELES.filter((m) => !encours.has(m.cle));
  return (
    <div className="g-page">
      <Tete titre="Cartes et codes" sous="Une carte avec un QR code, et une réduction au bout&nbsp;: de quoi donner envie de revenir.">
        {cartes.length > 0 && (
          <Link href="/admin/cartes/nouvelle" className="bouton petit">
            <Icone nom="plus" taille={22} />
            Une autre
          </Link>
        )}
      </Tete>
      <div className="g-pile">
        {modeles.length > 0 && (
          <ul className={s.modeles}>
            {modeles.map((m) => (
              <li key={m.cle} className="g-bloc soleil">
                <MiniCarte offre={{ genre: "pourcentage", valeur: m.offre }} />
                <h2>{m.titre}</h2>
                <p>{m.aide}</p>
                <Link href={`/admin/cartes/nouvelle?modele=${m.cle}`} className="bouton petit">
                  La préparer
                </Link>
              </li>
            ))}
          </ul>
        )}
        {cartes.length > 0 && (
          <ul className="g-liste">
            {cartes.map((c) => {
              const etat = ETATS[etatCampagne(c)];
              const b = comptes.get(c.id);
              return (
                <li key={c.id}>
                  <Link href={`/admin/cartes/${c.id}`} className="g-rang">
                    <MiniCarte offre={c} eteinte={etatCampagne(c) !== "active"} />
                    <span>
                      <strong>{c.nom}</strong>
                      <span className="discret">{b ? [b.visites > 0 && pluriel(b.visites, "scan"), b.commandes > 0 && `${pluriel(b.commandes, "commande")}, ${prix(b.ventesCents)}`].filter(Boolean).join(", ") || OU[c.support] : OU[c.support]}</span>
                    </span>
                    <span className="g-fin">
                      <span className={etat.classe}>{etat.mot}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
