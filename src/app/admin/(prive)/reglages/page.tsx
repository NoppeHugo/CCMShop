import type { Metadata } from "next";
import Link from "next/link";
import { nombreEssais } from "@/metier/commandes";
import { lireReglages } from "@/metier/reglages";
import { enumerer, NOMS_PAYS, pluriel, prix } from "@/outils/format";
import { listerComptes } from "@/securite/comptes";
import { exigerAdmin } from "@/securite/session";
import { mailsBloques, smtpRegle } from "@/services/courriels/file";
import { sendcloudBranche } from "@/services/envois";
import { exemplesPresents } from "@/services/exemples/installer";
import { stripeBranche, stripeEnTest } from "@/services/paiement";
import { Tete } from "@/ui/gestion/Tete";
import { Icone, type NomIcone } from "@/ui/icones";

export const metadata: Metadata = { title: "Réglages" };

type Rang = { href: string; icone: NomIcone; titre: string; etat: string; souci?: boolean };

/** Chaque ligne dit où l'on en est : souvent, on n'a même pas besoin de l'ouvrir. */
export default async function Reglages() {
  await exigerAdmin();
  const r = lireReglages();
  const e = r.entreprise;
  const pays = r.livraison.zones.filter((z) => z.actif);
  const belgique = pays.find((z) => z.pays === "BE");
  const manque = [!e.rue && "l’adresse", !e.bce && "le numéro d’entreprise", !e.email && "le mail"].filter((x) => x !== false);
  const aBrancher = [(!stripeBranche() || stripeEnTest()) && "les paiements", !smtpRegle() && "les mails", !sendcloudBranche() && "les envois"].filter((x) => x !== false);
  const bloques = smtpRegle() ? mailsBloques().length : 0;
  const rangs: Rang[] = [
    {
      href: "boutique",
      icone: "porte",
      titre: "Ouverture et vacances",
      etat: !r.boutique.ouverte ? "Fermée\u00a0: on ne peut pas commander" : r.boutique.vacances ? "En vacances" : `Ouverte, postée en ${pluriel(r.boutique.delaiJours, "jour")}`,
      souci: !r.boutique.ouverte,
    },
    { href: "livraison", icone: "camion", titre: "Livraison", etat: belgique ? `${enumerer(pays.map((z) => NOMS_PAYS[z.pays]!))}. ${prix(belgique.domicileCents)} en Belgique` : pays.length ? enumerer(pays.map((z) => NOMS_PAYS[z.pays]!)) : "Retrait à l’atelier seulement" },
    { href: "atelier", icone: "collier", titre: "L’atelier en 3D", etat: r.creation.active ? `Ouvert, ${prix(r.creation.mainOeuvreCents)} de main-d’œuvre` : "Fermé" },
    { href: "attentions", icone: "cadeau", titre: "Petites attentions", etat: [r.cadeau.actif && `Emballage à ${prix(r.cadeau.prixCents)}`, r.marketing.merciActif && "mail de remerciement"].filter(Boolean).join(", ") || "Rien pour l’instant" },
    { href: "histoire", icone: "crayon", titre: "Votre histoire", etat: r.histoire.photo ? r.histoire.titre : "Il manque une photo de vous" },
    { href: "entreprise", icone: "maison", titre: "Vos coordonnées", etat: manque.length ? `Il manque ${enumerer(manque)}` : `${e.rue}, ${e.ville}`, souci: manque.length > 0 },
    { href: "acces", icone: "cle", titre: "Qui a accès", etat: enumerer(listerComptes().map((c) => c.nom)) },
    { href: "branchements", icone: "reglage", titre: "Branchements", etat: bloques ? `${pluriel(bloques, "mail bloqué", "mails bloqués")}` : aBrancher.length ? `À brancher\u00a0: ${enumerer(aBrancher)}` : "Tout est branché", souci: bloques > 0 },
    { href: "exemples", icone: "bocal", titre: "Exemples et copies de sécurité", etat: exemplesPresents() ? "Des exemples sont encore dans la boutique" : nombreEssais() > 0 ? "Des commandes d’essai sont encore là" : "Une copie est faite chaque nuit" },
  ];
  return (
    <div className="g-page">
      <Tete titre="Réglages" />
      <ul className="g-liste">
        {rangs.map((x) => (
          <li key={x.href}>
            <Link href={`/admin/reglages/${x.href}`} className="g-rang">
              <Icone nom={x.icone} taille={28} />
              <span>
                <strong>{x.titre}</strong>
                <span className={x.souci ? "erreur" : "discret"}>{x.etat}</span>
              </span>
              <Icone nom="droite" taille={20} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
