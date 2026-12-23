"use client";

import { useEffect, useRef } from "react";
import { dessinerPerle, type Apparence } from "@/atelier3d/dessin";
import { PARFUMS as P } from "@/outils/couleur";
import s from "./FilDePerles.module.css";

/** Point de passage du fil : `x` en pourcentage de la largeur, la hauteur est celle de l'élément. */
export const Passage = ({ x }: { x: number }) => <span data-passage={x} className={s.passage} aria-hidden="true" />;

/**
 * Le fil conducteur, au sens propre : les perles tombées au fond du pot s'enfilent à mesure
 * qu'on descend, jusqu'au fermoir du pied de page. Une perle enfilée le reste, même quand on remonte.
 */
export function FilDePerles({ suite }: { suite: Apparence[] }) {
  const toile = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = toile.current!;
    const parent = svg.parentElement!;
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let hauteurs: { y: number; l: number }[] = [];
    let perles: { l: number; noeud: SVGElement; posee: boolean }[] = [];
    let trait: SVGPathElement | null = null;
    let fermoir: HTMLElement | null = null;
    let total = 0;
    let attente = 0;
    let largeurVue = 0;
    let hauteurVue = 0;
    let plusBas = 0;

    /** La ligne où les perles s'enfilent, aux trois quarts de l'écran, comptée depuis le haut de la page. */
    const ici = () => window.innerHeight * 0.78 - parent.getBoundingClientRect().top;
    const longueurA = (y: number) => {
      let l = 0;
      for (const h of hauteurs) {
        if (h.y > y) break;
        l = h.l;
      }
      return l;
    };

    const tracer = () => {
      const boite = parent.getBoundingClientRect();
      const largeur = boite.width;
      // Le téléphone tourné ou la barre d'adresse cachée changent la hauteur de la page : on garde sa place dedans.
      if (hauteurVue > 0) plusBas = Math.max((plusBas * boite.height) / hauteurVue, ici());
      largeurVue = largeur;
      hauteurVue = boite.height;
      const points = [...parent.querySelectorAll<HTMLElement>("[data-passage]")].map((e) => ({
        x: (Number(e.dataset.passage) / 100) * largeur,
        y: e.getBoundingClientRect().top - boite.top,
      }));
      fermoir = document.querySelector<HTMLElement>("[data-fermoir]");
      if (fermoir && points.length > 0) {
        const dessin = fermoir.querySelector("svg")!.getBoundingClientRect();
        const parLaDroite = points.at(-1)!.x > largeur / 2;
        fermoir.dataset.cote = parLaDroite ? "droite" : "gauche";
        // Par la droite, il s'accroche à l'anneau ; par la gauche, au mousqueton.
        const echelle = dessin.width / 1600;
        points.push({ x: dessin.left - boite.left + (parLaDroite ? 838 : 752) * echelle, y: dessin.top - boite.top + (parLaDroite ? 60 : 62) * echelle });
      }
      if (points.length < 2) return;
      let d = `M${points[0]!.x} ${points[0]!.y}`;
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1]!, points[i]!];
        const dy = (b.y - a.y) * 0.55;
        d += `C${a.x} ${a.y + dy} ${b.x} ${b.y - dy} ${b.x} ${b.y}`;
      }
      const echelle = largeur < 700 ? 0.72 : 1;
      svg.setAttribute("viewBox", `0 0 ${largeur} ${boite.height}`);
      svg.innerHTML =
        `<defs>${suite.map((a, i) => `<g id="e${i}">${dessinerPerle(a, { cle: `ec${i}` })}</g>`).join("")}</defs>` +
        `<path d="${d}" fill="none" stroke="${P.mure}" stroke-width="${largeur < 700 ? 3 : 4}" stroke-linecap="round"/><g></g>`;
      trait = svg.querySelector("path:not(defs path)")!;
      total = trait.getTotalLength();
      trait.style.strokeDasharray = `${total}`;

      // Une table hauteur → longueur : au défilement, on ne fait plus que la lire.
      const pas = Math.max(120, Math.round(total / 14));
      hauteurs = Array.from({ length: pas + 1 }, (_, i) => {
        const l = (i / pas) * total;
        return { l, y: trait!.getPointAtLength(l).y };
      });

      // Les perles se groupent dans les traversées, là où le fil passe d'un bord à l'autre.
      const groupe = svg.querySelector("g:not(defs g)")!;
      const dedans = (x: number) => x > largeur * 0.04 && x < largeur * 0.96;
      let morceaux = "";
      const places: { l: number; posee: boolean }[] = [];
      const deja = longueurA(plusBas);
      let rang = 0;
      let dansGroupe = 0;
      for (let l = 90; l < total - 60; ) {
        const a = suite[rang % suite.length]!;
        const t = a.tailleMm * echelle;
        const milieu = l + t / 2;
        const p = trait.getPointAtLength(milieu);
        if (!dedans(p.x)) {
          l += 30;
          dansGroupe = 0;
          continue;
        }
        // Déjà enfilée avant qu'on redessine : elle revient en place, sans retomber.
        const posee = milieu <= deja;
        morceaux += `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${echelle})"><g class="${s.perle}"${posee ? " data-posee" : ""}><use href="#e${rang % suite.length}"/></g></g>`;
        places.push({ l: milieu, posee });
        rang++;
        dansGroupe++;
        l += t;
        if (dansGroupe >= 8) {
          l += 64;
          dansGroupe = 0;
        }
      }
      groupe.innerHTML = morceaux;
      perles = [...groupe.children].map((n, i) => ({ ...places[i]!, noeud: n.firstElementChild as SVGElement }));
      suivre();
    };

    const suivre = () => {
      attente = 0;
      if (!trait) return;
      const auBout = window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 220;
      plusBas = calme || auBout ? Infinity : Math.max(plusBas, ici());
      const jusquA = longueurA(plusBas);
      trait.style.strokeDashoffset = `${total - jusquA}`;
      for (const p of perles) {
        if (p.posee || p.l > jusquA) continue;
        p.posee = true;
        p.noeud.setAttribute("data-posee", "");
      }
      fermoir?.toggleAttribute("data-ferme", jusquA >= total - 1);
    };
    const defiler = () => {
      attente ||= requestAnimationFrame(suivre);
    };

    const taille = new ResizeObserver(() => {
      const b = parent.getBoundingClientRect();
      if (Math.abs(b.width - largeurVue) > 1 || Math.abs(b.height - hauteurVue) > 1) tracer();
    });
    taille.observe(parent);
    window.addEventListener("scroll", defiler, { passive: true });
    return () => {
      taille.disconnect();
      cancelAnimationFrame(attente);
      window.removeEventListener("scroll", defiler);
      fermoir?.removeAttribute("data-ferme");
    };
  }, [suite]);

  return <svg ref={toile} className={`${s.fil} pas-imprimer`} aria-hidden="true" />;
}
