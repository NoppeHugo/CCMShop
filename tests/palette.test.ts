import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { lireCouleur } from "@/outils/couleur";
import { correctionBlanc, couleurDuFond, detourer, enLab, palette, profondeur, trouverPerle, type Pixels } from "@/outils/palette";

/** Une fausse photo : une perle arrondie, éclairée d'en haut, avec son ombre et son reflet, sur une feuille. */
async function photo({ papier = "#F2EFEA", couleur = "#C8175A", x = 100, y = 90, r = 34, motif = "", ombre = true }): Promise<Pixels> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">
    <defs>
      <radialGradient id="l" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
      <clipPath id="c"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>
      <filter id="f"><feGaussianBlur stdDeviation="5"/></filter>
    </defs>
    <rect width="200" height="200" fill="${papier}"/>
    ${ombre ? `<ellipse cx="${x + 10}" cy="${y + r * 0.8}" rx="${r}" ry="${r * 0.45}" fill="#000" opacity=".22" filter="url(#f)"/>` : ""}
    <g clip-path="url(#c)"><circle cx="${x}" cy="${y}" r="${r}" fill="${couleur}"/>${motif}</g>
    <circle cx="${x}" cy="${y}" r="${r}" fill="url(#l)"/>
    <ellipse cx="${x - r * 0.35}" cy="${y - r * 0.4}" rx="${r * 0.13}" ry="${r * 0.09}" fill="#fff"/>
  </svg>`;
  const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
}

const ecart = (a: string, b: string) => {
  const [x, y] = [enLab(lireCouleur(a)), enLab(lireCouleur(b))];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};

describe("la photo d'une perle", () => {
  it.each([
    { nom: "au milieu", x: 100, y: 90, r: 34 },
    { nom: "dans un coin", x: 52, y: 140, r: 24 },
    { nom: "toute petite", x: 118, y: 80, r: 12 },
  ])("trouve la perle $nom, sans se laisser prendre par l'ombre", async ({ x, y, r }) => {
    const c = trouverPerle(await photo({ x, y, r }));
    expect(c).not.toBeNull();
    expect(Math.hypot(c!.x - x, c!.y - y)).toBeLessThan(r * 0.12);
    expect(c!.r / r).toBeGreaterThan(0.9);
    expect(c!.r / r).toBeLessThan(1.12);
    expect(c!.angle).toBe(0);
  });

  it("trouve aussi une perle noire, sans son ombre", async () => {
    const c = trouverPerle(await photo({ couleur: "#2A2226" }));
    expect(Math.hypot(c!.x - 100, c!.y - 90)).toBeLessThan(7);
    expect(c!.r / 34).toBeGreaterThan(0.85);
    expect(c!.r / 34).toBeLessThan(1.2);
  });

  it("couche une perle allongée le long du fil", async () => {
    const rayures = [-36, -12, 12, 36].map((x) => `<rect x="${x - 4}" y="-40" width="8" height="80" fill="#FFFFFF"/>`).join("");
    const olive = `<clipPath id="o"><ellipse rx="52" ry="26"/></clipPath><g transform="translate(100 100) rotate(32)" clip-path="url(#o)"><rect x="-60" y="-40" width="120" height="80" fill="#7A9A2E"/>${rayures}</g>`;
    const { data, info } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#F2EFEA"/>${olive}</svg>`))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const c = trouverPerle({ data: new Uint8Array(data), width: info.width, height: info.height })!;
    expect(c.angle).toBeGreaterThan(-35);
    expect(c.angle).toBeLessThan(-29);
    expect(c.r).toBeGreaterThan(49);
    expect(c.r).toBeLessThan(55);
  });

  it("dit franchement qu'il n'y a rien sur la feuille", async () => {
    expect(trouverPerle(await photo({ r: 0, ombre: false }))).toBeNull();
  });

  it.each(["#C8175A", "#3A3FA8", "#D3DC2B", "#E8321F", "#1E8FB8"])("retrouve la couleur %s malgré l'arrondi et le reflet", async (couleur) => {
    const [premiere, ...autres] = palette(await photo({ couleur }), { x: 100, y: 90, r: 34 });
    expect(ecart(premiere!.couleur, couleur)).toBeLessThan(13);
    expect(autres).toHaveLength(0);
  });

  it("voit les deux couleurs d'une perle rayée, la plus présente d'abord", async () => {
    const motif = [0, 1, 2].map((i) => `<rect x="${70 + i * 24}" y="40" width="9" height="100" fill="#FFFFFF"/>`).join("");
    const couleurs = palette(await photo({ couleur: "#E8321F", motif }), { x: 100, y: 90, r: 34 });
    expect(couleurs.length).toBeGreaterThanOrEqual(2);
    expect(ecart(couleurs[0]!.couleur, "#E8321F")).toBeLessThan(14);
    expect(couleurs.slice(1).some((c) => ecart(c.couleur, "#FFFFFF") < 20)).toBe(true);
  });

  it("redresse la lumière jaune d'une lampe grâce à la feuille blanche", async () => {
    // La même scène, vue sous une ampoule : le blanc vire au jaune, le bleu au gris.
    const p = await photo({ couleur: "#4A7FC9", papier: "#F4F4F4" });
    const lampe = [1, 0.93, 0.79];
    for (let i = 0; i < p.data.length; i += 4) for (let k = 0; k < 3; k++) p.data[i + k] = p.data[i + k]! * lampe[k]!;
    const cercle = { x: 100, y: 90, r: 34 };
    const [sans] = palette(p, cercle);
    const [avec] = palette(p, cercle, { blanc: correctionBlanc(couleurDuFond(p)) });
    expect(ecart(avec!.couleur, "#4A7FC9")).toBeLessThan(13);
    expect(ecart(avec!.couleur, "#4A7FC9")).toBeLessThan(ecart(sans!.couleur, "#4A7FC9") / 2);
  });

  it.each(["#3A3FA8", "#D2B48C"])("ne touche à rien si la perle est posée sur un fond de couleur (%s)", async (papier) => {
    expect(correctionBlanc(couleurDuFond(await photo({ papier })))).toEqual([1, 1, 1]);
  });

  it("ne prend pas le papier autour de la perle pour une de ses couleurs", async () => {
    const p = await photo({ couleur: "#3A3FA8" });
    const { contour } = trouverPerle(p)!;
    const [une, ...autres] = palette(p, { x: 100, y: 90, r: 48 }, { dedans: profondeur(contour) });
    expect(ecart(une!.couleur, "#3A3FA8")).toBeLessThan(13);
    expect(autres).toHaveLength(0);
  });

  it("voit les fleurs blanches d'une perle, même sur du papier blanc", async () => {
    const motif = [[90, 80], [114, 92], [96, 108], [112, 72]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#FFFFFF"/>`).join("");
    const p = await photo({ couleur: "#C8175A", motif, papier: "#FFFFFF" });
    const trouvee = trouverPerle(p)!;
    const couleurs = palette(p, trouvee, { dedans: profondeur(trouvee.contour) });
    expect(ecart(couleurs[0]!.couleur, "#C8175A")).toBeLessThan(14);
    expect(couleurs.slice(1).some((c) => ecart(c.couleur, "#FFFFFF") < 20)).toBe(true);
  });

  it("remplace le papier par la couleur de la perle, sans toucher à la perle", async () => {
    const p = await photo({ couleur: "#E8321F" });
    const image = { data: new Uint8ClampedArray(p.data), width: p.width, height: p.height };
    detourer(image, profondeur(trouverPerle(p)!.contour), "#E8321F");
    const lu = (x: number, y: number) => [...image.data.slice((y * 200 + x) * 4, (y * 200 + x) * 4 + 3)];
    expect(lu(3, 3)).toEqual([232, 50, 31]);
    // Là où tombait l'ombre.
    expect(lu(118, 126)).toEqual([232, 50, 31]);
    // Le reflet, au cœur de la perle, est toujours là.
    expect(lu(88, 76)[1]).toBeGreaterThan(180);
  });
});
