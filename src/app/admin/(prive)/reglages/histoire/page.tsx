import type { Metadata } from "next";
import Link from "next/link";
import { garderHistoire } from "@/actions/gestion/reglages";
import { lireReglages } from "@/metier/reglages";
import { exigerAdmin } from "@/securite/session";
import { Champ, Reglage } from "@/ui/gestion/Reglage";
import { Tete } from "@/ui/gestion/Tete";
import { UnePhoto } from "@/ui/gestion/UnePhoto";
import { REGLAGES } from "../retour";

export const metadata: Metadata = { title: "Votre histoire" };

export default async function ReglerHistoire() {
  await exigerAdmin();
  const { histoire: h } = lireReglages();
  return (
    <div className="g-page">
      <Tete
        titre="Votre histoire"
        retour={REGLAGES}
        sous={
          <>
            Les gens achètent aussi à quelqu&apos;un. C&apos;est la page{" "}
            <Link href="/atelier" target="_blank">
              L&apos;atelier de Sylvie
            </Link>
            .
          </>
        }
      />
      <Reglage action={garderHistoire}>
        <section className="g-bloc pomme">
          <h2>Une photo de vous</h2>
          <p>À votre table, en train d&apos;enfiler. Pas besoin de poser.</p>
          <UnePhoto nom="photo" defaut={h.photo} />
        </section>
        <section className="g-bloc">
          <Champ nom="titre" libelle="Le titre" defaut={h.titre} maxLength={120} />
          <Champ nom="texte" libelle="Votre texte" long defaut={h.texte} maxLength={4000} style={{ minHeight: "15em" }} aide="Laissez une ligne vide entre deux paragraphes. Écrivez comme vous parlez." />
        </section>
      </Reglage>
    </div>
  );
}
