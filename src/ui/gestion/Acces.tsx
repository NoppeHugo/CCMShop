"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { choisirAcces, demanderLien, seConnecter } from "@/actions/gestion/acces";

function Email({ valeur }: { valeur?: string }) {
  const id = useId();
  return (
    <div className="champ">
      <label htmlFor={id}>Votre adresse mail</label>
      <input id={id} name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required defaultValue={valeur} />
    </div>
  );
}

/** Le mot de passe se montre d'un geste : taper à l'aveugle sur un téléphone, c'est se tromper. */
function MotDePasse({ nouveau = false }: { nouveau?: boolean }) {
  const id = useId();
  const [visible, setVisible] = useState(nouveau);
  return (
    <div className="champ">
      <label htmlFor={id}>{nouveau ? "Votre nouveau mot de passe" : "Votre mot de passe"}</label>
      <input id={id} name="motDePasse" type={visible ? "text" : "password"} autoComplete={nouveau ? "new-password" : "current-password"} autoCapitalize="none" spellCheck={false} minLength={nouveau ? 10 : undefined} required />
      <label className="case">
        <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
        Montrer ce que j&apos;écris
      </label>
      {nouveau && <p className="aide">Dix caractères au moins. Trois mots au hasard, faciles à retenir pour vous, c&apos;est parfait.</p>}
    </div>
  );
}

const Message = ({ etat }: { etat: { ok: boolean; message: string } | null }) =>
  etat && (
    <p className={etat.ok ? "avis" : "erreur"} role={etat.ok ? "status" : "alert"}>
      {etat.message}
    </p>
  );

export function Connexion() {
  const [etat, envoyer, enCours] = useActionState(seConnecter, null);
  return (
    <form action={envoyer} className="rangee">
      <Email key={etat?.email} valeur={etat?.email} />
      <MotDePasse />
      <Message etat={etat} />
      <button className="bouton" aria-busy={enCours}>
        Ouvrir la boutique
      </button>
      <Link href="/admin/oubli" className="lien-simple">
        J&apos;ai oublié mon mot de passe
      </Link>
    </form>
  );
}

export function Oubli() {
  const [etat, envoyer, enCours] = useActionState(demanderLien, null);
  if (etat?.ok) return <Message etat={etat} />;
  return (
    <form action={envoyer} className="rangee">
      <Email key={etat?.email} valeur={etat?.email} />
      <Message etat={etat} />
      <button className="bouton" aria-busy={enCours}>
        Recevoir un lien
      </button>
    </form>
  );
}

export function Bienvenue({ jeton, email }: { jeton: string; email: string }) {
  const [etat, envoyer, enCours] = useActionState(choisirAcces.bind(null, jeton), null);
  return (
    <form action={envoyer} className="rangee">
      {/* Pour que le téléphone retienne la bonne adresse avec le mot de passe. */}
      <input className="lecteur-seul" type="email" name="email" autoComplete="username" value={email} readOnly tabIndex={-1} aria-hidden="true" />
      <MotDePasse nouveau />
      <Message etat={etat} />
      <button className="bouton" aria-busy={enCours}>
        C&apos;est mon mot de passe
      </button>
    </form>
  );
}
