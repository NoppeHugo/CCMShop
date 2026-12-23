"use client";

import { useState } from "react";
import { annoncer } from "@/ui/Bulle";
import { Icone } from "@/ui/icones";
import { ajouterAuPanier } from "@/ui/panier";
import { Quantite } from "@/ui/Quantite";
import s from "./fiche.module.css";

type Choix = { id: number; nom: string | null; stock: number };

export function Achat({ nom, photo, variantes }: { nom: string; photo: string | null; variantes: Choix[] }) {
  const plusieurs = variantes.length > 1 || Boolean(variantes[0]?.nom);
  const [choisi, setChoisi] = useState(() => (variantes.find((v) => v.stock > 0) ?? variantes[0]!).id);
  const [quantite, setQuantite] = useState(1);
  const variante = variantes.find((v) => v.id === choisi)!;
  const nombre = Math.min(quantite, variante.stock);

  const ajouter = () => {
    ajouterAuPanier({ genre: "bijou", varianteId: variante.id, quantite: nombre });
    annoncer({ texte: `${nom} est dans votre panier.`, image: photo, lien: { href: "/panier", mot: "Voir le panier" } });
    setQuantite(1);
  };

  return (
    <div className={s.achat}>
      {plusieurs && (
        <fieldset className={s.couleurs}>
          <legend className="legende">Choisissez la vôtre</legend>
          {variantes.map((v) => (
            <label key={v.id} data-parti={v.stock === 0 || undefined}>
              <input type="radio" name="variante" checked={v.id === choisi} disabled={v.stock === 0} onChange={() => setChoisi(v.id)} />
              <span>
                {v.nom}
                {v.stock === 0 && <small> (parti)</small>}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div className={s.ajout}>
        {variante.stock > 1 && <Quantite valeur={nombre} max={variante.stock} changer={setQuantite} libelle={nom} />}
        <button type="button" className="bouton" onClick={ajouter}>
          <Icone nom="panier" />
          Ajouter au panier
        </button>
      </div>
      {variante.stock <= 3 && <p className={s.reste}>{variante.stock === 1 ? "C’est le dernier." : `Plus que ${variante.stock}.`}</p>}
    </div>
  );
}
