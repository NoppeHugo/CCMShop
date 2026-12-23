import type { Metadata } from "next";
import { lireReglages } from "@/metier/reglages";
import { FormulaireContact } from "./FormulaireContact";

export const metadata: Metadata = { title: "Écrire à Sylvie", description: "Une question, une commande spéciale, un collier à réparer\u00a0: écrivez à Sylvie." };

export default async function Contact({ searchParams }: PageProps<"/contact">) {
  const { sujet } = await searchParams;
  const { entreprise: e } = lireReglages();
  return (
    <div className="contenu etroit page">
      <h1>Écrire à {e.gerante.split(" ")[0]}</h1>
      <div className="prose" style={{ marginBlock: "22px 36px", fontSize: "1.15rem" }}>
        <p>Une question, une envie précise, un collier à réparer&nbsp;? Racontez.</p>
        {(e.telephone || e.email) && (
          <p>
            {e.telephone && (
              <>
                Par téléphone&nbsp;: <a href={`tel:${e.telephone.replace(/[^\d+]/g, "")}`}>{e.telephone}</a>.{" "}
              </>
            )}
            {e.email && (
              <>
                Par mail&nbsp;: <a href={`mailto:${e.email}`}>{e.email}</a>.
              </>
            )}
          </p>
        )}
      </div>
      <FormulaireContact sujet={typeof sujet === "string" ? sujet.slice(0, 120) : ""} />
    </div>
  );
}
