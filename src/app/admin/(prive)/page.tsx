import type { Metadata } from "next";
import Link from "next/link";
import { stocksBas } from "@/metier/catalogue";
import { listerCommandes } from "@/metier/commandes";
import { lireReglages } from "@/metier/reglages";
import { marcheDuJour, nombreNonLus, retractationsATraiter } from "@/metier/relations";
import { ventesDuJour } from "@/metier/statistiques";
import { enumerer, pluriel, prix } from "@/outils/format";
import { exigerAdmin } from "@/securite/session";
import { mailsBloques, smtpRegle } from "@/services/courriels/file";
import { paiementPossible } from "@/services/paiement";
import { preparatifs } from "@/services/preparatifs";
import { Icone, type NomIcone } from "@/ui/icones";
import { RangCommande } from "@/ui/gestion/Commande";
import { Vide } from "@/ui/gestion/Tete";
import s from "./aujourdhui.module.css";

export const metadata: Metadata = { title: "Aujourd’hui" };

const jour = () => new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", weekday: "long", day: "numeric", month: "long" }).format(new Date());

export default async function Aujourdhui() {
  const u = await exigerAdmin();
  const r = lireReglages();
  const aPreparer = listerCommandes("a_preparer", 100);
  const ventes = ventesDuJour();
  const marche = marcheDuJour();
  const liste = preparatifs(u.id);
  const faits = liste.filter((p) => p.fait).length;
  const bas = stocksBas();
  const nonLus = nombreNonLus();
  const retractations = retractationsATraiter();
  const bloques = smtpRegle() ? mailsBloques().length : 0;
  const delaiJours = r.boutique.vacances ? 999 : r.boutique.delaiJours;

  const aRegarder: { cle: string; icone: NomIcone; titre: string; aide: string; href: string; rouge?: boolean }[] = [
    ...retractations.map(({ retractation: x, numero }) => ({ cle: `r${x.id}`, icone: "retour" as const, titre: `${x.nom} renvoie un bijou`, aide: `Commande ${numero}, à rembourser`, href: `/admin/commandes/${x.commandeId}`, rouge: true })),
    ...(nonLus ? [{ cle: "messages", icone: "message" as const, titre: pluriel(nonLus, "message à lire", "messages à lire"), aide: "Des clients attendent une réponse", href: "/admin/messages" }] : []),
    ...(bas.length ? [{ cle: "stock", icone: "bocal" as const, titre: `Il en reste peu\u00a0: ${enumerer(bas.length > 3 ? [bas[0]!.nom, bas[1]!.nom, `${bas.length - 2} autres`] : bas.map((b) => b.nom))}`, aide: "Voir le stock", href: "/admin/stock?montrer=bas" }] : []),
    ...(bloques ? [{ cle: "mails", icone: "enveloppe" as const, titre: pluriel(bloques, "mail n’est pas parti", "mails ne sont pas partis"), aide: "Voir pourquoi, et les renvoyer", href: "/admin/reglages/branchements", rouge: true }] : []),
    ...(!paiementPossible() ? [{ cle: "paiement", icone: "cle" as const, titre: "Personne ne peut payer pour l’instant", aide: "Les paiements ne sont pas branchés", href: "/admin/reglages/branchements", rouge: true }] : []),
    ...(!r.boutique.ouverte ? [{ cle: "fermee", icone: "porte" as const, titre: "La boutique est fermée", aide: "On ne peut pas commander en ligne", href: "/admin/reglages/boutique", rouge: true }] : []),
    ...(r.boutique.vacances ? [{ cle: "vacances", icone: "drapeau" as const, titre: "Vous êtes en vacances", aide: "Un mot prévient les clients en haut du site", href: "/admin/reglages/boutique" }] : []),
  ];

  return (
    <div className="g-page">
      <header className="g-tete">
        <p className={`main ${s.jour}`}>{jour()}</p>
        <h1>Bonjour {u.nom}</h1>
      </header>

      <div className="g-pile">
        {marche && (
          <Link href="/admin/marche" className={`g-bloc soleil ${s.marche}`}>
            <Icone nom="caisse" taille={40} />
            <span>
              <strong>Vous êtes au marché&nbsp;: {marche.nom}</strong>
              <span className="discret">Ouvrir la caisse</span>
            </span>
            <Icone nom="droite" />
          </Link>
        )}

        <section className="g-pile serree" aria-labelledby="a-preparer">
          {aPreparer.length > 0 ? (
            <>
              <h2 id="a-preparer">{pluriel(aPreparer.length, "commande")} à préparer</h2>
              <ul className="g-liste">
                {aPreparer.slice(0, 6).map((c) => (
                  <RangCommande key={c.id} c={c} delaiJours={delaiJours} />
                ))}
              </ul>
              {aPreparer.length > 6 && (
                <Link href="/admin/commandes" className="lien-simple">
                  Voir les {aPreparer.length - 6} autres
                </Link>
              )}
            </>
          ) : (
            <Vide mot="Rien à préparer. Vous pouvez enfiler tranquille." />
          )}
        </section>

        {aRegarder.length > 0 && (
          <section className="g-pile serree" aria-labelledby="a-regarder">
            <h2 id="a-regarder">À regarder</h2>
            <ul className="g-liste">
              {aRegarder.map((x) => (
                <li key={x.cle}>
                  <Link href={x.href} className="g-rang">
                    <span className={s.bille} data-rouge={x.rouge}>
                      <Icone nom={x.icone} />
                    </span>
                    <span>
                      <strong>{x.titre}</strong>
                      <span className="discret">{x.aide}</span>
                    </span>
                    <Icone nom="droite" taille={20} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className={s.raccourcis} aria-label="Raccourcis">
          <Raccourci href="/admin/bijoux/nouveau" icone="photo" mot="Ajouter un bijou" />
          <Raccourci href="/admin/marche" icone="caisse" mot="Vendre au marché" />
          <Raccourci href="/admin/stock" icone="liste" mot="Compter le stock" />
          <Raccourci href="/admin/cartes" icone="qr" mot="Montrer un QR code" />
        </section>

        {ventes.nombre > 0 && (
          <Link href="/admin/chiffres" className={`g-bloc ${s.ventes}`}>
            <span>
              <strong>Vendu aujourd’hui</strong>
              <span className="discret">
                {[ventes.siteCents > 0 && `${prix(ventes.siteCents)} sur le site`, ventes.marcheCents > 0 && `${prix(ventes.marcheCents)} au marché`].filter(Boolean).join(", ")}
              </span>
            </span>
            <span className={`prix ${s.montant}`}>{prix(ventes.siteCents + ventes.marcheCents)}</span>
          </Link>
        )}

        {faits < liste.length && (
          <details className={`g-plus ${s.preparatifs}`} open={faits < 6}>
            <summary>
              <span>
                Avant d’ouvrir&nbsp;: {faits} sur {liste.length}
                <Fil faits={liste.map((p) => p.fait)} />
              </span>
            </summary>
            <ul>
              {liste
                .toSorted((a, b) => Number(a.fait) - Number(b.fait))
                .map((p) => (
                  <li key={p.cle} data-fait={p.fait || undefined}>
                    <Link href={p.lien}>
                      <span className={s.perle} aria-hidden="true">
                        {p.fait && <Icone nom="coche" taille={18} />}
                      </span>
                      <span>
                        <strong>
                          {p.titre}
                          {p.fait && <span className="lecteur-seul"> (fait)</span>}
                        </strong>
                        {!p.fait && <span className="discret">{p.aide}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}

const Raccourci = ({ href, icone, mot }: { href: string; icone: NomIcone; mot: string }) => (
  <Link href={href}>
    <Icone nom={icone} taille={30} />
    {mot}
  </Link>
);

/** Chaque point réglé enfile une perle. */
const Fil = ({ faits }: { faits: boolean[] }) => (
  <span className={s.fil} aria-hidden="true">
    {faits
      .toSorted((a, b) => Number(b) - Number(a))
      .map((f, i) => (
        <i key={i} data-fait={f || undefined} />
      ))}
  </span>
);
