import type { Metadata } from "next";
import Link from "next/link";
import { deQuoiMonter } from "@/metier/composition";
import { lireAtelier, tousLesModeles } from "@/metier/creations";
import { prix } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import { exigerAdmin } from "@/securite/session";
import { Tete, Vide } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";
import s from "./modeles.module.css";

export const metadata: Metadata = { title: "Idées de départ" };

export default async function Modeles() {
  await exigerAdmin();
  const idees = tousLesModeles();
  const pret = deQuoiMonter(lireAtelier());
  return (
    <div className="g-page">
      <Tete titre="Idées de départ" sous="Dans l'atelier en 3D, une page blanche fait peur. Vos idées donnent un point de départ, que chacun change à son goût.">
        {pret && (
          <Link href="/admin/modeles/nouveau" className="bouton">
            <Icone nom="plus" />
            Composer une idée
          </Link>
        )}
      </Tete>
      {idees.length === 0 ? (
        <Vide mot={pret ? "Trois ou quatre idées suffisent\u00a0: une sage, une folle, une de saison." : "Il faut d'abord des perles, un fil et un fermoir en stock."}>
          {!pret && (
            <Link href="/admin/perles" className="bouton">
              Mes perles et fournitures
            </Link>
          )}
        </Vide>
      ) : (
        <ul className={s.idees}>
          {idees.map(({ creation: c, prixCents, probleme }) => (
            <li key={c.id}>
              <Link href={`/admin/modeles/${c.id}`} data-absente={probleme ? true : undefined}>
                {c.apercu ? <img src={cheminPhoto(c.apercu, 400)} alt="" loading="lazy" /> : <img src="/marque/pot.svg" alt="" loading="lazy" />}
                <strong>{c.nom || "Sans nom"}</strong>
                {probleme ? <span className="pastille rouge">Cachée</span> : <span className="prix">{prix(prixCents)}</span>}
              </Link>
              {probleme && <p className="discret">{probleme}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
