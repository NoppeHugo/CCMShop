"use client";

import { effacerMessage, lireMessage } from "@/actions/gestion/messages";
import { Icone } from "@/ui/icones";
import { Bouton } from "./Bouton";
import { Copier } from "./Copier";
import { useAction } from "./useAction";
import s from "./Messages.module.css";

export type MessageRecu = { id: number; nom: string; email: string; sujet: string; message: string; quand: string; lu: boolean };

const reponse = (m: MessageRecu) => {
  const cite = m.message
    .split("\n")
    .map((l) => `> ${l}`)
    .join("\r\n");
  // Une adresse trop longue ne s'ouvre pas sur certains téléphones : on ne recopie que le début.
  const corps = `Bonjour ${m.nom},\r\n\r\n\r\n\r\nSylvie\r\n\r\n${cite.length > 1200 ? `${cite.slice(0, 1200)}…` : cite}`;
  return `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${m.sujet}`)}&body=${encodeURIComponent(corps)}`;
};

/** Une pile de lettres. On en ouvre une, elle est lue. */
export const Messages = ({ messages }: { messages: MessageRecu[] }) => (
  <ul className={s.pile}>
    {messages.map((m) => (
      <Lettre key={m.id} m={m} />
    ))}
  </ul>
);

function Lettre({ m }: { m: MessageRecu }) {
  const { lancer } = useAction(lireMessage);
  return (
    <li>
      <details className={s.lettre} data-nouveau={!m.lu || undefined} onToggle={(e) => e.currentTarget.open && !m.lu && lancer(m.id)}>
        <summary>
          <span className={s.perle} aria-hidden="true" />
          <span>
            <strong>
              {m.nom}
              {!m.lu && <span className="lecteur-seul"> (nouveau)</span>}
            </strong>
            <span className="discret">{m.sujet}</span>
          </span>
          <span className={`discret ${s.quand}`}>{m.quand}</span>
        </summary>
        <div className={s.feuille}>
          <p className={s.texte}>{m.message}</p>
          <p className="discret">{m.email}</p>
          <div className="g-boutons">
            <a href={reponse(m)} className="bouton petit">
              <Icone nom="enveloppe" taille={22} />
              Répondre
            </a>
            <Copier texte={m.email}>Copier son adresse</Copier>
            <Bouton action={effacerMessage.bind(null, m.id)} className="lien-simple" question={`Effacer le message de ${m.nom}\u00a0?`} oui="Effacer">
              Effacer
            </Bouton>
          </div>
        </div>
      </details>
    </li>
  );
}
