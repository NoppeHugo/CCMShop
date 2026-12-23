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
import { distanceBuste, hauteurDevant, modelerBuste, normaleBuste, peauDevant, Tombe } from "./buste";
import { courbePlate, repartir, Trace } from "./courbes";
import { hasard } from "./dessin";
import { beliere, CM, embout, maillon, pasMaillon, volume, volumeFermoir, volumePhoto } from "./formes";
import { matiere, torsade } from "./matieres";

export type Vue = "plat" | "porte";
/** Tout le collier, ou de près ce qu'on est en train de choisir. */
export type Regard = "tout" | "devant" | "fermoir";
type Piece = Fourniture;
/** La caméra en chemin d'un point de vue à l'autre, et les bornes à lui rendre à l'arrivée. */
type Vol = { debut: number; de: Vector3; deCible: Vector3; vers: Vector3; versCible: Vector3; bornes: [number, number, number, number] };

/** Où se tient la caméra, ce qu'elle regarde, et de combien elle recule. */
type Cadre = { d: number; cible: Vector3; place: Vector3 };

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
  /** `baisse` : de combien le sujet descend dans l'image, en part de sa demi-hauteur, pour passer sous les boutons. */
  private detail: { quoi: Exclude<Regard, "tout">; largeurCm: number; baisse?: number } | null = null;
  private vol: Vol | null = null;
  /** Le recul du dernier cadrage : ce que la personne a rapproché ou éloigné se compte à partir de lui. */
  private recul = 1;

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
      c.addEventListener("start", () => {
        this.elan = null;
        this.atterrir();
      });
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

  /** Remet la caméra devant le collier entier. */
  recentrer() {
    this.detail = null;
    this.glisser();
  }

  /** Va voir de près le devant ou le fermoir, ou recule pour montrer tout le collier. */
  regarder(quoi: Regard) {
    if (quoi === (this.detail?.quoi ?? "tout")) return;
    this.detail = quoi === "tout" ? null : { quoi, largeurCm: quoi === "fermoir" ? 6.5 : 10, baisse: this.auTelephone ? 0.24 : 0 };
    this.glisser();
  }

  /** Une pièce de tout près, sans mouvement : pour l'encoder. */
  detailler(detail: { quoi: Exclude<Regard, "tout">; largeurCm: number }) {
    this.detail = detail;
    this.cadrer();
    this.demander();
  }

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
    const premiere = this.largeur === 0;
    const zoom = this.commandes && !this.vol ? this.camera.position.distanceTo(this.commandes.target) / this.recul : 1;
    this.largeur = l;
    this.hauteur = h;
    this.rendu.setSize(l, h, false);
    this.camera.aspect = l / h;
    this.camera.updateProjectionMatrix();
    // Au téléphone, la barre d'adresse qui se replie change la hauteur : la vue choisie doit y survivre.
    this.recadrer(!premiere);
    if (!premiere) this.approcher(zoom);
    this.demander();
  }

  /** Une image de ce qu'on voit, sur fond de couleur ou transparent. */
  photographier(cote: number, fond?: string, format = 1): HTMLCanvasElement {
    const [l, h] = [cote, Math.round(cote / format)];
    const nettete = this.rendu.getPixelRatio();
    const { fov, aspect } = this.camera;
    // Plus étroite que l'écran, la photo recule juste assez pour ne pas couper le collier, et lui laisse un peu d'air.
    const recul = 1.06 * Math.min(Math.max(1, aspect / format), Math.max(1, this.etendue() / (0.94 * format)));
    this.rendu.setPixelRatio(1);
    this.rendu.setSize(l, h, false);
    this.camera.aspect = l / h;
    this.camera.fov = (Math.atan(Math.tan((fov * Math.PI) / 360) * recul) * 360) / Math.PI;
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
    this.rendu.setSize(this.largeur, this.hauteur, false);
    Object.assign(this.camera, { fov, aspect });
    this.camera.updateProjectionMatrix();
    this.demander();
    return sortie;
  }

  /** Jusqu'où va le collier de part et d'autre du milieu, compté en demi-hauteurs d'image. */
  private etendue() {
    if (!this.composition) return 0;
    this.camera.updateMatrixWorld();
    const v = new Vector3();
    return this.camera.aspect * this.laCourbe().points.reduce((large, p) => Math.max(large, Math.abs(v.copy(p).project(this.camera).x)), 0);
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

  /** Demi-hauteur de l'image à un centimètre de la caméra. */
  private get ouverture() {
    return Math.tan((this.camera.fov * Math.PI) / 360);
  }

  private get auTelephone() {
    return this.largeur > 0 && this.largeur < 480;
  }

  private distancePour(l: number, h: number) {
    return Math.max(h, l / this.camera.aspect) / 2 / this.ouverture;
  }

  /** Un bord de l'image, de -1 en bas à 1 en haut, une fois mise de côté la place des boutons. */
  private bord(ou: 1 | -1, pixels: number) {
    return ou * (1 - (2 * pixels) / (this.hauteur || 400));
  }

  /**
   * Tout le collier posé sur la table, aussi grand que possible. Plus l'image est large, plus on se penche :
   * vu de biais, le collier s'aplatit et la caméra s'approche des perles.
   */
  private surLaTable(longueur: number, pend: number): Cadre {
    const { points } = courbePlate(longueur * 10);
    const v = this.ouverture;
    const pente = 0.39 + 0.36 * Math.min(1, Math.max(0, (this.camera.aspect - 1) / 0.55));
    const [cos, sin] = [Math.cos(pente), Math.sin(pente)];
    // Au téléphone, les boutons prennent le haut de l'image : le fermoir passe dessous.
    const [haut, bas] = [this.bord(1, this.auTelephone ? 66 : 28), this.bord(-1, 14)];
    const [fermoir, devant] = [Math.min(...points.map((p) => p.y)) * CM - 0.3, Math.max(...points.map((p) => p.y)) * CM + 0.8 + pend];
    // Un point de la table tombe sur l'image à -cos·a / ((d - sin·a)·v), où `a` est sa distance à la cible.
    const part = (bord: number) => (bord * v) / (bord * v * sin - cos);
    let d = (devant - fermoir) / (part(bas) - part(haut));
    let z = fermoir - part(haut) * d;
    const cote = v * this.camera.aspect * (1 - (2 * 14) / (this.largeur || 400));
    const large = Math.max(...points.map((p) => (Math.abs(p.x) * CM + 0.8) / cote + sin * (p.y * CM - z)));
    if (large > d) {
      d = large;
      z = (fermoir + devant) / 2 + ((haut + bas) * d * v) / (2 * cos);
    }
    return { d, cible: new Vector3(0, 0, z), place: new Vector3(0, d * cos, z + d * sin) };
  }

  /** Le collier porté, du cou jusqu'au bas du pendentif. */
  private auCou(longueur: number, pend: number): Cadre {
    const v = this.ouverture;
    const devant = hauteurDevant(longueur, pend > 0);
    // Plus près de la caméra que le cou, le bas du collier descend plus bas dans l'image.
    const avance = peauDevant(devant - pend) - 0.5;
    const [cou, fin] = [6.6, devant - pend - 1.1 - avance * 0.06];
    // À l'ordinateur, les couleurs de peau prennent le bas de l'image.
    const bas = -this.bord(-1, this.auTelephone ? 12 : 66);
    const d = Math.max(this.distancePour(Math.min(24, 19 + pend), 0), ((cou - fin) / v + bas * avance) / (1 + bas));
    const cible = new Vector3(0, (cou - d * v + fin + bas * (d - avance) * v) / 2, 1.5);
    return { d, cible, place: new Vector3(0, cible.y + d * 0.06, cible.z + d) };
  }

  /** Le devant ou le fermoir de près. Porté, le fermoir est dans la nuque : on garde tout le collier. */
  private dePres(longueur: number, pend: number): Cadre | null {
    if (!this.detail) return null;
    const { quoi, largeurCm, baisse = 0 } = this.detail;
    if (this.mode === "porte") {
      if (quoi === "fermoir") return null;
      const devant = hauteurDevant(longueur, pend > 0);
      const d = this.distancePour(largeurCm * 1.3, largeurCm * 0.7 + pend);
      const cible = new Vector3(0, devant - pend * 0.55 + baisse * d * this.ouverture, peauDevant(devant));
      return { d, cible, place: new Vector3(d * 0.2, d * 0.1, d * 0.97).add(cible) };
    }
    const ys = courbePlate(longueur * 10).points.map((p) => p.y * CM);
    const d = this.distancePour(largeurCm, largeurCm * 0.5 + pend);
    const z = quoi === "devant" ? Math.max(...ys) + pend * 0.62 : Math.min(...ys);
    const cible = new Vector3(0, largeurCm * 0.08, z - (baisse * d * this.ouverture) / 0.8);
    return { d, cible, place: new Vector3(d * 0.2, d * 0.8, d * 0.57).add(cible) };
  }

  /** Change de point de vue en glissant : un saut ferait perdre le collier des yeux. */
  private glisser() {
    const c = this.commandes;
    const [de, deCible] = [this.camera.position.clone(), c?.target.clone()];
    this.cadrer();
    if (c && deCible && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      this.vol = {
        debut: performance.now(),
        de: de.sub(deCible),
        deCible,
        vers: this.camera.position.clone().sub(c.target),
        versCible: c.target.clone(),
        bornes: [c.minPolarAngle, c.maxPolarAngle, c.minDistance, c.maxDistance],
      };
      [c.minPolarAngle, c.maxPolarAngle, c.minDistance, c.maxDistance] = [0, Math.PI, 0, Infinity];
    }
    this.demander();
  }

  private voler() {
    const { debut, de, deCible, vers, versCible } = this.vol!;
    const part = Math.min(1, (performance.now() - debut) / 800);
    const t = part * part * (3 - 2 * part);
    const cible = this.commandes!.target.lerpVectors(deCible, versCible, t);
    const ecart = new Vector3().lerpVectors(de, vers, t).setLength(de.length() ** (1 - t) * vers.length() ** t);
    this.camera.position.copy(cible).add(ecart);
    this.camera.lookAt(cible);
    if (part === 1) this.atterrir();
  }

  private atterrir() {
    if (!this.vol) return;
    const c = this.commandes!;
    [c.minPolarAngle, c.maxPolarAngle, c.minDistance, c.maxDistance] = this.vol.bornes;
    this.vol = null;
  }

  private cadrer() {
    this.vol = null;
    const porte = this.mode === "porte";
    const longueur = this.composition?.longueurCm ?? 45;
    const pendentif = this.composition?.pendentifId ? this.pieces.get(this.composition.pendentifId) : undefined;
    const pend = pendentif ? pendentif.tailleMm * CM + HAUT_BELIERE : 0;
    if (porte) {
      this.leBuste();
      this.lampe.position.set(-16, 26, 30);
      this.lampe.target.position.set(0, -4, 2);
    } else {
      this.lampe.position.set(-15, 30, -9);
      this.lampe.target.position.set(0, 0, 0);
    }
    const tout = porte ? this.auCou(longueur, pend) : this.surLaTable(longueur, pend);
    const { d, cible, place } = this.dePres(longueur, pend) ?? tout;
    this.recul = place.distanceTo(cible);
    this.camera.position.copy(place);
    this.camera.lookAt(cible);
    const c = this.commandes;
    if (c) {
      c.target.copy(cible);
      // De près aussi, on peut reculer jusqu'à revoir tout le collier.
      const loin = Math.max(d, tout.d) * 1.25;
      [c.minPolarAngle, c.maxPolarAngle, c.minDistance, c.maxDistance] = porte ? [1.05, 1.75, d * 0.42, loin] : [0.02, 1.35, Math.max(3, d * 0.28), loin];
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
    // En plein mouvement, il n'y a pas encore d'angle à garder : on va tout droit au but.
    if (!garderAngle || !c || this.vol) {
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
    if (this.vol) this.voler();
    const glisse = this.commandes?.update() ?? false;
    const bouge = this.dessiner();
    if (glisse || bouge || this.perime || this.vol) this.demander();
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
