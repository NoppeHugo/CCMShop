import type { Metadata } from "next";
import Link from "next/link";
import { garderAtelier } from "@/actions/gestion/reglages";
import { lireReglages } from "@/metier/reglages";
import { exigerAdmin } from "@/securite/session";
import { Bascule, Champ, Pastilles, Reglage } from "@/ui/gestion/Reglage";
import { Tete } from "@/ui/gestion/Tete";
import { REGLAGES } from "../retour";

export const metadata: Metadata = { title: "L’atelier en 3D" };

const LONGUEURS = [36, 38, 40, 42, 45, 50, 55, 60, 70, 80, 90, 100];

export default async function ReglerAtelier() {
  await exigerAdmin();
  const { creation: c } = lireReglages();
  const longueurs = [...new Set([...LONGUEURS, ...c.longueurs])].toSorted((a, b) => a - b);
  return (
    <div className="g-page">
      <Tete titre="L’atelier en 3D" retour={REGLAGES} sous="Là où les clients composent leur collier, perle par perle." />
      <Reglage action={garderAtelier}>
        <section className="g-bloc pomme">
          <Bascule nom="active" mot="L’atelier est ouvert aux clients" defaut={c.active} />
          <p>
            <Link href="/admin/perles">Mes perles et fournitures</Link> et <Link href="/admin/modeles">mes idées de départ</Link>
          </p>
        </section>
        <section className="g-bloc">
          <div style={{ maxWidth: 260 }}>
            <Champ nom="mainOeuvreCents" libelle="Votre travail, par collier" defaut={(c.mainOeuvreCents / 100).toFixed(c.mainOeuvreCents % 100 ? 2 : 0).replace(".", ",")} unite="€" inputMode="decimal" aide="S’ajoute au prix des perles, du fil et du fermoir." />
          </div>
          <Pastilles nom="longueurs" libelle="Longueurs proposées, en centimètres" options={longueurs.map((n) => ({ cle: String(n), nom: String(n) }))} choisies={c.longueurs.map(String)} />
        </section>
        <section className="g-bloc">
          <Bascule nom="retractable" mot="Un collier composé peut être renvoyé" aide="La loi permet parfois de refuser le retour d’un objet fait sur mesure, mais ce n’est pas sûr pour un collier monté avec des perles du stock. Dans le doute, laissez allumé." defaut={c.retractable} />
        </section>
      </Reglage>
    </div>
  );
}
