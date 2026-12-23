"use client";

import { useEffect, useState } from "react";
import { abonnerCetAppareil, essayerNotification, oublierCetAppareil } from "@/actions/gestion/branchements";
import { annoncer } from "@/ui/Bulle";
import { Icone } from "@/ui/icones";
import { Bouton } from "./Bouton";
import { abonnementActuel, abonner, installer, regarderAppareil, useInvitation, type Appareil } from "./appareil";
import s from "./Telephone.module.css";

async function lire() {
  const abonnement = await abonnementActuel().catch(() => null);
  return { abonnement, appareil: regarderAppareil(), sonne: abonnement !== null && Notification.permission === "granted" };
}

/** Deux étapes, enfilées comme des perles. Chacune se coche toute seule. */
export function Telephone({ clePublique, qr }: { clePublique: string; qr: string }) {
  const [vu, setVu] = useState<{ appareil: Appareil; sonne: boolean } | null>(null);
  const [enCours, setEnCours] = useState(false);
  const invitation = useInvitation();

  useEffect(() => {
    void lire().then((r) => {
      setVu(r);
      // La boutique a pu changer de serveur entre-temps : on lui redonne l'adresse de ce téléphone.
      if (r.abonnement && r.sonne) void abonnerCetAppareil(r.abonnement.toJSON()).catch(() => {});
    });
    const revenir = () => document.visibilityState === "visible" && void lire().then(setVu);
    document.addEventListener("visibilitychange", revenir);
    return () => document.removeEventListener("visibilitychange", revenir);
  }, []);

  const allumer = async () => {
    setEnCours(true);
    try {
      const abonnement = await abonner(clePublique);
      if (abonnement === "refuse") annoncer({ texte: "Le téléphone a dit non. Regardez juste au-dessus comment le faire changer d'avis.", genre: "souci" });
      else {
        const r = await abonnerCetAppareil(abonnement);
        if (r.ok) await essayerNotification();
        annoncer(r.ok ? "C'est allumé. Une notification d'essai arrive." : { texte: r.message, genre: "souci" });
      }
    } catch {
      annoncer({ texte: "Le téléphone n'a pas voulu. Fermez l'application, rouvrez-la, et réessayez.", genre: "souci" });
    }
    setVu(await lire());
    setEnCours(false);
  };
  const eteindre = async () => {
    const abonnement = await abonnementActuel();
    if (abonnement) {
      await oublierCetAppareil(abonnement.endpoint);
      await abonnement.unsubscribe();
    }
    annoncer("Ce téléphone ne sonnera plus.");
    setVu(await lire());
  };

  if (!vu) return <div className={s.attente} aria-hidden="true" />;
  const { sonne } = vu;
  const { genre, installee, notifications } = vu.appareil;

  if (genre === "ordinateur" && !sonne)
    return (
      <div className={`g-bloc pomme ${s.ordi}`}>
        <div className={s.qr} dangerouslySetInnerHTML={{ __html: qr }} />
        <div className="g-pile serree">
          <h2>Prenez votre téléphone</h2>
          <p>Visez ce code avec l&apos;appareil photo. La page s&apos;ouvre sur le téléphone, et vous guide pour la suite.</p>
          {notifications !== "impossible" && (
            <button type="button" className="lien-simple" style={{ justifySelf: "start" }} onClick={allumer} disabled={enCours}>
              Recevoir aussi les notifications sur cet ordinateur
            </button>
          )}
        </div>
      </div>
    );

  return (
    <ol className={s.etapes}>
      {genre !== "ordinateur" && (
        <li data-fait={installee || undefined}>
          <Perle n={1} fait={installee} />
          <div className="g-bloc">
            <h2>Poser l&apos;icône sur l&apos;écran</h2>
            {installee ? (
              <p>C&apos;est fait. Vous ouvrez la boutique comme n&apos;importe quelle application.</p>
            ) : genre === "iphone" ? (
              <ol className={s.gestes}>
                <li>
                  Touchez <Icone nom="partage" taille={20} /> <strong>Partager</strong>, en bas de l&apos;écran ou à côté de l&apos;adresse.
                </li>
                <li>
                  Descendez, et touchez <strong>Sur l&apos;écran d&apos;accueil</strong>.
                </li>
                <li>
                  Touchez <strong>Ajouter</strong>. Fermez Safari, et ouvrez la boutique depuis le pot de confiture.
                </li>
                <li>Remettez votre mot de passe. C&apos;est la seule fois.</li>
              </ol>
            ) : invitation ? (
              <button type="button" className="bouton" onClick={() => void installer()}>
                Installer la boutique
              </button>
            ) : (
              <ol className={s.gestes}>
                <li>Touchez les trois points, en haut à droite de Chrome.</li>
                <li>
                  Touchez <strong>Ajouter à l&apos;écran d&apos;accueil</strong>, puis <strong>Installer</strong>.
                </li>
              </ol>
            )}
            {!installee && <img className={s.icone} src="/marque/icone-192.png" alt="" width={192} height={192} />}
          </div>
        </li>
      )}
      <li data-fait={sonne || undefined}>
        <Perle n={2} fait={sonne} />
        <div className="g-bloc">
          <h2>Être prévenue à chaque commande</h2>
          {sonne ? (
            <>
              <p>Ce téléphone sonne à chaque commande, message ou retour.</p>
              <div className="g-boutons">
                <Bouton action={essayerNotification} className="bouton petit" icone="cloche">
                  Faire un essai
                </Bouton>
                <button type="button" className="lien-simple" onClick={() => void eteindre()}>
                  Ne plus sonner ici
                </button>
              </div>
            </>
          ) : notifications === "impossible" ? (
            <p>
              {genre === "iphone" && !installee
                ? "Sur un iPhone, il faut d'abord l'étape 1. Ouvrez ensuite la boutique depuis son icône, et revenez ici\u00a0: Plus, puis Sur le téléphone."
                : genre === "iphone"
                  ? "Cet iPhone est trop ancien, ou pas à jour. Il faut iOS 16.4 au moins\u00a0: Réglages, Général, Mise à jour logicielle."
                  : "Ce navigateur ne sait pas recevoir de notifications. Ouvrez cette page avec Chrome."}
            </p>
          ) : notifications === "bloquees" ? (
            <p>
              Les notifications sont bloquées pour la boutique.{" "}
              {genre === "iphone" ? "Ouvrez Réglages, Notifications, Ma boutique, et allumez-les." : "Gardez le doigt sur l'icône de la boutique, touchez Infos, puis Notifications, et allumez-les."} Puis revenez ici.
            </p>
          ) : (
            <>
              <p>Le téléphone va demander la permission. Répondez Autoriser.</p>
              <button type="button" className="bouton" onClick={() => void allumer()} aria-busy={enCours} disabled={enCours}>
                <Icone nom="cloche" />
                Allumer les notifications
              </button>
            </>
          )}
        </div>
      </li>
    </ol>
  );
}

const Perle = ({ n, fait }: { n: number; fait: boolean }) => (
  <span className={s.perle}>
    {fait ? <Icone nom="coche" taille={24} /> : n}
    {fait && <span className="lecteur-seul">Fait&nbsp;:</span>}
  </span>
);
