"use client";

import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import type { Rvb } from "@/outils/couleur";
import { blanchir, correctionBlanc, couleurDuFond, detourer, palette, profondeur, trouverPerle, type Cercle, type Pixels, type Trouvaille } from "@/outils/palette";
import { Icone } from "@/ui/icones";
import { Interrupteur } from "./champs";
import s from "./Recadrage.module.css";

/** Copie de travail, copie pour chercher la perle, image finale. */
const [GRAND, PETIT, SORTIE] = [1600, 200, 560];
/** Part de la vue que prend le cercle. */
const PART = 0.8;
const INTACT: Rvb = [1, 1, 1];

type Photo = { toile: HTMLCanvasElement; url: string; petit: Pixels; k: number; fond: Rvb; blanc: Rvb; trouvee: Trouvaille | null };

function copie(image: CanvasImageSource, l: number, h: number, cote: number) {
  const k = Math.min(1, cote / Math.max(l, h));
  const toile = document.createElement("canvas");
  [toile.width, toile.height] = [Math.round(l * k), Math.round(h * k)];
  toile.getContext("2d", { willReadFrequently: true })!.drawImage(image, 0, 0, toile.width, toile.height);
  return toile;
}

const enFichier = (toile: HTMLCanvasElement) => new Promise<Blob>((ok, non) => toile.toBlob((b) => (b ? ok(b) : non(new Error("Image vide"))), "image/jpeg", 0.92));

async function ouvrir(source: Blob): Promise<{ photo: Photo; cercle: Cercle; angle: number }> {
  const image = await createImageBitmap(source, { imageOrientation: "from-image" });
  const toile = copie(image, image.width, image.height, GRAND);
  image.close();
  const reduite = copie(toile, toile.width, toile.height, PETIT);
  const petit = reduite.getContext("2d")!.getImageData(0, 0, reduite.width, reduite.height);
  const k = reduite.width / toile.width;
  const fond = couleurDuFond(petit);
  const trouvee = trouverPerle(petit);
  const cercle = trouvee ? { x: trouvee.x / k, y: trouvee.y / k, r: trouvee.r / k } : { x: toile.width / 2, y: toile.height / 2, r: Math.min(toile.width, toile.height) * 0.3 };
  return { photo: { toile, url: URL.createObjectURL(await enFichier(toile)), petit, k, fond, blanc: correctionBlanc(fond), trouvee }, cercle, angle: trouvee?.angle ?? 0 };
}

/** Le tour de la perle, s'il a été trouvé et que le cercle est resté dessus. Sinon, on se fie au cercle. */
function tour({ trouvee, k }: Photo, c: Cercle): (x: number, y: number) => number {
  const suivi = trouvee && Math.hypot(trouvee.x - c.x * k, trouvee.y - c.y * k) < trouvee.r * 0.3 && Math.abs(Math.log((c.r * k) / trouvee.r)) < 0.35;
  return suivi ? profondeur(trouvee.contour) : (x, y) => c.r * k - Math.hypot(x - c.x * k, y - c.y * k);
}

/** Découpe la perle bien droite, sous une lumière blanche, sans le papier autour. */
function decouper(photo: Photo, c: Cercle, angle: number, blanc: Rvb, couleur: string) {
  const { toile, fond, k } = photo;
  const sortie = document.createElement("canvas");
  sortie.width = sortie.height = SORTIE;
  const g = sortie.getContext("2d", { willReadFrequently: true })!;
  const e = SORTIE / 2 / (c.r * 0.97);
  g.fillStyle = `rgb(${fond.join()})`;
  g.fillRect(0, 0, SORTIE, SORTIE);
  g.translate(SORTIE / 2, SORTIE / 2);
  g.rotate((angle * Math.PI) / 180);
  g.scale(e, e);
  g.translate(-c.x, -c.y);
  g.drawImage(toile, 0, 0);
  const pixels = g.getImageData(0, 0, SORTIE, SORTIE);
  blanchir(pixels, blanc);
  // Chaque pixel de la découpe retrouve sa place dans la copie où la perle a été cherchée.
  const dedans = tour(photo, c);
  const [cos, sin] = [Math.cos((-angle * Math.PI) / 180) / e, Math.sin((-angle * Math.PI) / 180) / e];
  const milieu = SORTIE / 2;
  detourer(pixels, (x, y) => (dedans((c.x + (x - milieu) * cos - (y - milieu) * sin) * k, (c.y + (x - milieu) * sin + (y - milieu) * cos) * k) / k) * e, couleur);
  g.putImageData(pixels, 0, 0);
  return enFichier(sortie);
}

