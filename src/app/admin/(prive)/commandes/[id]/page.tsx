import type { Metadata } from "next";
import { inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { annulerVente, colisRevenu, direPrete, faireEtiquette, jeterEtiquette, remettre, revenirEnArriere } from "@/actions/gestion/commandes";
import { bd, t } from "@/db";
import { colisCorrigeable, commandeParId, montantARendre, type CommandeComplete } from "@/metier/commandes";
import { lignesAdresse, lignesRelais, nomSurColis } from "@/metier/factures";
import { lireReglages } from "@/metier/reglages";
import { retractationsDe } from "@/metier/relations";
import { dateHeure, dateLongue, ilYa, nommer, prix, prixExact, quantiteDe } from "@/outils/format";
import { cheminPhoto } from "@/outils/photo";
import { telephoneInternational } from "@/outils/telephone";
import { exigerAdmin } from "@/securite/session";
import { nomTransporteur, sendcloudBranche } from "@/services/envois";
import { Bouton } from "@/ui/gestion/Bouton";
import { Cocher } from "@/ui/gestion/Cocher";
import { enRetard, Etat } from "@/ui/gestion/Commande";
import { Copier } from "@/ui/gestion/Copier";
import { Corriger } from "@/ui/gestion/Corriger";
import { DessinPerle } from "@/ui/gestion/DessinPerle";
import { ClasserRetractation, Expedier, NotePourMoi, RendreArgent } from "@/ui/gestion/GestesCommande";
import { Papier } from "@/ui/gestion/Papier";
import { Tete } from "@/ui/gestion/Tete";
import { Icone } from "@/ui/icones";
import s from "./fiche.module.css";

export async function generateMetadata({ params }: PageProps<"/admin/commandes/[id]">): Promise<Metadata> {
  await exigerAdmin();
  const c = commandeParId(Number((await params).id));
  return { title: c ? `Commande ${c.numero ?? ""}` : "Commande" };
}

const PAIEMENTS = { en_ligne: "Payée en ligne", especes: "Payée en espèces", carte: "Payée par carte", autre: "Payée", demonstration: "Paiement d’essai" } as const;
/** « 34,50 », comme on l'écrit dans un champ. */
const enSaisie = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

export default async function PageCommande({ params }: PageProps<"/admin/commandes/[id]">) {
  await exigerAdmin();
  const c = commandeParId(Number((await params).id));
  if (!c?.numero) notFound();
  const r = lireReglages();
  const auMarche = c.canal === "marche";
  const enPreparation = c.statut === "payee" || c.statut === "prete";
  const reste = c.totalCents - c.rembourseCents;
  const retractations = retractationsDe(c.id);
  const attendues = retractations.filter((x) => !x.traiteeLe);
  const enDemonstration = c.paiement === "demonstration";
  const cadeau = c.emballageCadeau || Boolean(c.adresse?.destinataire) || Boolean(c.messageCadeau);

  return (
    <div className="g-page">
      <Tete
        titre={auMarche ? `Vente ${c.numero}` : `Commande ${c.numero}`}
        retour={{ href: auMarche ? "/admin/commandes?liste=marche" : "/admin/commandes", nom: auMarche ? "Ventes au marché" : "Commandes" }}
        sous={c.payeeLe && `${PAIEMENTS[c.paiement]}, ${dateHeure(c.payeeLe)} (${ilYa(c.payeeLe)})`}
      >
        <span className="g-boutons">
          <Etat c={c} />
          {enRetard(c, r.boutique.vacances ? 999 : r.boutique.delaiJours) && <span className="pastille rouge">En retard</span>}
          {c.emballageCadeau && <span className="pastille">Cadeau</span>}
          {c.modeLivraison === "retrait" && <span className="pastille blanche">Vient la chercher</span>}
        </span>
      </Tete>

      <div className="g-pile">
        {attendues.map((x) => (
          <section key={x.id} className="g-bloc alerte">
            <h2>Rétractation</h2>
            <p>
              Reçue le {dateLongue(x.recueLe)}. <strong>{x.nom}</strong> renvoie&nbsp;: {x.lignes.map((l) => nommer(l.quantite, l.nom)).join(", ")}.{x.motif && ` «\u00a0${x.motif}\u00a0»`}
            </p>
            <p>Rendez l’argent quand le colis est revenu, ou quand le client prouve qu’il l’a envoyé. Au plus tard le {dateLongue(new Date(x.recueLe.getTime() + 14 * 86_400_000))}, sauf si vous attendez encore le colis.</p>
            <RendreArgent
              id={c.id}
              propose={enSaisie(montantARendre(c, x.lignes))}
              maximum={prix(reste)}
              lignes={x.lignes.map((l) => l.ligneId)}
              retractation={x.id}
              enDemonstration={enDemonstration}
            />
            <ClasserRetractation id={x.id} />
          </section>
        ))}

        {!auMarche && c.statut !== "payee" && <AFaire c={c} />}

        {c.noteClient && (
          <section className="g-bloc soleil">
            <h2>{c.prenom} vous écrit</h2>
            <p>{c.noteClient}</p>
          </section>
        )}

        <section className="g-bloc">
          <h2>{enPreparation ? "À mettre dans la boîte" : "Dedans"}</h2>
          <Contenu c={c} aCocher={enPreparation} />
        </section>

        {cadeau && (
          <section className="g-bloc soleil">
            <h2>C’est un cadeau</h2>
            {c.emballageCadeau && <Cocher cle={`${c.id}-emballage`}>Emballer en cadeau</Cocher>}
            {c.adresse?.destinataire && <p>Il part directement chez {c.adresse.destinataire}. Ne mettez ni facture ni prix dans la boîte.</p>}
            {c.messageCadeau && (
              <>
                <p>Le mot à recopier à la main&nbsp;:</p>
                <p className={`main ${s.mot}`}>{c.messageCadeau}</p>
              </>
            )}
          </section>
        )}

        {/* Tant qu'il faut préparer, la page suit l'ordre des gestes : lire, sortir, emballer, envoyer. */}
        {!auMarche && c.statut === "payee" && <AFaire c={c} />}

        {!auMarche && (
          <div className="g-colonnes deux">
            <section className="g-bloc">
              <h2>{c.modeLivraison === "retrait" ? "Vient la chercher" : c.modeLivraison === "relais" ? "Au point relais" : "À envoyer à"}</h2>
              {c.modeLivraison === "retrait" ? (
                <p>{r.livraison.retraitTexte}</p>
              ) : (
                <>
                  <address className={s.adresse}>
                    <strong>{nomSurColis(c)}</strong>
                    {(c.modeLivraison === "relais" ? [`${nomTransporteur(c.relais?.transporteur ?? "")}\u00a0: ${c.relais?.nom ?? ""}`, ...lignesRelais(c.relais).slice(1)] : lignesAdresse(c.adresse)).map((l) => (
                      <span key={l}>
                        {l}
                        <br />
                      </span>
                    ))}
                  </address>
                  {c.modeLivraison === "domicile" && <Copier texte={[nomSurColis(c), ...lignesAdresse(c.adresse)].join("\n")}>Copier l’adresse</Copier>}
                  {c.modeLivraison === "relais" && <p className="discret">Son adresse à la maison&nbsp;: {lignesAdresse(c.adresse).join(", ")}.</p>}
                </>
              )}
            </section>
            <section className="g-bloc">
              <h2>
                {c.prenom} {c.nom}
              </h2>
              <p style={{ overflowWrap: "anywhere" }}>{c.email}</p>
              <div className="g-coordonnees">
                <a className="bouton petit clair" href={`mailto:${c.email}?subject=${encodeURIComponent(`Votre commande n°\u00a0${c.numero}`)}`}>
                  <Icone nom="enveloppe" taille={22} />
                  Écrire
                </a>
                {c.telephone && (
                  <a className="bouton petit clair" href={`tel:${telephoneInternational(c.telephone, c.adresse?.pays ?? "BE") ?? c.telephone.replace(/[^+\d]/g, "")}`}>
                    <Icone nom="telephone" taille={22} />
                    {c.telephone}
                  </a>
                )}
              </div>
            </section>
          </div>
        )}

        {!auMarche && <ACorriger c={c} />}

        <div className="g-colonnes deux">
          <section className="g-bloc">
            <h2>Le compte</h2>
            <Totaux c={c} />
          </section>
          <section className="g-bloc">
            <h2>Papiers</h2>
            <div className="g-boutons">
              {!auMarche && (
                <Papier href={`/api/gestion/commandes/${c.id}/preparation`} nom={`commande-${c.numero}.pdf`}>
                  Fiche de préparation
                </Papier>
              )}
              {c.colisId && (
                <Papier href={`/api/gestion/commandes/${c.id}/etiquette`} nom={`etiquette-${c.numero}.pdf`}>
                  Étiquette
                </Papier>
              )}
              {c.factures.map((f) => (
                <Papier key={f.id} href={`/api/gestion/commandes/${c.id}/${f.numero}`} nom={`${f.numero}.pdf`} icone="liste">
                  {f.type === "facture" ? "Facture" : "Note de crédit"} {f.numero}
                </Papier>
              ))}
            </div>
            <p className="discret">{auMarche ? "Pas de facture pour une vente au marché\u00a0: elle est dans l’export des ventes." : `${c.prenom} a déjà reçu sa facture par mail.`}</p>
          </section>
        </div>

        {!auMarche && (
          <section className="g-bloc">
            <NotePourMoi id={c.id} note={c.noteInterne} />
          </section>
        )}

        {auMarche && c.statut === "livree" && (
          <Bouton action={annulerVente.bind(null, c.id)} className="bouton clair" icone="retour" question="Annuler cette vente&nbsp;? Les bijoux reviennent dans le stock." oui="Oui, annuler">
            Je me suis trompée, annuler
          </Bouton>
        )}

        {!auMarche && reste > 0 && attendues.length === 0 && (
          <details className="g-plus">
            <summary>Rendre de l’argent</summary>
            <RendreArgent id={c.id} propose={enSaisie(reste)} maximum={prix(reste)} enDemonstration={enDemonstration} />
          </details>
        )}

        {!auMarche && c.modeLivraison !== "retrait" && ["expediee", "livree"].includes(c.statut) && attendues.length === 0 && (
          <Bouton action={colisRevenu.bind(null, c.id)} className="lien-simple" question="Le transporteur vous l’a rapporté&nbsp;? La commande revient dans «&nbsp;À préparer&nbsp;», et vous ferez une nouvelle étiquette." oui="Oui, le renvoyer">
            Le colis est revenu, je le renvoie
          </Bouton>
        )}

        {!auMarche && ["prete", "expediee", "livree"].includes(c.statut) && (
          <Bouton action={revenirEnArriere.bind(null, c.id)} className="lien-simple" question="Remettre cette commande dans «&nbsp;À préparer&nbsp;»&nbsp;? Aucun mail ne part.">
            Fausse manœuvre&nbsp;: la remettre à préparer
          </Bouton>
        )}
      </div>
    </div>
  );
}

/** Le tiroir où l'on corrige ce que le client a mal écrit. */
function ACorriger({ c }: { c: CommandeComplete }) {
  const { email, telephone, prenom, nom, adresse, relais } = c;
  const modifiable = colisCorrigeable(c);
  const enPreparation = c.statut === "payee" || c.statut === "prete";
  return (
    <Corriger
      id={c.id}
      valeurs={{
        email,
        telephone,
        prenom,
        nom,
        destinataire: adresse?.destinataire ?? "",
        rue: adresse?.rue ?? "",
        numero: adresse?.numero ?? "",
        boite: adresse?.boite ?? "",
        codePostal: adresse?.codePostal ?? "",
        ville: adresse?.ville ?? "",
      }}
      colis={adresse && modifiable ? { pays: adresse.pays, enRelais: c.modeLivraison === "relais", relais, cadeau: Boolean(adresse.destinataire) } : null}
      pourquoi={
        !adresse || modifiable
          ? undefined
          : enPreparation
            ? "L’étiquette porte déjà l’adresse. Pour la changer, annulez d’abord l’étiquette."
            : c.statut === "expediee"
              ? "Le colis est parti\u00a0: son adresse ne change plus."
              : undefined
      }
    />
  );
}

/** Le prochain geste, et rien que lui. */
function AFaire({ c }: { c: CommandeComplete }) {
  const { livraison } = lireReglages();
  if (c.statut === "expediee")
    return (
      <section className="g-bloc pomme">
        <h2>En route</h2>
        <p>
          Partie {c.expedieeLe && `le ${dateLongue(c.expedieeLe)}`}
          {c.transporteur && ` avec ${c.transporteur}`}.{c.numeroSuivi && ` Suivi\u00a0: ${c.numeroSuivi}.`}
        </p>
        <div className="g-boutons">
          {c.lienSuivi && (
            <a className="bouton petit clair" href={c.lienSuivi} target="_blank" rel="noopener noreferrer">
              <Icone nom="camion" taille={22} />
              Voir où il est
            </a>
          )}
          <Bouton action={remettre.bind(null, c.id)} className="bouton petit clair" icone="coche">
            Il est arrivé
          </Bouton>
        </div>
      </section>
    );
  if (c.statut !== "payee" && c.statut !== "prete") return null;

  if (c.modeLivraison === "retrait")
    return (
      <section className="g-bloc pomme">
        <h2>{c.statut === "payee" ? "Quand c’est prêt" : "Elle attend chez vous"}</h2>
        <p>{c.statut === "payee" ? `Quand tout est emballé, ${c.prenom} reçoit un mail pour venir la chercher.` : `${c.prenom} sait que c’est prêt. Fixez le moment ensemble, par mail ou par téléphone.`}</p>
        {c.statut === "payee" ? (
          <Bouton action={direPrete.bind(null, c.id)} icone="coche">
            C’est prêt, prévenir {c.prenom}
          </Bouton>
        ) : (
          <Bouton action={remettre.bind(null, c.id)} icone="coche">
            Je l’ai remise à {c.prenom}
          </Bouton>
        )}
      </section>
    );

  const pays = c.modeLivraison === "relais" ? c.relais?.pays : c.adresse?.pays;
  const zone = livraison.zones.find((z) => z.pays === pays);
  const parSendcloud = sendcloudBranche() && Boolean(c.modeLivraison === "relais" ? zone?.optionRelais : zone?.optionDomicile);

  if (c.colisId)
    return (
      <section className="g-bloc pomme">
        <h2>L’étiquette est prête</h2>
        <p>
          Imprimez-la, collez-la, déposez le colis{c.transporteur && ` chez ${c.transporteur}`}. Ensuite, prévenez {c.prenom}.
        </p>
        <Papier href={`/api/gestion/commandes/${c.id}/etiquette`} nom={`etiquette-${c.numero}.pdf`} className="bouton soleil">
          Ouvrir l’étiquette
        </Papier>
        <Expedier id={c.id} prenom={c.prenom} simple />
        <Bouton action={jeterEtiquette.bind(null, c.id)} className="lien-simple" question="Annuler cette étiquette chez Sendcloud&nbsp;?" oui="Oui, annuler">
          Annuler l’étiquette
        </Bouton>
      </section>
    );

  return (
    <section className="g-bloc pomme">
      <h2>L’envoyer</h2>
      {parSendcloud ? (
        <>
          <p>Emballez tout, puis demandez l’étiquette. Elle est déjà remplie.</p>
          <Bouton action={faireEtiquette.bind(null, c.id)} icone="imprimante">
            Faire l’étiquette
          </Bouton>
          <details className="g-plus">
            <summary>L’envoyer autrement</summary>
            <Expedier id={c.id} prenom={c.prenom} />
          </details>
        </>
      ) : (
        <>
          <p>Emballez tout et postez le colis. Le numéro de suivi est sur le reçu.</p>
          {c.statut === "payee" && (
            <Bouton action={direPrete.bind(null, c.id)} className="bouton petit clair" icone="coche">
              Emballée, à poster plus tard
            </Bouton>
          )}
          <Expedier id={c.id} prenom={c.prenom} />
        </>
      )}
    </section>
  );
}

/** Ce qu'il y a dans la boîte. Pour un collier composé, la recette complète, à cocher en enfilant. */
function Contenu({ c, aCocher }: { c: CommandeComplete; aCocher: boolean }) {
  const ids = [...new Set(c.lignes.flatMap((l) => l.details?.suite.map((x) => x.id) ?? []))];
  const parId = new Map(ids.length ? bd().select().from(t.fournitures).where(inArray(t.fournitures.id, ids)).all().map((f) => [f.id, f]) : []);
  const perle = (id: number, cle: string) => {
    const f = parId.get(id);
    return f ? <DessinPerle f={f} cle={cle} taille={32} /> : <span style={{ width: 32 }} />;
  };
  return (
    <ul className={s.colis}>
      {c.lignes.map((l) => {
        const titre = (
          <span className={s.article}>
            <img src={l.photo ? cheminPhoto(l.photo, 400) : "/marque/pot.svg"} alt="" width={84} height={84} />
            <span>
              <strong>{nommer(l.quantite, l.nom)}</strong>
              <br />
              <span className="discret">{l.genre === "creation" ? "Composé dans l’atelier\u00a0: la recette est dessous" : prix(l.prixCents)}</span>
            </span>
          </span>
        );
        return (
          <li key={l.id}>
            {aCocher ? <Cocher cle={`${c.id}-${l.id}`}>{titre}</Cocher> : titre}
            {l.details && (
              <div className={s.recette}>
                <h3>Sortir des bocaux</h3>
                <ul className={s.pieces}>
                  {l.details.aPreparer.map((x) => (
                    <li key={x.id}>
                      {perle(x.id, `p${l.id}-${x.id}`)}
                      {quantiteDe(x.nombre, x.nom)}
                    </li>
                  ))}
                  <li>
                    {l.details.longueurCm}&nbsp;cm de {l.details.fil}
                  </li>
                  <li>{l.details.fermoir}</li>
                  {l.details.pendentif && <li>{l.details.pendentif}</li>}
                </ul>
                <h3>Enfiler, de gauche à droite</h3>
                <ol className={s.suite}>
                  {l.details.suite.map((x, i) => {
                    const groupe = (
                      <span className={s.perle}>
                        {perle(x.id, `s${l.id}-${i}`)}
                        <span>
                          {x.nombre > 1 && <strong>{x.nombre}&nbsp;×&nbsp;</strong>}
                          {x.nom}
                        </span>
                      </span>
                    );
                    return <li key={i}>{aCocher ? <Cocher cle={`${c.id}-${l.id}-${i}`}>{groupe}</Cocher> : groupe}</li>;
                  })}
                </ol>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Totaux({ c }: { c: CommandeComplete }) {
  const lignes: [string, number][] = [
    ["Bijoux", c.sousTotalCents],
    ...(c.remiseCents ? ([[c.code ? `Code ${c.code}` : "Réduction", -c.remiseCents]] as [string, number][]) : []),
    ...(c.emballageCents ? ([["Emballage cadeau", c.emballageCents]] as [string, number][]) : []),
    ...(c.canal === "site" ? ([["Livraison", c.livraisonCents]] as [string, number][]) : []),
  ];
  return (
    <dl className={s.totaux}>
      {lignes.map(([mot, cents]) => (
        <div key={mot}>
          <dt>{mot}</dt>
          <dd>{prixExact(cents)}</dd>
        </div>
      ))}
      <div className={s.somme}>
        <dt>Total</dt>
        <dd>{prixExact(c.totalCents)}</dd>
      </div>
      <div className="discret">
        <dt>Dont TVA {c.tauxTva / 100} %</dt>
        <dd>{prixExact(c.tvaCents)}</dd>
      </div>
      {c.rembourseCents > 0 && (
        <div>
          <dt>Déjà rendu</dt>
          <dd>{prixExact(-c.rembourseCents)}</dd>
        </div>
      )}
    </dl>
  );
}
