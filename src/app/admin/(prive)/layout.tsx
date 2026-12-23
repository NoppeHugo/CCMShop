import { nombreAPreparer } from "@/metier/commandes";
import { nombreNonLus } from "@/metier/relations";
import { exigerAdmin } from "@/securite/session";
import { modeDemonstration } from "@/services/paiement";
import { Menu, Veille } from "@/ui/gestion/Menu";
import { Veilleur } from "@/ui/gestion/Veilleur";

export default async function MiseEnPagePrivee({ children }: { children: React.ReactNode }) {
  await exigerAdmin();
  const aPreparer = nombreAPreparer();
  return (
    <>
      <a className="evitement" href="#contenu">
        Aller au contenu
      </a>
      <div className="g-nappe pas-imprimer" aria-hidden="true" />
      {modeDemonstration() && <p className="g-demo pas-imprimer">Boutique d&apos;essai&nbsp;: aucun paiement n&apos;est réel.</p>}
      <div className="g-corps">
        <Menu aPreparer={aPreparer} nonLus={nombreNonLus()} />
        <main id="contenu">{children}</main>
      </div>
      <Veille aPreparer={aPreparer} />
      <Veilleur />
    </>
  );
}
