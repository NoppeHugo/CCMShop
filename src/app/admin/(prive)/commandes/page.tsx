import type { Metadata } from "next";
import Link from "next/link";
import { listerCommandes, nombreAPreparer, type Filtre } from "@/metier/commandes";
import { lireReglages } from "@/metier/reglages";
import { exigerAdmin } from "@/securite/session";
import { RangCommande } from "@/ui/gestion/Commande";
import { Tete, Vide } from "@/ui/gestion/Tete";

export const metadata: Metadata = { title: "Commandes" };

const LISTES: { cle: Filtre; nom: string; vide: string }[] = [
  { cle: "a_preparer", nom: "À préparer", vide: "Rien à préparer. Vous pouvez enfiler tranquille." },
  { cle: "en_route", nom: "En route", vide: "Aucun colis en route." },
  { cle: "terminees", nom: "Terminées", vide: "Les commandes terminées viendront ici." },
  { cle: "marche", nom: "Vendues au marché", vide: "Pas encore de vente au marché." },
];

export default async function PageCommandes({ searchParams }: PageProps<"/admin/commandes">) {
  await exigerAdmin();
  const { liste } = await searchParams;
  const choisie = LISTES.find((l) => l.cle === liste) ?? LISTES[0]!;
  const commandes = listerCommandes(choisie.cle, 150);
  const { boutique } = lireReglages();
  const aPreparer = nombreAPreparer();
  return (
    <div className="g-page">
      <Tete titre="Commandes" />
      <nav className="g-filtres" aria-label="Quelles commandes">
        {LISTES.map((l) => (
          <Link key={l.cle} href={l.cle === "a_preparer" ? "/admin/commandes" : `/admin/commandes?liste=${l.cle}`} className="languette" aria-current={l === choisie ? "page" : undefined}>
            {l.nom}
            {l.cle === "a_preparer" && aPreparer > 0 && <span className="g-compte">{aPreparer}</span>}
          </Link>
        ))}
      </nav>
      {commandes.length === 0 ? (
        <Vide mot={choisie.vide} />
      ) : (
        <ul className="g-liste">
          {commandes.map((c) => (
            <RangCommande key={c.id} c={c} delaiJours={boutique.vacances ? 999 : boutique.delaiJours} />
          ))}
        </ul>
      )}
    </div>
  );
}
