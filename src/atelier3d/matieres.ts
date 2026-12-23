/** Les matières : couleur, motif et façon de prendre la lumière. */
import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshPhysicalMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  type MeshPhysicalMaterialParameters,
} from "three";
import { eclaircir, foncer, lireCouleur, melanger, type Rvb } from "@/outils/couleur";
import { hasard, type Apparence } from "./dessin";

/* ---------- Motifs calculés sur la perle elle-même, pas sur une image étirée ---------- */

type Direction = [number, number, number];
type Peintre = (d: Direction) => Rvb;

const mixer = (a: Rvb, b: Rvb, t: number): Rvb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const passage = (bas: number, haut: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - bas) / (haut - bas)));
  return t * t * (3 - 2 * t);
};

/** Points répartis régulièrement sur une sphère (spirale de Fibonacci). */
const repartis = (nombre: number, decalage = 0): Direction[] =>
  Array.from({ length: nombre }, (_, i) => {
    const y = 1 - ((i + 0.5) * 2) / nombre;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963 + decalage;
    return [y, Math.cos(a) * r, Math.sin(a) * r];
  });

function bruit(graine: number) {
  const alea = hasard(graine);
  const table = Float32Array.from({ length: 512 }, () => alea());
  const prendre = (x: number, y: number, z: number) => table[(x * 73 + y * 179 + z * 283) & 511]!;
  const doux = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number, z: number) => {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const [u, v, w] = [doux(x - i), doux(y - j), doux(z - k)];
    let s = 0;
    for (const [dx, pu] of [[0, 1 - u], [1, u]] as const)
      for (const [dy, pv] of [[0, 1 - v], [1, v]] as const)
        for (const [dz, pw] of [[0, 1 - w], [1, w]] as const) s += prendre(i + dx, j + dy, k + dz) * pu * pv * pw;
    return s;
  };
}

function peintre(a: Apparence): Peintre {
  const [c1, c2, c3] = [a.couleur1, a.couleur2, a.couleur3].map(lireCouleur) as [Rvb, Rvb, Rvb];
  const graine = [...`${a.couleur1}${a.motif}`].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 100_003, 11);
  const b = bruit(graine);
  switch (a.motif) {
    case "raye":
      return ([x]) => mixer(c1, c2, passage(-0.08, 0.08, Math.sin(x * 9.5 + 0.6)));
    case "pois": {
      const points = repartis(24);
      return (d) => {
        let proche = -1;
        for (const p of points) proche = Math.max(proche, d[0] * p[0] + d[1] * p[1] + d[2] * p[2]);
        return mixer(c2, c1, passage(0.2, 0.235, Math.acos(Math.min(1, proche))));
      };
    }
    case "mouchete": {
      const alea = hasard(graine);
      const taches = repartis(64, 1.3).map((p) => ({ p, r: 0.035 + alea() * 0.1, c: alea() < 0.35 ? c3 : c2 }));
      return (d) => {
        for (const { p, r, c } of taches) {
          const angle = Math.acos(Math.min(1, d[0] * p[0] + d[1] * p[1] + d[2] * p[2]));
          const bord = r * (0.8 + b(d[0] * 9 + 20, d[1] * 9 + 20, d[2] * 9 + 20) * 0.5);
          if (angle < bord + 0.02) return mixer(c, c1, passage(bord - 0.015, bord + 0.02, angle));
        }
        return c1;
      };
    }
    case "marbre":
      return ([x, y, z]) => {
        const t = b(x * 1.6 + 8, y * 1.6 + 8, z * 1.6 + 8) * 5 + b(x * 4 + 30, y * 4 + 30, z * 4 + 30) * 1.4;
        const v = Math.abs(Math.sin(t * 2.4 + x * 2));
        const veine = mixer(c1, c2, 1 - passage(0.12, 0.42, v));
        return mixer(veine, c3, 1 - passage(0.015, 0.07, Math.abs(Math.sin(t * 1.7 + 1.4))));
      };
    case "fleurs": {
      const points = repartis(14, 0.4);
      return (d) => {
        let meilleur = points[0]!;
        let proche = -1;
        for (const p of points) {
          const s = d[0] * p[0] + d[1] * p[1] + d[2] * p[2];
          if (s > proche) [proche, meilleur] = [s, p];
        }
        const angle = Math.acos(Math.min(1, proche));
        // Repère local autour de la fleur, pour dessiner ses pétales.
        const [px, py, pz] = meilleur;
        const [ux, uy, uz] = Math.abs(px) < 0.9 ? [0, pz, -py] : [-pz, 0, px];
        const l = Math.hypot(ux, uy, uz) || 1;
        const u = (d[0] * ux + d[1] * uy + d[2] * uz) / l;
        const v = (d[0] * (py * uz - pz * uy) + d[1] * (pz * ux - px * uz) + d[2] * (px * uy - py * ux)) / l;
        const petale = 0.2 + 0.1 * Math.abs(Math.cos(2.5 * Math.atan2(v, u)));
        if (angle < 0.1) return mixer(c3, c2, passage(0.08, 0.1, angle));
        return mixer(c2, c1, passage(petale, petale + 0.03, angle));
      };
    }
    default:
      return () => c1;
  }
}

