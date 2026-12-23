import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { commandeParJeton, type CommandeComplete } from "@/metier/commandes";
import { lignesAdresse, lignesRelais, nomSurColis } from "@/metier/factures";
import { lireReglages } from "@/metier/reglages";
import { retractationPossible, retractationsDe } from "@/metier/relations";
import { dateHeure, dateLongue, prix, prixExact } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import { confirmerCommande } from "@/services/evenements";
import { adressePaiement, etatPaiement } from "@/services/paiement";
import { Icone } from "@/ui/icones";
import { PanierRegle } from "./PanierRegle";
import s from "./commande.module.css";

export const metadata: Metadata = { title: "Votre commande", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Le client revient de Stripe avant l'avis de Stripe ? On vérifie nous-mêmes, sans croire l'adresse. */
async function verifier(c: CommandeComplete) {
  if (c.statut !== "en_attente") return { c, attente: false, reprendre: null };
  try {
    const p = await etatPaiement(c);
    if (p.etat === "paye") return { c: confirmerCommande(c.id, { stripePaiement: p.paiement }) ?? c, attente: false, reprendre: null };
    return { c, attente: p.etat === "attente", reprendre: p.etat === "en_cours" ? await adressePaiement(c) : null };
  } catch (e) {
    console.error("Vérification du paiement\u00a0:", e);
    return { c, attente: true, reprendre: null };
  }
}

const ETAPES = [
  { statuts: ["payee", "prete", "expediee", "livree"], nom: "Payée" },
  { statuts: ["prete", "expediee", "livree"], nom: "Emballée" },
  { statuts: ["expediee", "livree"], nom: "En route" },
  { statuts: ["livree"], nom: "Arrivée" },
];

function resume(c: CommandeComplete) {
  const retrait = c.modeLivraison === "retrait";
  switch (c.statut) {
    case "payee":
      return "Sylvie a reçu votre commande. Elle la prépare.";
    case "prete":
      return retrait ? "C’est prêt\u00a0! Sylvie vous a écrit pour convenir d’un moment." : "C’est emballé. Le colis part très bientôt.";
    case "expediee":
      return retrait ? "Votre commande vous attend." : "Votre colis est en route.";
    case "livree":
      return "Votre commande est arrivée. Prenez-en bien soin\u00a0!";
    case "remboursee":
      return "Cette commande a été remboursée.";
    default:
      return "";
  }
}

export default async function PageCommande({ params, searchParams }: PageProps<"/commande/[jeton]">) {
  const { jeton } = await params;
  const trouvee = commandeParJeton(jeton);
  if (!trouvee) notFound();
  const { c, attente, reprendre } = await verifier(trouvee);
  const merci = (await searchParams).merci === "1";
  const payee = c.numero !== null;
  const { livraison, entreprise } = lireReglages();
  const retrait = c.modeLivraison === "retrait";
  const etapes = ETAPES.filter((e) => !retrait || e.nom !== "En route").map((e) => ({ nom: retrait && e.nom === "Arrivée" ? "Retirée" : e.nom, faite: e.statuts.includes(c.statut) }));
  const retours = retractationsDe(c.id);

  if (!payee)
    return (
      <div className={`contenu etroit page ${s.attente}`}>
        <h1>{attente ? "Paiement en route" : c.statut === "annulee" ? "Commande abandonnée" : "Pas encore payée"}</h1>
        <p>
          {attente
            ? "Votre banque nous confirme le paiement d’ici peu. Vous recevrez un mail dès que c’est fait. Cette page se met à jour toute seule."
            : c.statut === "annulee"
              ? "Le paiement n’a pas été fait à temps. Rien n’a été débité, et les bijoux sont retournés sur les étagères."
              : "Vos bijoux sont réservés pendant une demi-heure, le temps de payer."}
        </p>
        {attente && <meta httpEquiv="refresh" content="8" />}
        {reprendre ? (
          <a href={reprendre} className="bouton">
            Payer {prix(c.totalCents)}
          </a>
        ) : (
          !attente && (
            <Link href="/panier" className="bouton">
              Retourner au panier
            </Link>
          )
        )}
      </div>
    );

  return (
    <div className="contenu page">
      {merci && <PanierRegle jeton={c.jeton} />}
      <header className={s.entete}>
        <h1>{merci ? `Merci ${c.prenom}\u00a0!` : `Commande n°\u00a0${c.numero}`}</h1>
        <p className={s.phrase}>{resume(c)}</p>
        {merci && (
          <p>
            C’est la commande n°&nbsp;{c.numero}. La confirmation et la facture arrivent à <strong>{c.email}</strong>.{" "}
            <Link href={`/contact?sujet=${encodeURIComponent(`Commande n°\u00a0${c.numero}\u00a0: corriger mon adresse mail`)}`}>Ce n’est pas la bonne adresse&nbsp;?</Link>
          </p>
        )}
      </header>

      {c.statut !== "remboursee" && (
        <ol className={s.etapes}>
          {etapes.map((e) => (
            <li key={e.nom} data-faite={e.faite || undefined}>
              <span className={s.perle} aria-hidden="true" />
              <span>
                {e.nom}
                {e.faite && <span className="lecteur-seul"> (fait)</span>}
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className={s.colonnes}>
        <section aria-labelledby="contenu-commande">
          <h2 id="contenu-commande">Dans la boîte</h2>
          <ul className={s.lignes}>
            {c.lignes.map((l) => (
              <li key={l.id}>
                <img src={l.photo ? cheminPhoto(l.photo, 400) : "/marque/pot.svg"} alt="" />
                <span>
                  <strong>{l.nom}</strong>
                  {l.quantite > 1 && <>&nbsp;×&nbsp;{l.quantite}</>}
                </span>
                <span className="prix">{prix(l.prixCents * l.quantite)}</span>
              </li>
            ))}
          </ul>
          <dl className={s.totaux}>
            {c.remiseCents > 0 && (
              <div>
                <dt>Remise {c.code}</dt>
                <dd>− {prixExact(c.remiseCents)}</dd>
              </div>
            )}
            {c.emballageCents > 0 && (
              <div>
                <dt>Emballage cadeau</dt>
                <dd>{prixExact(c.emballageCents)}</dd>
              </div>
            )}
            <div>
              <dt>{retrait ? "Retrait à l’atelier" : "Livraison"}</dt>
              <dd>{c.livraisonCents > 0 ? prixExact(c.livraisonCents) : "Offerte"}</dd>
            </div>
            <div className={s.total}>
              <dt>Total</dt>
              <dd className="prix">{prixExact(c.totalCents)}</dd>
            </div>
            {c.rembourseCents > 0 && (
              <div>
                <dt>Remboursé</dt>
                <dd>{prixExact(c.rembourseCents)}</dd>
              </div>
            )}
          </dl>
          {c.messageCadeau && (
            <div className={s.mot}>
              <p className="discret">Le mot que Sylvie recopie&nbsp;:</p>
              <p className="main">{c.messageCadeau}</p>
            </div>
          )}
        </section>

        <aside className={`etiquette ${s.cote}`}>
          <h2>{retrait ? "À venir chercher" : c.modeLivraison === "relais" ? "En point relais" : "Livraison"}</h2>
          <p className={s.adresse}>
            {retrait ? livraison.retraitTexte : [...(c.modeLivraison === "relais" ? lignesRelais(c.relais) : [nomSurColis(c), ...lignesAdresse(c.adresse)])].join("\n")}
          </p>
          {c.lienSuivi && c.statut !== "payee" && (
            <a href={c.lienSuivi} className="bouton petit" rel="noopener noreferrer" target="_blank">
              <Icone nom="camion" />
              Suivre le colis
            </a>
          )}
          <ul className={s.liens}>
            {c.factures.map((f) => (
              <li key={f.id}>
                <a href={`/api/factures/${c.jeton}/${f.id}`} target="_blank">
                  {f.type === "facture" ? "Facture" : "Note de crédit"} {f.numero} (PDF)
                </a>
              </li>
            ))}
            <li>
              <Link href={`/contact?sujet=${encodeURIComponent(`Ma commande n°\u00a0${c.numero}`)}`}>Écrire à {entreprise.gerante.split(" ")[0]}</Link>
            </li>
            {retractationPossible(c) && (
              <li>
                <Link href={`/retractation?commande=${c.jeton}`}>Me rétracter</Link>
              </li>
            )}
          </ul>
          {c.payeeLe && <p className="discret">Payée le {dateLongue(c.payeeLe)}.</p>}
          {retours.map((r) => (
            <p key={r.id} className="avis soleil">
              Rétractation reçue le {dateHeure(r.recueLe)}
              {r.traiteeLe ? ", traitée." : "."}
            </p>
          ))}
        </aside>
      </div>
    </div>
  );
}
