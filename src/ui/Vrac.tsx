"use client";

import { useEffect, useRef } from "react";
import { dessinerPiece, enAdresse, type Apparence } from "@/atelier3d/dessin";
import s from "./Vrac.module.css";

type Perle = { x: number; y: number; ax: number; ay: number; r: number; angle: number; image: HTMLImageElement };

const GRAVITE = 0.55;
const PASSES = 7;

/**
 * Les perles en vrac au fond du pot. Elles tombent à l'arrivée, s'empilent, et la souris peut les pousser.
 * Le calcul s'arrête dès que plus rien ne bouge.
 */
export function Vrac({ perles }: { perles: Apparence[] }) {
  const toile = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = toile.current!;
    const c = canvas.getContext("2d");
    const zone = canvas.parentElement!;
    if (!c || perles.length === 0) return;
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const images = perles.map((a, i) => {
      const image = new Image();
      image.src = enAdresse(dessinerPiece(a, { cle: `v${i}`, marge: 0.05 }).replace("<svg ", '<svg width="180" height="180" '));
      return image;
    });

    let [l, h, arrondi] = [0, 0, 0];
    let tas: Perle[] = [];
    let boucle = 0;
    let repos = 0;
    let visible = true;
    const doigt = { x: -999, y: -999, vx: 0, vy: 0, actif: 0 };
    const souris = { x: 0, y: 0, quand: -999 };

    const remplir = () => {
      const echelle = Math.min(1.25, Math.max(0.78, l / 1100));
      // Assez de perles pour couvrir le fond, sans monter jusqu'à l'étiquette.
      const nombre = Math.min(95, Math.round((l * Math.min(h * 0.3, 190)) / (1750 * echelle * echelle)));
      tas = Array.from({ length: nombre }, (_, i) => {
        const a = perles[i % perles.length]!;
        const r = (11 + a.tailleMm * 1.25) * echelle;
        const x = r + Math.random() * (l - r * 2);
        const y = -r - Math.random() * h * 1.4;
        return { x, y, ax: x - (Math.random() - 0.5) * 2, ay: y, r, angle: Math.random() * 6.28, image: images[i % images.length]! };
      });
    };

    const avancer = () => {
      let agitation = 0;
      for (const p of tas) {
        const [vx, vy] = [(p.x - p.ax) * 0.985, (p.y - p.ay) * 0.985];
        [p.ax, p.ay] = [p.x, p.y];
        p.x += vx;
        p.y += vy + GRAVITE;
      }
      for (let k = 0; k < PASSES; k++) {
        for (let i = 0; i < tas.length; i++) {
          const a = tas[i]!;
          for (let j = i + 1; j < tas.length; j++) {
            const b = tas[j]!;
            const [dx, dy] = [b.x - a.x, b.y - a.y];
            const mini = a.r + b.r;
            const d2 = dx * dx + dy * dy;
            if (d2 >= mini * mini || d2 === 0) continue;
            const d = Math.sqrt(d2);
            const pousse = ((mini - d) / d) * 0.5;
            a.x -= dx * pousse;
            a.y -= dy * pousse;
            b.x += dx * pousse;
            b.y += dy * pousse;
          }
          if (doigt.actif > 0) {
            const [dx, dy] = [a.x - doigt.x, a.y - doigt.y];
            const d = Math.hypot(dx, dy) || 1;
            const mini = a.r + 34;
            if (d < mini) {
              a.x += (dx / d) * (mini - d) * 0.5 + doigt.vx * 0.05;
              a.y += (dy / d) * (mini - d) * 0.5 + doigt.vy * 0.05;
            }
          }
          // Les parois du pot, avec ses deux coins ronds.
          a.x = Math.min(l - a.r, Math.max(a.r, a.x));
          if (a.y > h - a.r) {
            a.y = h - a.r;
            a.ax += (a.x - a.ax) * 0.18;
          }
          const cx = a.x < arrondi ? arrondi : a.x > l - arrondi ? l - arrondi : null;
          if (cx !== null && a.y > h - arrondi) {
            const [ex, ey] = [a.x - cx, a.y - (h - arrondi)];
            const d = Math.hypot(ex, ey);
            const maxi = Math.max(1, arrondi - a.r);
            if (d > maxi) {
              a.x = cx + (ex / d) * maxi;
              a.y = h - arrondi + (ey / d) * maxi;
            }
          }
        }
      }
      for (const p of tas) {
        p.angle += (p.x - p.ax) / p.r;
        agitation = Math.max(agitation, Math.abs(p.x - p.ax) + Math.abs(p.y - p.ay));
      }
      doigt.actif--;
      return agitation;
    };

    const peindre = () => {
      c.clearRect(0, 0, l, h);
      for (const p of tas) {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.angle);
        const cote = p.r * 2 * 1.13;
        c.drawImage(p.image, -cote / 2, -cote / 2, cote, cote);
        c.restore();
      }
    };

    const tour = () => {
      const agitation = avancer();
      // Hors de l'écran, elles finissent de tomber sans qu'on les dessine : en remontant, on les retrouve posées.
      if (visible) peindre();
      repos = agitation < 0.35 ? repos + 1 : 0;
      boucle = repos < 45 ? requestAnimationFrame(tour) : 0;
    };
    const reveiller = () => {
      repos = 0;
      if (!boucle && !calme) boucle = requestAnimationFrame(tour);
    };

    const mesurer = () => {
      const boite = canvas.getBoundingClientRect();
      const memeLargeur = Math.abs(boite.width - l) < 2;
      const monte = boite.height - h;
      if (memeLargeur && Math.abs(monte) < 1) return;
      [l, h] = [boite.width, boite.height];
      arrondi = parseFloat(getComputedStyle(zone).borderBottomLeftRadius) || 40;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = l * dpr;
      canvas.height = h * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (memeLargeur) {
        // Au téléphone, la barre d'adresse qui se cache agrandit le pot : le tas suit le fond, il ne retombe pas.
        for (const p of tas) {
          p.y += monte;
          p.ay += monte;
        }
        peindre();
        return;
      }
      remplir();
      if (calme) {
        for (let i = 0; i < 420; i++) avancer();
        peindre();
      } else reveiller();
    };

    let annule = false;
    void Promise.all(images.map((i) => i.decode().catch(() => {}))).then(() => {
      if (!annule) mesurer();
    });

    const pointer = (e: PointerEvent) => {
      // Un doigt sur le pot fait défiler la page : s'il poussait, les perles sauteraient à chaque fois.
      if (e.pointerType !== "mouse") return;
      // Le geste se mesure à l'écran : quand la page défile sous elle, la souris n'a pas bougé, ou à peine tremblé.
      const [dx, dy] = [e.clientX - souris.x, e.clientY - souris.y];
      const chemin = Math.hypot(dx, dy);
      if (chemin < 3) return;
      const suivie = chemin < 200 && e.timeStamp - souris.quand < 120;
      Object.assign(souris, { x: e.clientX, y: e.clientY, quand: e.timeStamp });
      const boite = canvas.getBoundingClientRect();
      Object.assign(doigt, { x: e.clientX - boite.left, y: e.clientY - boite.top, vx: suivie ? dx : 0, vy: suivie ? dy : 0, actif: 6 });
      if (doigt.y > h * 0.35) reveiller();
    };
    const taille = new ResizeObserver(() => l > 0 && mesurer());
    taille.observe(canvas);
    const regard = new IntersectionObserver(([e]) => {
      visible = e!.isIntersecting;
      if (visible) peindre();
    });
    regard.observe(canvas);
    if (!calme) zone.addEventListener("pointermove", pointer, { passive: true });
    return () => {
      annule = true;
      cancelAnimationFrame(boucle);
      taille.disconnect();
      regard.disconnect();
      zone.removeEventListener("pointermove", pointer);
    };
  }, [perles]);

  return <canvas ref={toile} className={s.toile} aria-hidden="true" />;
}
