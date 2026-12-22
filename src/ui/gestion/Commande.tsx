import Link from "next/link";
import type { Commande, Ligne } from "@/metier/commandes";
import { enumerer, ilYa, pluriel, prix } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";

const ETATS: Record<Commande["statut"], { mot: string; genre: string }> = {
  en_attente: { mot: "Pas encore payée", genre: "blanche" },
  payee: { mot: "À préparer", genre: "" },
  prete: { mot: "Prête", genre: "verte" },
  expediee: { mot: "En route", genre: "blanche" },
  livree: { mot: "Terminée", genre: "blanche" },
  annulee: { mot: "Annulée", genre: "blanche" },
  remboursee: { mot: "Remboursée", genre: "rouge" },
};

export const Etat = ({ c }: { c: Pick<Commande, "statut" | "canal"> }) => (
  <span className={`pastille ${ETATS[c.statut].genre}`}>{c.canal === "marche" && c.statut === "livree" ? "Au marché" : ETATS[c.statut].mot}</span>
);

export const enRetard = (c: Pick<Commande, "statut" | "payeeLe">, delaiJours: number, maintenant = Date.now()) =>
  c.statut === "payee" && c.payeeLe !== null && maintenant - c.payeeLe.getTime() > (delaiJours + 1) * 86_400_000;

export const Vignette = ({ fichier, reste = 0 }: { fichier: string | null | undefined; reste?: number }) => (
  <span className={`g-vignette ${fichier ? "" : "pot"}`}>
    <img src={fichier ? cheminPhoto(fichier, 400) : "/marque/pot.svg"} alt="" loading="lazy" width={58} height={58} />
    {reste > 0 && <span className="g-compte g-reste">+{reste}</span>}
  </span>
);

export const contenu = (lignes: Pick<Ligne, "nom" | "quantite">[]) => enumerer(lignes.map((l) => (l.quantite > 1 ? `${l.quantite} × ${l.nom}` : l.nom)));

/** Une commande en une ligne : qui, quoi, depuis quand. */
export function RangCommande({ c, delaiJours }: { c: Commande & { lignes: Ligne[] }; delaiJours: number }) {
  const pieces = c.lignes.reduce((s, l) => s + l.quantite, 0);
  return (
    <li>
      <Link href={`/admin/commandes/${c.id}`} className="g-rang">
        <Vignette fichier={c.lignes[0]?.photo} reste={pieces - 1} />
        <span>
          <strong>{c.canal === "marche" ? contenu(c.lignes) : `${c.prenom} ${c.nom}`}</strong>
          <span className="discret">
            {c.canal === "marche" ? "Vendu" : contenu(c.lignes)}
            {c.payeeLe && `, ${ilYa(c.payeeLe)}`}
          </span>
        </span>
        <span className="g-fin">
          <span className="prix">{prix(c.totalCents - c.rembourseCents)}</span>
          {enRetard(c, delaiJours) ? (
            <span className="pastille rouge">En retard</span>
          ) : c.emballageCadeau && ["payee", "prete"].includes(c.statut) ? (
            <span className="pastille">Cadeau</span>
          ) : (
            c.statut !== "payee" && <Etat c={c} />
          )}
        </span>
      </Link>
    </li>
  );
}

export const nombreDeCommandes = (n: number) => pluriel(n, "commande");
