/**
 * La vitrine en trois dimensions : elle reçoit une composition et la montre,
 * posée sur la table ou portée autour du cou. Elle ne dessine que lorsque quelque chose bouge.
 */
import {
  AmbientLight,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Fourniture } from "@/metier/composition";
import type { Composition } from "@/outils/types";
import { distanceBuste, modelerBuste, normaleBuste, Tombe } from "./buste";
import { courbePlate, repartir, Trace } from "./courbes";
import { hasard } from "./dessin";
import { beliere, CM, embout, maillon, pasMaillon, volume, volumeFermoir, volumePhoto } from "./formes";
import { matiere, torsade } from "./matieres";

export type Vue = "plat" | "porte";
type Piece = Fourniture;

type Repere = { p: Vector3; t: Vector3; n: Vector3; b: Vector3 };
const nouveauRepere = (): Repere => ({ p: new Vector3(), t: new Vector3(), n: new Vector3(), b: new Vector3() });

const TOUR_FIL = 9;
const PAS_FIL = 420;
const HAUT_BELIERE = 0.3;
/** Le fil s'arrête dans son embout, un peu avant le fermoir. */
const DEBUT_FIL = 0.95;

/** Rebond léger quand une perle arrive sur le fil. */
const rebond = (t: number) => (t >= 1 ? 1 : 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2));
const adoucir = (t: number) => 1 - Math.pow(1 - Math.min(1, t), 3);

export type OptionsVitrine = {
  /** Tourner autour du collier au doigt ou à la souris. */
  tourner?: boolean;
  /** Laisser la page défiler quand on glisse verticalement sur l'image. */
  defilement?: boolean;
  netteteMax?: number;
};

export class Vitrine {
  surClic: ((index: number | null) => void) | null = null;

  private readonly rendu: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(26, 1, 1, 300);
  private readonly commandes: OrbitControls | null = null;
  private readonly lampe = new DirectionalLight("#fffaf2", 2.7);
  private readonly sol: Mesh;
  private buste: Mesh | null = null;
  private readonly collier = new Group();
  private readonly tombe = new Tombe();

  private readonly volumes = new Map<string, BufferGeometry>();
  private readonly matieres = new Map<string, MeshPhysicalMaterial>();
  private readonly photos = new Map<string, Texture>();
  private readonly torsade = torsade();
  private readonly fil: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  private chaine: InstancedMesh | null = null;
  private perles: { maille: InstancedMesh; rangs: number[] }[] = [];
  private pendentif: Group | null = null;
  private fermoir: Mesh | null = null;
  private embouts: Mesh[] = [];
  private readonly anneau: Mesh;

  private composition: Composition | null = null;
  private pieces = new Map<number, Piece>();
  private rang: Piece[] = [];
  private cles: number[] = [];
  /** Position de chaque perle sur le fil, en centimètres : là où elle est, là où elle va. */
  private places: { s: number; de: number; vers: number; ne: number }[] = [];
  private placePendentif = 0;
  private depart = 0;
  private rayons = new Float32Array(1);
  private mode: Vue = "plat";
  private choisie: number | null = null;
  private courbe: { points: Vector3[]; trace: Trace<Vector3> } | null = null;
  private image = 0;
  private perime = false;
  private vivante = true;
  private largeur = 0;
  private hauteur = 0;
  /** Le petit tour de présentation : quand il a commencé, et l'angle qu'il lui reste à faire. */
  private elan: { debut: number; reste: number } | null = null;

