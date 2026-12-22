"use client";

import { useEffect, useRef, useState } from "react";
import { Icone } from "@/ui/icones";
import s from "./QrPleinEcran.module.css";

export type CarteAMontrer = { svg: string; promesse: string; code: string };

/** Le QR code en grand, à tendre au client. L'écran reste allumé tant qu'il est là. */
export function QrPleinEcran({ carte, mot = "Montrer le QR code", className = "bouton soleil" }: { carte: CarteAMontrer; mot?: string; className?: string }) {
  const [ouvert, setOuvert] = useState(false);
  const boite = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    boite.current?.showModal();
    let veille: { release: () => Promise<void> } | null = null;
    const n = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    void n.wakeLock?.request("screen").then(
      (v) => (veille = v),
      () => {},
    );
    return () => void veille?.release().catch(() => {});
  }, [ouvert]);

  return (
    <>
      <button type="button" className={className} onClick={() => setOuvert(true)}>
        <Icone nom="qr" />
        {mot}
      </button>
      {ouvert && (
        <dialog ref={boite} className={s.ecran} onClose={() => setOuvert(false)} aria-label="QR code à scanner">
          <div className={s.carte}>
            <img src="/marque/pot-decoupe.svg" alt="" width={972} height={1032} />
            <p className={s.promesse}>{carte.promesse}</p>
            <div className={s.qr} dangerouslySetInnerHTML={{ __html: carte.svg }} />
            <p className="main">Visez avec l&apos;appareil photo</p>
            <p className="discret">
              ou le code <strong>{carte.code}</strong> sur la boutique
            </p>
          </div>
          <button type="button" className="bouton clair" onClick={() => boite.current?.close()}>
            <Icone nom="croix" />
            Fermer
          </button>
        </dialog>
      )}
    </>
  );
}
