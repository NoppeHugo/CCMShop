import type { Metadata } from "next";
import Link from "next/link";
import { smtpRegle } from "@/services/courriels/file";
import { Oubli } from "@/ui/gestion/Acces";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function PageOubli() {
  return (
    <>
      <h1>Ça arrive</h1>
      <p>Donnez l&apos;adresse mail de votre accès. Vous recevrez un lien pour choisir un autre mot de passe.</p>
      {!smtpRegle() && process.env.NODE_ENV === "production" && <p className="avis alerte">Les mails de la boutique ne sont pas branchés&nbsp;: le lien ne partira pas. Demandez-le à Hugo.</p>}
      <Oubli />
      <Link href="/admin/connexion" className="lien-simple">
        Revenir à l&apos;entrée
      </Link>
    </>
  );
}