  constructor(
    private readonly toile: HTMLCanvasElement,
    { tourner = true, defilement = true, netteteMax = 2 }: OptionsVitrine = {},
  ) {
    this.rendu = new WebGLRenderer({ canvas: toile, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.rendu.setPixelRatio(Math.min(netteteMax, globalThis.devicePixelRatio || 1));
    this.rendu.outputColorSpace = SRGBColorSpace;
    this.rendu.toneMapping = NeutralToneMapping;
    this.rendu.shadowMap.enabled = true;
    this.rendu.shadowMap.type = PCFShadowMap;

    this.scene.environment = this.studio();
    this.scene.environmentIntensity = 0.5;
    this.scene.add(new AmbientLight("#ffffff", 0.18));

    this.lampe.castShadow = true;
    this.lampe.shadow.mapSize.set(2048, 2048);
    this.lampe.shadow.radius = 5;
    this.lampe.shadow.bias = -0.0006;
    this.lampe.shadow.normalBias = 0.03;
    this.scene.add(this.lampe, this.lampe.target);

    this.sol = new Mesh(new PlaneGeometry(120, 120), new ShadowMaterial({ color: "#2B0F1E", opacity: 0.3 }));
    this.sol.rotation.x = -Math.PI / 2;
    this.sol.receiveShadow = true;
    this.scene.add(this.sol, this.collier);

    this.fil = new Mesh(new BufferGeometry(), new MeshPhysicalMaterial());
    this.fil.castShadow = true;
    this.fil.receiveShadow = true;
    this.fil.frustumCulled = false;
    this.preparerFil();
    this.collier.add(this.fil);

    this.anneau = new Mesh(new TorusGeometry(1, 0.07, 10, 48), new MeshBasicMaterial({ color: "#3A3FA8", toneMapped: false }));
    this.anneau.visible = false;
    this.collier.add(this.anneau);

    if (tourner) {
      const c = new OrbitControls(this.camera, toile);
      c.enableDamping = true;
      c.dampingFactor = 0.08;
      c.enablePan = false;
      c.rotateSpeed = 0.7;
      c.zoomSpeed = 0.7;
      c.addEventListener("change", () => this.demander());
      c.addEventListener("start", () => (this.elan = null));
      if (defilement) toile.style.touchAction = "pan-y";
      this.commandes = c;
      this.ecouterClics();
    }
    toile.addEventListener("webglcontextrestored", () => this.demander());
    this.cadrer();
  }

  /* ---------- Ce que la page peut demander ---------- */

  /**
   * Montre un collier. `cles` suit chaque perle d'un appel à l'autre :
   * celles qui restent glissent à leur nouvelle place, les nouvelles apparaissent.
   */
  montrer(composition: Composition, pieces: Map<number, Piece>, cles?: number[], anime = true) {
    const longueurChangee = this.composition?.longueurCm !== composition.longueurCm;
    const pendentifChange = Boolean(this.composition?.pendentifId) !== Boolean(composition.pendentifId);
    const premiere = this.composition === null;
    const avant = new Map(this.cles.map((cle, i) => [cle, this.places[i]!]));
    this.composition = composition;
    this.pieces = pieces;

    const perles = composition.perles.flatMap((id) => pieces.get(id) ?? []);
    const milieu = Math.ceil(perles.length / 2);
    const pendentif = composition.pendentifId ? pieces.get(composition.pendentifId) : undefined;
    // Le pendentif réserve sa place au milieu, mais il se dessine à part.
    const longueurs = perles.map((p) => p.longueurMm);
    if (pendentif) longueurs.splice(milieu, 0, pendentif.longueurMm);
    const places = repartir(longueurs, composition.longueurCm * 10).map((s) => s * CM);
    if (pendentif) [this.placePendentif] = places.splice(milieu, 1) as [number];

    this.rang = perles;
    this.cles = cles ?? perles.map((_, i) => i);
    this.depart = performance.now();
    this.places = places.map((vers, i) => {
      const deja = avant.get(this.cles[i]!);
      if (!anime || premiere) return { s: vers, de: vers, vers, ne: 0 };
      return deja && !longueurChangee ? { s: deja.s, de: deja.s, vers, ne: deja.ne } : { s: vers, de: vers, vers, ne: this.depart };
    });

    this.calculerRayons(pendentif);
    this.monterPerles();
    this.monterFil();
    this.monterPendentif(pendentif);
    this.monterFermoir();
    this.debarrasser();
    this.surligner(this.choisie);

    if (longueurChangee || premiere) {
      this.tombe.poser(composition.longueurCm, this.rayonEn, this.poidsEn);
      if (!anime || premiere) this.tombe.avancer(900);
      this.recadrer(!premiere && anime);
    } else {
      this.tombe.ajuster(this.rayonEn, this.poidsEn);
      if (!anime) this.tombe.avancer(900);
      if (pendentifChange) this.recadrer(true);
    }
    this.courbe = null;
    this.demander();
  }

  vue(mode: Vue) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.courbe = null;
    if (mode === "porte" && this.composition) this.tombe.poser(this.composition.longueurCm, this.rayonEn, this.poidsEn);
    this.recadrer(false);
    this.demander();
  }

  /** Couleur du buste : pour voir le collier sur sa peau. */
  peau(couleur: string) {
    this.leBuste().material = this.matierePeau(couleur);
    this.demander();
  }

  surligner(index: number | null) {
    this.choisie = index !== null && index < this.rang.length ? index : null;
    this.anneau.visible = this.choisie !== null;
    this.demander();
  }

  approcher(facteur: number) {
    if (!this.commandes) return;
    const ecart = this.camera.position.clone().sub(this.commandes.target);
    ecart.setLength(Math.min(this.commandes.maxDistance, Math.max(this.commandes.minDistance, ecart.length() * facteur)));
    this.camera.position.copy(this.commandes.target).add(ecart);
    this.demander();
  }

  /** Remet la caméra devant le collier. */
  recentrer() {
    this.recadrer(false);
    this.demander();
  }

  /** Regarde de tout près le devant du collier, ou son fermoir. Sans rien : tout le collier. */
  detailler(detail: { quoi: "devant" | "fermoir"; largeurCm: number } | null) {
    this.detail = detail;
    this.cadrer();
    this.demander();
  }
  private detail: { quoi: "devant" | "fermoir"; largeurCm: number } | null = null;

  /** Fait tourner la scène d'un angle, pour les flèches du clavier. */
  pivoter(angle: number) {
    const cible = this.commandes?.target ?? new Vector3();
    const ecart = this.camera.position.clone().sub(cible).applyAxisAngle(new Vector3(0, 1, 0), angle);
    this.camera.position.copy(cible).add(ecart);
    this.camera.lookAt(cible);
    this.demander();
  }

  /** Le collier arrive en tournant : on comprend tout de suite qu'on peut le prendre en main. */
  presenter() {
    this.elan = { debut: performance.now(), reste: 1.1 };
    this.pivoter(-this.elan.reste);
  }

  /** À appeler quand la place disponible change. */
  dimensionner() {
    const { clientWidth: l, clientHeight: h } = this.toile;
    if (!l || !h || (l === this.largeur && h === this.hauteur)) return;
    this.largeur = l;
    this.hauteur = h;
    this.rendu.setSize(l, h, false);
    this.camera.aspect = l / h;
    this.camera.updateProjectionMatrix();
    this.recadrer(false);
    this.demander();
  }

  /** Une image de ce qu'on voit, sur fond de couleur ou transparent. */
  photographier(cote: number, fond?: string, format = 1): HTMLCanvasElement {
    const [l, h] = [cote, Math.round(cote / format)];
    const nettete = this.rendu.getPixelRatio();
    this.rendu.setPixelRatio(1);
    this.rendu.setSize(l, h, false);
    this.camera.aspect = l / h;
    this.camera.updateProjectionMatrix();
    this.dessiner();
    const sortie = document.createElement("canvas");
    sortie.width = l;
    sortie.height = h;
    const c = sortie.getContext("2d")!;
    if (fond) {
      c.fillStyle = fond;
      c.fillRect(0, 0, l, h);
    }
    c.drawImage(this.toile, 0, 0, l, h);
    this.rendu.setPixelRatio(nettete);
    this.largeur = 0;
    this.dimensionner();
    return sortie;
  }

  /** Réglages de prise de vue, pour les photos de démonstration. */
  regler({ azimut, hauteur, distance, cible, lampe }: { azimut?: number; hauteur?: number; distance?: number; cible?: [number, number, number]; lampe?: [number, number, number] }) {
    const but = cible ? new Vector3(...cible) : (this.commandes?.target.clone() ?? new Vector3());
    this.commandes?.target.copy(but);
    const actuel = this.camera.position.clone().sub(but);
    const d = distance ?? actuel.length();
    const h = hauteur ?? Math.asin(actuel.y / actuel.length());
    const a = azimut ?? Math.atan2(actuel.x, actuel.z);
    this.camera.position.set(but.x + Math.sin(a) * Math.cos(h) * d, but.y + Math.sin(h) * d, but.z + Math.cos(a) * Math.cos(h) * d);
    this.camera.lookAt(but);
    if (lampe) this.lampe.position.set(...lampe);
    this.demander();
  }

  detruire() {
    this.vivante = false;
    cancelAnimationFrame(this.image);
    this.commandes?.dispose();
    this.demonter();
    for (const g of this.volumes.values()) g.dispose();
    for (const m of this.matieres.values()) {
      m.map?.dispose();
      m.dispose();
    }
    this.fil.geometry.dispose();
    this.fil.material.dispose();
    this.torsade.dispose();
    this.buste?.geometry.dispose();
    this.scene.environment?.dispose();
    this.rendu.dispose();
  }

  /* ---------- Décor ---------- */

  /** Un petit studio photo : trois boîtes à lumière qui se reflètent dans les perles. */
  private studio(): Texture {
    const piece = new Scene();
    const boite = new BoxGeometry(1, 1, 1);
    const mur = new Mesh(boite, new MeshBasicMaterial({ color: new Color(0.86, 0.85, 0.86), side: BackSide }));
    mur.scale.set(40, 26, 40);
    piece.add(mur);
    const panneau = (x: number, y: number, z: number, l: number, h: number, p: number, force: number, teinte = "#ffffff") => {
      const m = new Mesh(boite, new MeshBasicMaterial({ color: new Color(teinte).multiplyScalar(force) }));
      m.position.set(x, y, z);
      m.scale.set(l, h, p);
      piece.add(m);
    };
    panneau(-8, 12.4, -3, 6.5, 0.3, 5, 20);
    panneau(-19, 4, 6, 0.3, 9, 6, 7, "#fff4e8");
    panneau(19, 0, -4, 0.3, 14, 4, 3.4, "#e6edff");
    panneau(3, 3, 19, 5, 3, 0.3, 2.6);
    // Un sol sombre : les perles gardent un dessous bien dessiné.
    panneau(0, -12.8, 0, 40, 0.3, 40, 0.5);
    const generateur = new PMREMGenerator(this.rendu);
    const cible = generateur.fromScene(piece, 0.02);
    generateur.dispose();
    boite.dispose();
    return cible.texture;
  }

  private matierePeau(couleur: string) {
    const cle = `peau${couleur}`;
    let m = this.matieres.get(cle);
    if (!m) {
      m = new MeshPhysicalMaterial({ color: couleur, roughness: 0.68, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new Color("#ffffff") });
      this.matieres.set(cle, m);
    }
    return m;
  }

  private leBuste() {
    if (!this.buste) {
      this.buste = new Mesh(modelerBuste(), this.matierePeau("#EDE5DC"));
      this.buste.receiveShadow = true;
      this.buste.castShadow = true;
      this.buste.visible = this.mode === "porte";
      this.scene.add(this.buste);
    }
    return this.buste;
  }

  private distancePour(l: number, h: number) {
    const v = Math.tan((this.camera.fov * Math.PI) / 360);
    return Math.max(h / 2 / v, l / 2 / (v * this.camera.aspect));
  }

  private cadrer() {
    const porte = this.mode === "porte";
    const longueur = this.composition?.longueurCm ?? 45;
    const pendentif = this.composition?.pendentifId ? this.pieces.get(this.composition.pendentifId) : undefined;
    const pend = pendentif ? pendentif.tailleMm * CM + HAUT_BELIERE : 0;
    const c = this.commandes;
    if (porte) {
      this.leBuste();
      // Hauteur du devant selon la longueur, relevée sur le collier une fois posé.
      const bas = enLigneBrisee([[35, 5.5], [40, 2.7], [45, 0.1], [50, -3.4], [60, -9.3], [80, -19.9], [120, -40]], longueur) - pend - 3.6;
      const haut = 6.6;
      const cible = new Vector3(0, (haut + bas) / 2, 1.5);
      const d = this.distancePour(Math.min(24, 19 + pend), haut - bas + 1.5);
      this.camera.position.set(0, cible.y + d * 0.06, d);
      this.lampe.position.set(-16, 26, 30);
      this.lampe.target.position.set(0, -4, 2);
      if (c) {
        c.target.copy(cible);
        [c.minPolarAngle, c.maxPolarAngle, c.minDistance, c.maxDistance] = [1.05, 1.75, d * 0.42, d * 1.25];
      }
      this.camera.lookAt(cible);
    } else {
      const courbe = courbePlate(longueur * 10);
      const [dx, dy] = [Math.max(...courbe.points.map((p) => p.x)) * CM, Math.max(...courbe.points.map((p) => p.y)) * CM];
      const cible = new Vector3(0, 0, 0.4 + pend / 2);
      let d = this.distancePour(dx * 2 + 4, dy * 1.9 + 3.4 + pend);
      this.camera.position.set(0, d * 0.93, d * 0.38);
      if (this.detail) {
        const { quoi, largeurCm } = this.detail;
        cible.set(0, largeurCm * 0.08, quoi === "devant" ? dy + pend * 0.62 : Math.min(...courbe.points.map((p) => p.y)) * CM);
        d = this.distancePour(largeurCm, largeurCm * 0.5 + pend);
        this.camera.position.set(cible.x + d * 0.2, cible.y + d * 0.8, cible.z + d * 0.57);
      }
      this.lampe.position.set(-15, 30, -9);
      this.lampe.target.position.set(0, 0, 0);
      if (c) {
        c.target.copy(cible);
        [c.minPolarAngle, c.maxPolarAngle, c.minDistance, c.maxDistance] = [0.02, 1.35, Math.max(3, d * 0.28), d * 1.2];
      }
      this.camera.lookAt(cible);
    }
    const ombre = this.lampe.shadow.camera;
    const portee = porte ? 24 : Math.max(12, longueur * 0.24);
    [ombre.left, ombre.right, ombre.top, ombre.bottom, ombre.near, ombre.far] = [-portee, portee, portee, -portee, 5, 90];
    ombre.updateProjectionMatrix();
    this.sol.visible = !porte;
    // Vues de dessus, les perles prennent la lumière de face : on ouvre un peu moins.
    this.rendu.toneMappingExposure = porte ? 1.2 : 0.98;
    if (this.buste) this.buste.visible = porte;
  }

  private recadrer(garderAngle: boolean) {
    const c = this.commandes;
    if (!garderAngle || !c) {
      this.cadrer();
      return;
    }
    const direction = this.camera.position.clone().sub(c.target).normalize();
    this.cadrer();
    const d = this.camera.position.distanceTo(c.target);
    this.camera.position.copy(c.target).addScaledVector(direction, d);
  }

  /* ---------- Montage du collier ---------- */

  private cleVolume(p: Piece) {
    return [p.type, p.forme, p.tailleMm, p.longueurMm, p.photo && p.motif === "photo" ? "photo" : ""].join();
  }

  private volumeDe(p: Piece) {
    const cle = this.cleVolume(p);
    let g = this.volumes.get(cle);
    if (!g) {
      g = p.type === "fermoir" ? volumeFermoir(p) : p.photo && p.motif === "photo" ? volumePhoto(p) : volume(p);
      this.volumes.set(cle, g);
    }
    return g;
  }

  private matiereDe(p: Piece) {
    const photo = p.motif === "photo" ? p.photo : null;
    const cle = [p.finition, p.motif, p.couleur1, p.couleur2, p.couleur3, photo].join();
    let m = this.matieres.get(cle);
    if (!m) {
      m = matiere(p, photo ? this.photo(photo) : null);
      this.matieres.set(cle, m);
    }
    return m;
  }

  /** En choisissant une couleur au curseur, on en essaie cent : celles qui ne servent plus s'en vont. */
  private debarrasser() {
    if (this.matieres.size + this.volumes.size < 120) return;
    const utiles = new Set<unknown>();
    this.scene.traverse((o) => {
      if (o instanceof Mesh) for (const x of [o.material, o.geometry]) utiles.add(x);
    });
    for (const [cle, m] of this.matieres) {
      if (utiles.has(m)) continue;
      // Les photos sont partagées entre plusieurs matières : on les garde.
      if (m.map && ![...this.photos.values()].includes(m.map)) m.map.dispose();
      m.dispose();
      this.matieres.delete(cle);
    }
    for (const [cle, g] of this.volumes) {
      if (utiles.has(g)) continue;
      g.dispose();
      this.volumes.delete(cle);
    }
  }

  private photo(adresse: string) {
    let t = this.photos.get(adresse);
    if (!t) {
      t = new TextureLoader().load(adresse, () => this.demander());
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 4;
      this.photos.set(adresse, t);
    }
    return t;
  }

  private demonter() {
    for (const { maille } of this.perles) {
      this.collier.remove(maille);
      maille.dispose();
    }
    this.perles = [];
  }

  private monterPerles() {
    this.demonter();
    const groupes = new Map<number, number[]>();
    this.rang.forEach((p, i) => groupes.set(p.id, [...(groupes.get(p.id) ?? []), i]));
    for (const [id, rangs] of groupes) {
      const piece = this.pieces.get(id)!;
      const maille = new InstancedMesh(this.volumeDe(piece), this.matiereDe(piece), rangs.length);
      maille.instanceMatrix.setUsage(DynamicDrawUsage);
      maille.castShadow = true;
      maille.receiveShadow = true;
      maille.frustumCulled = false;
      this.collier.add(maille);
      this.perles.push({ maille, rangs });
    }
  }

  private preparerFil() {
    const g = this.fil.geometry;
    const total = (PAS_FIL + 1) * (TOUR_FIL + 1);
    g.setAttribute("position", new BufferAttribute(new Float32Array(total * 3), 3).setUsage(DynamicDrawUsage));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(total * 3), 3).setUsage(DynamicDrawUsage));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(total * 2), 2));
    const index: number[] = [];
    const large = TOUR_FIL + 1;
    for (let i = 0; i < PAS_FIL; i++)
      for (let k = 0; k < TOUR_FIL; k++) {
        const [a, b, c, d] = [i * large + k, i * large + k + 1, (i + 1) * large + k, (i + 1) * large + k + 1];
        index.push(a, c, b, b, c, d);
      }
    g.setIndex(index);
  }

  private monterFil() {
    const fil = this.pieces.get(this.composition!.filId);
    if (this.chaine) {
      this.collier.remove(this.chaine);
      this.chaine.geometry.dispose();
      this.chaine.dispose();
      this.chaine = null;
    }
    this.fil.visible = Boolean(fil && fil.forme !== "chaine");
    if (!fil) return;
    if (fil.forme === "chaine") {
      const epaisseur = fil.tailleMm * CM;
      const nombre = Math.floor((this.composition!.longueurCm - DEBUT_FIL * 1.5) / pasMaillon(epaisseur));
      this.chaine = new InstancedMesh(maillon(epaisseur), this.matiereDe(fil), nombre);
      this.chaine.instanceMatrix.setUsage(DynamicDrawUsage);
      this.chaine.castShadow = true;
      this.chaine.receiveShadow = true;
      this.chaine.frustumCulled = false;
      this.collier.add(this.chaine);
      return;
    }
    const m = this.fil.material;
    const cordon = fil.forme === "cordon";
    m.color.set(fil.couleur1);
    m.roughness = cordon ? (fil.finition === "mat" ? 0.86 : 0.5) : 0.28;
    m.metalness = fil.finition === "metal" ? 1 : 0;
    m.clearcoat = cordon && fil.finition !== "mat" ? 0.5 : 0;
    const relief = cordon ? this.torsade : null;
    if (m.bumpMap !== relief) {
      m.bumpMap = relief;
      m.bumpScale = 2.2;
      m.needsUpdate = true;
    }
  }

  private monterPendentif(p: Piece | undefined) {
    if (this.pendentif) this.collier.remove(this.pendentif);
    this.pendentif = null;
    if (!p) return;
    const g = new Group();
    const corps = new Mesh(this.volumeDe(p), this.matiereDe(p));
    corps.position.y = -HAUT_BELIERE - (p.tailleMm * CM) / 2;
    let attache = this.volumes.get("beliere");
    if (!attache) this.volumes.set("beliere", (attache = beliere()));
    const metal = this.pieces.get(this.composition!.fermoirId) ?? p;
    const boucle = new Mesh(attache, this.matiereDe({ ...metal, finition: "metal", motif: "uni" }));
    boucle.position.y = -0.13;
    for (const m of [corps, boucle]) {
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    this.pendentif = g;
    this.collier.add(g);
  }

  private monterFermoir() {
    for (const m of [this.fermoir, ...this.embouts]) if (m) this.collier.remove(m);
    this.fermoir = null;
    this.embouts = [];
    const p = this.pieces.get(this.composition!.fermoirId);
    if (!p) return;
    const metal = this.matiereDe({ ...p, finition: "metal", motif: "uni" });
    this.fermoir = new Mesh(this.volumeDe(p), metal);
    const fil = this.pieces.get(this.composition!.filId);
    if (fil && fil.forme !== "chaine") {
      const cle = `embout${fil.tailleMm}`;
      let g = this.volumes.get(cle);
      if (!g) this.volumes.set(cle, (g = embout(fil.tailleMm * CM)));
      this.embouts = [0, 1].map(() => new Mesh(g, metal));
    }
    for (const m of [this.fermoir, ...this.embouts]) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      this.collier.add(m);
    }
  }

  /* ---------- Où passe le fil ---------- */

  private calculerRayons(pendentif: Piece | undefined) {
    const longueur = this.composition!.longueurCm;
    const fil = this.pieces.get(this.composition!.filId);
    const mince = Math.max(0.05, ((fil?.tailleMm ?? 1) * CM) / 2);
    const cases = 240;
    const brut = new Float32Array(cases).fill(mince);
    this.rang.forEach((p, i) => {
      const demi = (p.longueurMm * CM) / 2;
      const [de, a] = [this.places[i]!.vers - demi, this.places[i]!.vers + demi];
      for (let k = Math.max(0, Math.floor((de / longueur) * cases)); k <= Math.min(cases - 1, Math.ceil((a / longueur) * cases)); k++)
        brut[k] = Math.max(brut[k]!, (p.tailleMm * CM) / 2);
    });
    // Le fil ne fait pas d'escaliers : il passe en douceur d'une perle à l'autre.
    this.rayons = brut.map((_, i) => {
      let [somme, n] = [0, 0];
      for (let k = -3; k <= 3; k++) {
        somme += brut[(i + k + cases) % cases]!;
        n++;
      }
      return somme / n;
    });
    this.lest = pendentif ? 1.2 + (pendentif.tailleMm * CM) * 0.5 : 0.4;
  }
  private lest = 0;

  private readonly rayonEn = (part: number) => {
    const x = (((part % 1) + 1) % 1) * this.rayons.length;
    const i = Math.floor(x);
    return this.rayons[i]! + (this.rayons[(i + 1) % this.rayons.length]! - this.rayons[i]!) * (x - i);
  };
  private readonly poidsEn = (part: number) => this.lest * Math.exp(-Math.pow((part - 0.5) * 14, 2));

  /** Reconstruit la ligne du fil à partir de la vue en cours. */
  private laCourbe() {
    if (this.courbe) return this.courbe;
    let points: Vector3[];
    if (this.mode === "porte") {
      points = [...this.tombe.points, this.tombe.points[0]!].map((p) => p.clone());
      points = arrondir(points);
    } else {
      const plate = courbePlate(this.composition!.longueurCm * 10);
      points = plate.points.map((p, i) => new Vector3(p.x * CM, this.rayonEn(plate.cumul[i]! / plate.longueur), p.y * CM));
    }
    this.courbe = { points, trace: new Trace(points) };
    return this.courbe;
  }

  /** Position et orientation à `s` centimètres du fermoir. */
  private situer(s: number, r: Repere) {
    const { points, trace } = this.laCourbe();
    // La ligne simulée peut être un cheveu plus longue ou plus courte que le fil.
    const cible = (s / this.composition!.longueurCm) * trace.longueur;
    const [i, t] = trace.situer(cible);
    const m = points.length - 1;
    const [a, b] = [points[i]!, points[Math.min(i + 1, m)]!];
    r.p.copy(a).lerp(b, t);
    const [avant, apres] = [points[i === 0 ? m - 1 : i - 1]!, points[i + 2 > m ? i + 2 - m : i + 2]!];
    r.t.copy(b).sub(avant).normalize().lerp(r.b.copy(apres).sub(a).normalize(), t).normalize();
    if (this.mode === "porte") normaleBuste(r.p.x, r.p.y, r.p.z, r.n);
    else r.n.set(0, 1, 0);
    r.n.addScaledVector(r.t, -r.n.dot(r.t)).normalize();
    r.b.crossVectors(r.n, r.t);
    return r;
  }

  private poserFil() {
    if (!this.fil.visible) return;
    const rayon = (this.pieces.get(this.composition!.filId)!.tailleMm * CM) / 2;
    const g = this.fil.geometry;
    const [pos, nor, uv] = [g.getAttribute("position") as BufferAttribute, g.getAttribute("normal") as BufferAttribute, g.getAttribute("uv") as BufferAttribute];
    const longueur = this.composition!.longueurCm;
    const r = nouveauRepere();
    const v = new Vector3();
    let k = 0;
    for (let i = 0; i <= PAS_FIL; i++) {
      const s = DEBUT_FIL + (i / PAS_FIL) * (longueur - DEBUT_FIL * 2);
      this.situer(s, r);
      for (let j = 0; j <= TOUR_FIL; j++) {
        const a = (j / TOUR_FIL) * Math.PI * 2;
        v.copy(r.n).multiplyScalar(Math.cos(a)).addScaledVector(r.b, Math.sin(a));
        pos.setXYZ(k, r.p.x + v.x * rayon, r.p.y + v.y * rayon, r.p.z + v.z * rayon);
        nor.setXYZ(k, v.x, v.y, v.z);
        uv.setXY(k, s / (rayon * 7), j / TOUR_FIL);
        k++;
      }
    }
    pos.needsUpdate = nor.needsUpdate = uv.needsUpdate = true;
  }

  /** Place chaque pièce. Renvoie vrai tant qu'une perle est encore en mouvement. */
  private poserPieces(maintenant: number) {
    const r = nouveauRepere();
    const m = new Matrix4();
    const glisse = adoucir((maintenant - this.depart) / 320);
    let bouge = glisse < 1;
    for (const p of this.places) p.s = p.de + (p.vers - p.de) * glisse;

    for (const { maille, rangs } of this.perles) {
      rangs.forEach((i, k) => {
        const piece = this.rang[i]!;
        const place = this.places[i]!;
        this.situer(place.s, r);
        // Posée sur la table si elle est grosse, tenue par le fil si elle est petite.
        if (this.mode === "plat") r.p.y = Math.max(r.p.y, (piece.tailleMm * CM) / 2);
        const alea = hasard((this.cles[i]! + 3) * 77 + piece.id);
        const face = piece.motif === "photo" || ["coeur", "etoile", "fleur", "lune", "medaille", "goutte", "cube"].includes(piece.forme);
        const roulis = face ? (alea() - 0.5) * 0.16 : alea() * Math.PI * 2;
        tournerRepere(r, roulis);
        let e = 1;
        if (place.ne) {
          const t = (maintenant - place.ne) / 380;
          if (t < 1) {
            e = Math.max(0.001, rebond(t));
            bouge = true;
          }
        }
        // La goutte pend sous le fil : son trou est en haut.
        if (piece.forme === "goutte") r.p.addScaledVector(r.b, -piece.tailleMm * CM * 0.36);
        m.makeBasis(r.t, r.b, r.n).scale(new Vector3(e, e, e)).setPosition(r.p);
        maille.setMatrixAt(k, m);
      });
      maille.instanceMatrix.needsUpdate = true;
      maille.computeBoundingSphere();
    }

    if (this.chaine) {
      const longueur = this.composition!.longueurCm;
      const n = this.chaine.count;
      for (let i = 0; i < n; i++) {
        this.situer(DEBUT_FIL * 0.75 + ((i + 0.5) / n) * (longueur - DEBUT_FIL * 1.5), r);
        tournerRepere(r, i % 2 ? Math.PI / 4 : -Math.PI / 4);
        this.chaine.setMatrixAt(i, m.makeBasis(r.t, r.b, r.n).setPosition(r.p));
      }
      this.chaine.instanceMatrix.needsUpdate = true;
    }

    if (this.fermoir) {
      this.situer(0, r);
      if (this.mode === "plat") r.p.y = 0.12;
      this.fermoir.matrix.makeBasis(r.t, r.b, r.n).setPosition(r.p);
      this.embouts.forEach((e, i) => {
        this.situer(i ? this.composition!.longueurCm - DEBUT_FIL : DEBUT_FIL, r);
        if (i) {
          r.t.negate();
          r.b.negate();
        }
        e.matrix.makeBasis(r.t, r.b, r.n).setPosition(r.p);
      });
    }

    if (this.pendentif) {
      const piece = this.pieces.get(this.composition!.pendentifId!)!;
      this.situer(this.placePendentif, r);
      const g = this.volumeDe(piece);
      if (!g.boundingBox) g.computeBoundingBox();
      const demi = g.boundingBox!.max.z;
      const bas = -HAUT_BELIERE - piece.tailleMm * CM;
      this.pendentif.matrixAutoUpdate = false;
      if (this.mode === "plat") {
        r.p.y = Math.max(r.p.y, demi);
        // Couché sur la table, il penche du fil vers le papier.
        const pente = Math.atan2(r.p.y - demi, -bas);
        this.pendentif.matrix.makeBasis(r.t, r.b, r.n).multiply(new Matrix4().makeRotationX(pente)).setPosition(r.p);
      } else {
        // Il pend à la verticale, sans entrer dans la peau.
        r.b.set(0, 1, 0);
        r.t.set(1, 0, 0);
        r.n.set(0, 0, 1);
        const p = r.p.clone();
        let recul = 0;
        for (const part of [0.25, 0.6, 1]) {
          const y = p.y + bas * part;
          for (let q = 0; q < 12 && distanceBuste(p.x, y, p.z + recul) < demi + 0.03; q++) recul += 0.12;
        }
        this.pendentif.matrix.makeBasis(r.t, r.b, r.n).multiply(new Matrix4().makeRotationX(-Math.min(0.5, recul / Math.max(1, -bas)))).setPosition(p);
      }
    }

    if (this.choisie !== null) {
      const piece = this.rang[this.choisie]!;
      this.situer(this.places[this.choisie]!.s, r);
      if (this.mode === "plat") r.p.y = Math.max(r.p.y, (piece.tailleMm * CM) / 2);
      const e = (Math.max(piece.tailleMm, 5) * CM) / 2 + 0.16;
      this.anneau.matrixAutoUpdate = false;
      this.anneau.matrix.makeBasis(r.b, r.n, r.t).scale(new Vector3(e, e, e)).setPosition(r.p);
    }
    return bouge;
  }

  /* ---------- La boucle de dessin ---------- */

  private demander() {
    this.perime = true;
    if (!this.image && this.vivante) this.image = requestAnimationFrame(this.tourner);
  }

  private readonly tourner = () => {
    this.image = 0;
    if (!this.vivante) return;
    this.perime = false;
    if (this.elan) {
      const part = (performance.now() - this.elan.debut) / 1900;
      const reste = 1.1 * (1 - adoucir(part));
      this.pivoter(this.elan.reste - reste);
      this.elan = part < 1 ? { ...this.elan, reste } : null;
    }
    const glisse = this.commandes?.update() ?? false;
    const bouge = this.dessiner();
    if (glisse || bouge || this.perime) this.demander();
  };

  private dessiner() {
    if (!this.composition) return false;
    let bouge = false;
    if (this.mode === "porte" && !this.tombe.calme) {
      this.tombe.avancer(5);
      this.courbe = null;
      bouge = true;
    }
    if (this.mode === "plat" && !this.courbe) this.laCourbe();
    this.poserFil();
    bouge = this.poserPieces(performance.now()) || bouge;
    this.rendu.render(this.scene, this.camera);
    return bouge;
  }

  /** Attend que le collier soit posé et les photos chargées, pour une image fixe. */
  poserTout() {
    this.tombe.avancer(900);
    this.courbe = null;
    for (const p of this.places) Object.assign(p, { s: p.vers, de: p.vers, ne: 0 });
    this.dessiner();
  }

  /* ---------- Toucher une perle ---------- */

  private ecouterClics() {
    let debut: { x: number; y: number; t: number } | null = null;
    this.toile.addEventListener("pointerdown", (e) => (debut = { x: e.clientX, y: e.clientY, t: e.timeStamp }));
    this.toile.addEventListener("pointerup", (e) => {
      if (!debut || !this.surClic) return;
      const immobile = Math.hypot(e.clientX - debut.x, e.clientY - debut.y) < 8 && e.timeStamp - debut.t < 500;
      debut = null;
      if (immobile) this.surClic(this.viser(e.clientX, e.clientY));
    });
  }

  private viser(x: number, y: number): number | null {
    const cadre = this.toile.getBoundingClientRect();
    const rayon = new Raycaster();
    rayon.setFromCamera(new Vector2(((x - cadre.left) / cadre.width) * 2 - 1, -((y - cadre.top) / cadre.height) * 2 + 1), this.camera);
    let trouve: { distance: number; index: number } | null = null;
    for (const { maille, rangs } of this.perles) {
      const [touche] = rayon.intersectObject(maille);
      if (touche && touche.instanceId !== undefined && (!trouve || touche.distance < trouve.distance))
        trouve = { distance: touche.distance, index: rangs[touche.instanceId]! };
    }
    return trouve?.index ?? null;
  }
}