function boisDe(a: Apparence): Peintre {
  const [clair, sombre] = [lireCouleur(eclaircir(a.couleur1, 0.12)), lireCouleur(foncer(a.couleur1, 0.42))];
  const b = bruit(a.couleur1.charCodeAt(3) * 13 + 5);
  return ([x, y, z]) => {
    const cernes = Math.sin((Math.hypot(y * 1.4, z * 0.7 + 1.2) * 13 + b(x * 1.4 + 9, y * 3 + 9, z * 3 + 9) * 4) * 1.1);
    const grain = b(x * 3 + 40, y * 26 + 40, z * 26 + 40);
    return mixer(clair, sombre, Math.min(1, passage(0.2, 1, cernes) * 0.55 + grain * 0.28));
  };
}

const [L, H] = [256, 128];

/** Peint la texture en tournant autour du fil : u fait le tour, v va d'un trou à l'autre. */
function peindre(f: Peintre): DataTexture {
  const pixels = new Uint8Array(L * H * 4);
  for (let j = 0; j < H; j++) {
    const angle = ((j + 0.5) / H) * Math.PI;
    for (let i = 0; i < L; i++) {
      const tour = ((i + 0.5) / L) * Math.PI * 2;
      const [r, v, b] = f([-Math.cos(angle), Math.sin(angle) * Math.cos(tour), Math.sin(angle) * Math.sin(tour)]);
      const k = (j * L + i) * 4;
      pixels[k] = r;
      pixels[k + 1] = v;
      pixels[k + 2] = b;
      pixels[k + 3] = 255;
    }
  }
  const texture = new DataTexture(pixels, L, H);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/* ---------- Finitions ---------- */

const FINITIONS: Record<Apparence["finition"], MeshPhysicalMaterialParameters> = {
  mat: { roughness: 0.82, metalness: 0 },
  satine: { roughness: 0.42, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.45 },
  brillant: { roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04 },
  verre: { roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.86, ior: 1.6 },
  nacre: { roughness: 0.3, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.1, sheen: 0.5, sheenRoughness: 0.35 },
  metal: { roughness: 0.2, metalness: 1 },
  bois: { roughness: 0.62, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.5 },
};

/** Le verre laisse passer la lumière : le bord fonce, le cœur s'éclaire du côté opposé à la lampe. */
function animerVerre(m: MeshPhysicalMaterial, couleur: string) {
  const [coeur, bord] = [new Color(eclaircir(couleur, 0.38)), new Color(foncer(couleur, 0.35))];
  m.onBeforeCompile = (s) => {
    s.uniforms.coeur = { value: coeur };
    s.uniforms.bord = { value: bord };
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 coeur;\nuniform vec3 bord;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          float face = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
          float lueur = pow(clamp(dot(normalize(vNormal), normalize(vec3(0.45, -0.75, 0.5))), 0.0, 1.0), 2.0);
          diffuseColor.rgb = mix(bord, diffuseColor.rgb, smoothstep(0.0, 0.75, face));
          totalEmissiveRadiance += coeur * (lueur * 0.55 + pow(face, 3.0) * 0.12);
        }`,
      );
  };
}

/** La nacre change de teinte selon l'angle : rose, vert d'eau, doré, à peine. */
function animerNacre(m: MeshPhysicalMaterial) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      {
        vec3 nn = normalize(vNormal);
        float face = clamp(dot(nn, normalize(vViewPosition)), 0.0, 1.0);
        float onde = face * 1.7 + nn.x * 0.55 - nn.y * 0.35;
        vec3 reflet = 0.5 + 0.5 * cos(6.28318 * (onde + vec3(0.0, 0.36, 0.62)));
        diffuseColor.rgb *= mix(vec3(1.0), reflet * 0.55 + 0.62, 0.42);
      }`,
    );
  };
}

export function matiere(a: Apparence, photo?: Texture | null): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({ ...FINITIONS[a.finition] });
  if (photo) {
    m.map = photo;
    // La photo porte déjà sa lumière : on n'en rajoute presque pas.
    m.roughness = Math.max(m.roughness, 0.45);
    m.clearcoat *= 0.35;
    m.metalness = 0;
  } else if (a.finition === "bois") m.map = peindre(boisDe(a));
  else if (a.motif !== "uni" && a.motif !== "photo") m.map = peindre(peintre(a));
  else m.color.set(a.couleur1);
  if (a.finition === "verre" && !photo) animerVerre(m, a.couleur1);
  if (a.finition === "nacre" && !photo) animerNacre(m);
  if (a.finition === "nacre" && !m.map) m.sheenColor = new Color(melanger(a.couleur1, "#F9B9D2", 0.5));
  return m;
}

/** La torsade d'un cordon, en creux et en bosses. */
export function torsade(): DataTexture {
  const c = 32;
  const pixels = new Uint8Array(c * c * 4);
  for (let y = 0; y < c; y++)
    for (let x = 0; x < c; x++) {
      const v = 128 + 127 * Math.sin(((x + y) / c) * Math.PI * 4);
      pixels.set([v, v, v, 255], (y * c + x) * 4);
    }
  const texture = new DataTexture(pixels, c, c);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
