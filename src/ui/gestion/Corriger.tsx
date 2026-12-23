"use client";

import { useState } from "react";
import { corrigerColis, corrigerContact } from "@/actions/gestion/commandes";
import { separerNumero } from "@/outils/adresse";
import type { CodePays, PointRelais } from "@/outils/types";
import { ChoixRelais } from "@/ui/ChoixRelais";
import { Texte } from "./champs";
import { useEnvoi } from "./useAction";

type Champ = "email" | "telephone" | "prenom" | "nom" | "destinataire" | "rue" | "numero" | "boite" | "codePostal" | "ville";

type Proprietes = {
  id: number;
  valeurs: Record<Champ, string>;
  /** Le colis, tant que son étiquette n'est pas faite. Sinon, seuls le mail et le téléphone se corrigent. */
  colis: { pays: CodePays; enRelais: boolean; relais: PointRelais | null; cadeau: boolean } | null;
  /** Pourquoi l'adresse ne se corrige plus. */
  pourquoi?: string;
};

/** Le client s'est trompé en commandant. Le tiroir se referme quand c'est corrigé. */
export function Corriger(p: Proprietes) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <details className="g-plus" open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)}>
      <summary>{p.colis ? "Corriger l’adresse, le mail ou le téléphone" : "Corriger le mail ou le téléphone"}</summary>
      {ouvert && <Formulaire {...p} fermer={() => setOuvert(false)} />}
    </details>
  );
}

function Formulaire({ id, valeurs, colis, pourquoi, fermer }: Proprietes & { fermer: () => void }) {
  const [f, setF] = useState(valeurs);
  const [relais, setRelais] = useState(colis?.relais ?? null);
  const { envoyer, enCours, champs } = useEnvoi((x) => (colis ? corrigerColis(id, x) : corrigerContact(id, x)), { suite: fermer });

  const champ = (nom: Champ, libelle: string, reste: Partial<React.ComponentProps<typeof Texte>> = {}) => (
    <Texte
      libelle={libelle}
      name={nom}
      valeur={f[nom]}
      changer={(v) => {
        setF({ ...f, [nom]: v });
        // Une autre ville : le point relais d'avant n'est plus le bon.
        if (nom === "codePostal" && v !== f.codePostal) setRelais(null);
      }}
      erreur={champs[nom] ?? champs[`adresse.${nom}`]}
      autoComplete="off"
      {...reste}
    />
  );

  return (
    <form onSubmit={envoyer} className="g-pile serree" noValidate>
      {champ("email", "Adresse mail", { type: "email", inputMode: "email", autoCapitalize: "none", spellCheck: false, aide: "Si elle change, la confirmation et la facture repartent à la bonne adresse." })}
      {champ("telephone", colis?.enRelais ? "Téléphone portable" : "Téléphone", { type: "tel", facultatif: !colis?.enRelais })}
      {colis && (
        <>
          <div className="rangee deux">
            {champ("prenom", "Prénom", { autoCapitalize: "words" })}
            {champ("nom", "Nom", { autoCapitalize: "words" })}
          </div>
          {colis.cadeau && champ("destinataire", "Nom sur le colis", { aide: "La personne qui reçoit le cadeau." })}
          <div className="rangee rue">
            {champ("rue", "Rue", {
              onBlur: () => {
                const { rue, numero } = separerNumero(f.rue);
                if (numero && !f.numero) setF({ ...f, rue, numero });
              },
            })}
            {champ("numero", "Numéro")}
            {champ("boite", "Boîte", { facultatif: true })}
          </div>
          <div className="rangee ville">
            {champ("codePostal", "Code postal", { inputMode: "numeric" })}
            {champ("ville", "Ville")}
          </div>
          {colis.enRelais && (
            <>
              <input type="hidden" name="relaisId" value={relais?.id ?? ""} />
              <ChoixRelais pays={colis.pays} codePostal={f.codePostal} ville={f.ville} choisi={relais} choisir={setRelais} erreur={champs.relais} />
            </>
          )}
        </>
      )}
      {pourquoi && <p className="discret">{pourquoi}</p>}
      <button className="bouton soleil" aria-busy={enCours} disabled={enCours}>
        Enregistrer
      </button>
    </form>
  );
}