/** Valeur lue sur une courbe donnée par quelques points. */
function enLigneBrisee(points: [number, number][], x: number) {
  const i = Math.min(points.length - 1, Math.max(1, points.findIndex(([px]) => px >= x)));
  const [[x0, y0], [x1, y1]] = [points[i - 1]!, points[i]!];
  return y0 + ((y1 - y0) * (Math.min(points.at(-1)![0], x) - x0)) / (x1 - x0);
}

/** Fait rouler une pièce autour du fil. */
function tournerRepere(r: Repere, angle: number) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const b = r.b.clone();
  r.b.multiplyScalar(c).addScaledVector(r.n, s);
  r.n.multiplyScalar(c).addScaledVector(b, -s);
}

/** Double le nombre de points et adoucit les angles de la ligne simulée. */
function arrondir(points: Vector3[]) {
  const m = points.length - 1;
  const lisse = points.map((p, i) => {
    const [a, b] = [points[(i - 1 + m) % m]!, points[(i + 1) % m]!];
    return p.clone().multiplyScalar(0.5).addScaledVector(a, 0.25).addScaledVector(b, 0.25);
  });
  lisse[m] = lisse[0]!.clone();
  const sortie: Vector3[] = [];
  for (let i = 0; i < m; i++) {
    const [a, b, c, d] = [lisse[(i - 1 + m) % m]!, lisse[i]!, lisse[i + 1]!, lisse[(i + 2) % m === 0 ? m : (i + 2) % m]!];
    sortie.push(b.clone());
    sortie.push(b.clone().add(c).multiplyScalar(0.5625).addScaledVector(a, -0.0625).addScaledVector(d, -0.0625));
  }
  sortie.push(lisse[m]!.clone());
  return sortie;
}