type Proprietes = {
  source: Blob;
  fini: (image: Blob, couleurs: string[]) => void;
  annuler: () => void;
};

/**
 * Cadrer la perle : la boutique l'a déjà cherchée, il reste à vérifier.
 * La photo glisse sous un cercle fixe, comme pour choisir un portrait.
 */
export function Recadrage({ source, fini, annuler }: Proprietes) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [rate, setRate] = useState(false);
  const [c, setC] = useState<Cercle>({ x: 0, y: 0, r: 1 });
  const [angle, setAngle] = useState(0);
  const [corriger, setCorriger] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const doigts = useRef(new Map<number, { x: number; y: number }>());
  const id = useId();

  useEffect(() => {
    let quitte = false;
    let url = "";
    ouvrir(source)
      .then(({ photo, cercle, angle }) => {
        url = photo.url;
        if (quitte) return URL.revokeObjectURL(url);
        setPhoto(photo);
        setC(cercle);
        setAngle(angle);
      })
      .catch(() => !quitte && setRate(true));
    return () => {
      quitte = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [source]);

  const blanc = photo && corriger ? photo.blanc : INTACT;
  const pose = useDeferredValue(c);
  const couleurs = useMemo(() => (photo ? palette(photo.petit, { x: pose.x * photo.k, y: pose.y * photo.k, r: pose.r * photo.k }, { blanc, dedans: tour(photo, pose) }).map((t) => t.couleur) : []), [photo, pose, blanc]);

  if (rate)
    return (
      <div className="avis alerte">
        <p>Cette image n’a pas pu être lue. Prenez une nouvelle photo, ou choisissez une capture d’écran de celle-ci.</p>
        <button type="button" className="lien-simple" onClick={annuler}>
          D’accord
        </button>
      </div>
    );
  if (!photo)
    return (
      <div className={s.vue} role="status">
        <span className="g-attente" style={{ padding: 0 }}>
          <span />
          <span />
          <span />
          <span className="lecteur-seul">On cherche la perle</span>
        </span>
      </div>
    );

  const [L, H] = [photo.toile.width, photo.toile.height];
  const [petit, grand] = [Math.min(L, H) * 0.015, Math.max(L, H) * 0.6];
  const borner = (v: Cercle): Cercle => ({ x: Math.min(L, Math.max(0, v.x)), y: Math.min(H, Math.max(0, v.y)), r: Math.min(grand, Math.max(petit, v.r)) });
  /** Un déplacement à l'écran, ramené dans la photo, qu'elle soit tournée ou non. */
  const glisser = (dx: number, dy: number) => {
    const a = (-angle * Math.PI) / 180;
    setC((v) => borner({ ...v, x: v.x - (dx * Math.cos(a) - dy * Math.sin(a)), y: v.y - (dx * Math.sin(a) + dy * Math.cos(a)) }));
  };
  const bouger = (e: React.PointerEvent<HTMLElement>) => {
    const avant = doigts.current.get(e.pointerId);
    if (!avant) return;
    const ici = { x: e.clientX, y: e.clientY };
    const autre = [...doigts.current].find(([cle]) => cle !== e.pointerId)?.[1];
    if (autre) {
      const [d0, d1] = [Math.hypot(avant.x - autre.x, avant.y - autre.y), Math.hypot(ici.x - autre.x, ici.y - autre.y)];
      if (d0 > 8 && d1 > 8) setC((v) => borner({ ...v, r: (v.r * d0) / d1 }));
    } else {
      const parPixel = (2 * c.r) / PART / e.currentTarget.clientWidth;
      glisser((ici.x - avant.x) * parPixel, (ici.y - avant.y) * parPixel);
    }
    doigts.current.set(e.pointerId, ici);
  };
  const lacher = (e: React.PointerEvent) => void doigts.current.delete(e.pointerId);
  const touches = (e: React.KeyboardEvent) => {
    const pas = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!pas) return;
    e.preventDefault();
    glisser((pas[0]! * c.r) / 20, (pas[1]! * c.r) / 20);
  };

  const demi = c.r / PART;
  const taille = (100 * Math.log(grand / c.r)) / Math.log(grand / petit);
  const jaune = photo.blanc.some((v) => Math.abs(v - photo.blanc[1]) > 0.06);

  return (
    <div className={s.recadrage}>
      <p>
        <strong>{photo.trouvee ? "On l’a trouvée. Elle remplit bien le cercle\u00a0?" : "Placez la perle dans le cercle."}</strong>
        <span className="discret">Glissez la photo d’un doigt. Le trait montre où passe le fil.</span>
      </p>
      <div
        className={s.vue}
        role="group"
        tabIndex={0}
        aria-label="Cadrer la perle. Les flèches déplacent la photo."
        onKeyDown={touches}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={bouger}
        onPointerUp={lacher}
        onPointerCancel={lacher}
      >
        <svg viewBox={`${c.x - demi} ${c.y - demi} ${demi * 2} ${demi * 2}`} aria-hidden="true">
          <filter id={`${id}f`} colorInterpolationFilters="sRGB" x="0" y="0" width="1" height="1">
            <feColorMatrix type="matrix" values={`${blanc[0]} 0 0 0 0 0 ${blanc[1]} 0 0 0 0 0 ${blanc[2]} 0 0 0 0 0 1 0`} />
          </filter>
          <image href={photo.url} width={L} height={H} transform={`rotate(${angle} ${c.x} ${c.y})`} filter={blanc === INTACT ? undefined : `url(#${id}f)`} />
        </svg>
        <svg viewBox="-125 -125 250 250" aria-hidden="true" className={s.cache}>
          <path d="M-125 -125H125V125H-125ZM100 0A100 100 0 1 0 -100 0A100 100 0 1 0 100 0Z" fillRule="evenodd" />
          <path d="M-125 0H-100M100 0H125" />
          <circle r="100" />
        </svg>
      </div>
      <div className={s.curseurs}>
        <label>
          <Icone nom="loupe" />
          <span className="lecteur-seul">Rapprocher</span>
          <input type="range" min={0} max={100} step={0.5} value={taille} onChange={(e) => setC((v) => borner({ ...v, r: grand * (petit / grand) ** (Number(e.target.value) / 100) }))} />
        </label>
        <label>
          <Icone nom="repeter" />
          <span className="lecteur-seul">Tourner</span>
          <input type="range" min={-90} max={90} step={1} value={angle} onChange={(e) => setAngle(Number(e.target.value))} />
        </label>
      </div>
      {jaune && <Interrupteur mot="Corriger la lumière" aide="La feuille n’est pas blanche sur la photo&nbsp;: on la remet au blanc." checked={corriger} onChange={(e) => setCorriger(e.target.checked)} />}
      <div className={s.vues}>
        <span>{couleurs.length > 1 ? "Ses couleurs" : "Sa couleur"}</span>
        {couleurs.map((x) => (
          <span key={x} className={s.goutte} style={{ backgroundColor: x }} />
        ))}
      </div>
      <div className="g-boutons">
        <button
          type="button"
          className="bouton"
          disabled={enCours || couleurs.length === 0}
          onClick={async () => {
            setEnCours(true);
            try {
              fini(await decouper(photo, c, angle, blanc, couleurs[0]!), couleurs);
            } catch {
              setRate(true);
            }
          }}
        >
          <Icone nom="coche" />
          C’est bien elle
        </button>
        <button type="button" className="bouton clair" onClick={annuler}>
          Annuler
        </button>
      </div>
    </div>
  );
}
