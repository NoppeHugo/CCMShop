import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { bilans, campagneParId } from "@/metier/campagnes";
import { nomDomaine } from "@/outils/site";
import { exigerAdmin } from "@/securite/session";
import { qrSvg } from "@/services/documents/cartes";
import { FicheCarte } from "@/ui/gestion/FicheCarte";
import { Tete } from "@/ui/gestion/Tete";
import { saisieDe } from "../../outils";

export const metadata: Metadata = { title: "Changer une carte" };

export default async function ChangerCarte({ params }: PageProps<"/admin/cartes/[id]/changer">) {
  await exigerAdmin();
  const c = campagneParId(Number((await params).id));
  if (!c) notFound();
  return (
    <div className="g-page large">
      <Tete titre="Changer la carte" retour={{ href: `/admin/cartes/${c.id}`, nom: c.nom }} />
      <FicheCarte id={c.id} depart={saisieDe(c)} domaine={nomDomaine()} qr={await qrSvg(c)} distribuee={(bilans().get(c.id)?.visites ?? 0) > 0} />
    </div>
  );
}
