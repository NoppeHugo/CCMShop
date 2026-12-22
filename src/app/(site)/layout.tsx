import { atelierOuvert } from "@/metier/creations";
import { lireReglages } from "@/metier/reglages";
import { marchesAVenir } from "@/metier/relations";
import { modeDemonstration } from "@/services/paiement";
import { Bulle } from "@/ui/Bulle";
import { EnTete } from "@/ui/EnTete";
import { PiedDePage } from "@/ui/PiedDePage";
import s from "./site.module.css";

export default function MiseEnPageSite({ children }: { children: React.ReactNode }) {
  const r = lireReglages();
  const composer = atelierOuvert();
  const marches = marchesAVenir(1).length > 0;
  const annonce = r.boutique.vacances
    ? r.boutique.vacancesMessage
    : r.boutique.ouverte
      ? r.boutique.annonce
      : "On ne peut pas commander en ligne pour l'instant. Les étagères, elles, se regardent quand même.";
  return (
    <>
      <a className="evitement" href="#contenu">
        Aller au contenu
      </a>
      {modeDemonstration() && <p className={s.annonce}>Boutique de démonstration : aucune commande n'est vraiment payée ni envoyée.</p>}
      {annonce && <p className={s.annonce}>{annonce}</p>}
      <EnTete composer={composer} marches={marches} />
      <main id="contenu">{children}</main>
      <PiedDePage entreprise={r.entreprise} composer={composer} marches={marches} />
      <Bulle />
    </>
  );
}
