import type { Metadata } from "next";
import { bijouxEnLigne } from "@/metier/catalogue";
import { abonnesActifs } from "@/metier/relations";
import { pluriel } from "@/outils/format";
import { exigerAdmin } from "@/securite/session";
import { EcrireNouvelle } from "@/ui/gestion/EcrireNouvelle";
import { Tete } from "@/ui/gestion/Tete";
import { departNouvelle, estSujet, reductionsEnCours } from "../outils";

export const metadata: Metadata = { title: "Écrire un mail" };

export default async function Ecrire({ searchParams }: PageProps<"/admin/nouvelles/ecrire">) {
  await exigerAdmin();
  const { depart, id } = await searchParams;
  const sujet = estSujet(depart) ? depart : "libre";
  const inscrits = abonnesActifs().length;
  return (
    <div className="g-page large">
      <Tete titre="Écrire un mail" retour={{ href: "/admin/nouvelles", nom: "Écrire aux clients" }} sous={inscrits > 0 ? `Il partira vers ${pluriel(inscrits, "personne")}.` : "Personne n’a encore laissé son adresse. Vous pouvez déjà préparer votre texte."} />
      <EcrireNouvelle
        sujet={sujet === "marche" && id ? `marche-${Number(id)}` : sujet}
        depart={departNouvelle(sujet, Number(id))}
        bijoux={bijouxEnLigne()
          .toSorted((a, b) => b.id - a.id)
          .slice(0, 40)
          .map((b) => ({ id: b.id, nom: b.nom, prixCents: b.prixCents, photo: b.photos[0]?.fichier ?? null }))}
        reductions={reductionsEnCours().map((c) => ({ id: c.id, nom: c.nom, code: c.code, genre: c.genre, valeur: c.valeur, unParClient: c.unParClient, finLe: c.finLe?.toISOString() ?? null, minimumCents: c.minimumCents }))}
        inscrits={inscrits}
      />
    </div>
  );
}
