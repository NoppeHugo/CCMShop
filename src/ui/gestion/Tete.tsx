import Link from "next/link";
import { Icone } from "@/ui/icones";

/** Le haut d'une page de gestion : d'où l'on vient, où l'on est, ce qu'on peut faire. */
export function Tete({ titre, retour, children, sous }: { titre: string; retour?: { href: string; nom: string }; children?: React.ReactNode; sous?: React.ReactNode }) {
  return (
    <header className="g-tete">
      {retour && (
        <Link href={retour.href} className="g-retour">
          <Icone nom="gauche" taille={22} />
          {retour.nom}
        </Link>
      )}
      <div className="g-titre">
        <h1>{titre}</h1>
        {children}
      </div>
      {sous && <p className="discret">{sous}</p>}
    </header>
  );
}

/** Rien à montrer : on le dit gentiment, avec le pot. */
export const Vide = ({ mot, children }: { mot: string; children?: React.ReactNode }) => (
  <div className="g-vide">
    <img src="/marque/pot.svg" alt="" width={972} height={1032} />
    <p className="main">{mot}</p>
    {children}
  </div>
);
