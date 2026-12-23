import type { Panier } from "@/metier/panier";
import { prix, prixExact } from "@/outils/format";
import s from "./panier.module.css";

/** Le compte, ligne par ligne. Le même dans le panier et au moment de payer. */
export function Totaux({ panier: { total, code }, livraison, occupe }: { panier: Panier; livraison: string; occupe: boolean }) {
  return (
    <dl className={s.totaux} aria-busy={occupe}>
      <div>
        <dt>Colliers</dt>
        <dd>{prixExact(total.sousTotalCents)}</dd>
      </div>
      {total.remiseCents > 0 && (
        <div className={s.remise}>
          <dt>{code?.ok ? code.libelle : "Remise"}</dt>
          <dd>− {prixExact(total.remiseCents)}</dd>
        </div>
      )}
      {total.emballageCents > 0 && (
        <div>
          <dt>Emballage cadeau</dt>
          <dd>{prixExact(total.emballageCents)}</dd>
        </div>
      )}
      <div>
        <dt>{livraison}</dt>
        <dd>{total.livraisonCents === 0 ? "Offerte" : prixExact(total.livraisonCents)}</dd>
      </div>
      <div className={s.total}>
        <dt>Total</dt>
        <dd className="prix">{prix(total.totalCents)}</dd>
      </div>
      {total.tvaCents > 0 && <p className="discret">TVA comprise&nbsp;: {prixExact(total.tvaCents)}</p>}
    </dl>
  );
}
