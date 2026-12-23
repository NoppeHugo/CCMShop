import type { Metadata } from "next";
import { listerMessages } from "@/metier/relations";
import { ilYa } from "@/outils/format";
import { exigerAdmin } from "@/securite/session";
import { Messages } from "@/ui/gestion/Messages";
import { Tete, Vide } from "@/ui/gestion/Tete";

export const metadata: Metadata = { title: "Messages reçus" };

export default async function PageMessages() {
  await exigerAdmin();
  const messages = listerMessages(200);
  return (
    <div className="g-page">
      <Tete titre="Messages reçus" sous={messages.length > 0 && "Ce que les clients écrivent depuis la page Contact. Votre réponse part de votre propre boîte mail."} />
      {messages.length === 0 ? (
        <Vide mot="Pas de message. Quand un client écrit, ça arrive ici, dans vos mails et sur votre téléphone." />
      ) : (
        <Messages messages={messages.map((m) => ({ id: m.id, nom: m.nom, email: m.email, sujet: m.sujet, message: m.message, quand: ilYa(m.creeLe), lu: m.luLe !== null }))} />
      )}
    </div>
  );
}
