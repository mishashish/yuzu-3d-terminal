import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

/**
 * Centered Fixed 3D VRM Stage:
 * - Grounded 2-bone analytic leg IK (feet ALWAYS planted on the floor!)
 * - 8 expressive poses & animations: wave, headpat, kiss, peace, dance, spin, shy, pout
 * - Live facial expressions (blink, happy, wink, surprised, angry/pout, relaxed) + talking lip-sync
 * - Real VRM SpringBone hair & skirt physics + Eye LookAt cursor tracking
 * - Spontaneous cute comments + scroll-linked camera framing
 */

const DOWN = new THREE.Vector3(0, -1, 0);
const AXIS_X = new THREE.Vector3(1, 0, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _qc = new THREE.Quaternion();

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (x) => {
  const c = clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
};
const envelope = (p) => smooth(Math.min(p / 0.16, (1 - p) / 0.22, 1));

export const CAMERA_PRESETS = {
  hero: { pos: [0, 1.12, 3.15], target: [0, 0.88, 0] },
  face: { pos: [0.06, 1.42, 1.38], target: [0, 1.36, 0] },
  mini: { pos: [0, 1.37, 1.42], target: [0, 1.33, 0] },
  miniWaist: { pos: [0, 1.25, 1.96], target: [0, 1.20, 0] },
  miniFull: { pos: [0, 0.92, 3.52], target: [0, 0.83, 0] },
  outfit: { pos: [-0.42, 0.96, 2.25], target: [0, 0.86, 0] },
  full: { pos: [0.22, 1.08, 3.65], target: [0, 0.84, 0] },
};

const SCROLL_CAMERAS = [
  { pos: new THREE.Vector3(0, 1.12, 3.15), target: new THREE.Vector3(0, 0.88, 0) },
  { pos: new THREE.Vector3(0.45, 1.24, 2.35), target: new THREE.Vector3(0, 1.05, 0) },
  { pos: new THREE.Vector3(-0.55, 1.06, 2.75), target: new THREE.Vector3(0, 0.88, 0) },
  { pos: new THREE.Vector3(0.15, 1.08, 3.45), target: new THREE.Vector3(0, 0.85, 0) },
];

const REACTIONS = {
  wave: { dur: 2.4, text: 'Hey there, handsome!' },
  headpat: { dur: 2.2, text: 'Hehe~ pet me a little more!' },
  kiss: { dur: 2.5, text: 'Catch this blown kiss~' },
  peace: { dur: 2.4, text: 'Take a pic of me!' },
  dance: { dur: 5.6, text: 'Dancing just for you~' },
  spin: { dur: 2.2, text: 'Ta-da~ check me out from every angle!' },
  happy: { dur: 2.0, text: 'WAGMI! Sending $YUZU to the moon!' },
  shy: { dur: 2.3, text: 'Hey, don\'t stare so close...' },
  pout: { dur: 2.4, text: 'Hmph! Pet my head right now!' },
  bonk: { dur: 2.6, text: 'Ow!! Why are you throwing orbs at me?!' },
};

const IDLE_COMMENTS = [
  'Talk to me in the terminal~',
  'Hey, rub my head to level up BOND!',
  'Want me to dance for you?',
  'My heartbeat races for $YUZU~',
  'Wave your cursor and I\'ll wave back!',
];

function glowTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(155, 232, 255, 0.36)');
  grad.addColorStop(0.35, 'rgba(180, 200, 230, 0.18)');
  grad.addColorStop(0.7, 'rgba(120, 145, 180, 0.05)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function sparkTexture(heart = false) {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  if (heart) {
    g.save();
    g.translate(s / 2, s / 2 + 2);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(0, 14);
    g.bezierCurveTo(-22, -2, -24, -22, -9, -22);
    g.bezierCurveTo(-2, -22, 0, -15, 0, -11);
    g.bezierCurveTo(0, -15, 2, -22, 9, -22);
    g.bezierCurveTo(24, -22, 22, -2, 0, 14);
    g.closePath();
    g.fill();
    g.restore();
  } else {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.65)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CharacterStage {
  constructor(container, opts = {}) {
    this.container = container;
    this.opts = opts;
    this.isMini = !!opts.isMini;

    this.clock = new THREE.Clock();
    this.t = 0;
    this.vrm = null;
    this.bones = null;
    this.legs = [];

    this.params = {
      sway: 0.75,
      breathe: 0.85,
      headTilt: 0.8,
      sparkles: 0.8,
    };
    this.turntable = false;
    this.turntableAngle = 0;
    this.aiBody = null;
    this.aiBodyBlend = 0;
    this.aiTurnAngle = 0;
    this.outfitMode = 'full'; // 'full' | 'open' | 'beach'
    this.viewMode = 'normal'; // 'normal' | 'skeleton' | 'wireframe'
    this.skeletonHelper = null;
    this.jointMarkers = [];
    this.rigStats = { bones: 0, tris: 0, meshes: 0, springs: 0 };
    this.scrollProgress = 0;
    this.cameraOverride = null;
    this.userDragging = false;

    this.mouse = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.lastMove = 0;
    this.lastMouseX = 0;
    this.waveEnergy = 0;
    this.lastWave = 0;
    this.isHover = false;
    this.hover = 0;
    this.turn = 0;

    this.excitement = 0;
    this.bpm = 96;
    this.beatPhase = 0;
    this.lastBeatTrigger = 0;
    this.heartbeatAudioOn = false;
    this.audioCtx = null;
    this.danceMusicTimers = [];
    this.danceMusicGain = null;
    this.offended = false;
    this.offendedBlend = 0;
    this.patCount = 0;
    this.affection = 15; // 0..100 affection XP -> levels up Bond Level 1..5!
    this.bondLevel = 1;
    try {
      const saved = JSON.parse(localStorage.getItem('yuzu_bond_v1') || 'null');
      if (saved && typeof saved === 'object') {
        if (Number.isFinite(saved.patCount)) this.patCount = Math.max(0, Math.floor(saved.patCount));
        if (Number.isFinite(saved.affection)) this.affection = clamp(saved.affection, 0, 100);
        if (Number.isFinite(saved.bondLevel)) this.bondLevel = clamp(Math.floor(saved.bondLevel), 1, 5);
      }
    } catch { }
    this.rubEnergy = 0;
    this.isPointerDown = false;
    this.talkTimer = 0;
    this.isSpeaking = false;
    this.idleCommentTimer = 11;

    this.reaction = null;
    this.bodyClicks = 0;
    this.orbHitCount = 0;
    this.dragOrb = null;
    this.dragPlane = new THREE.Plane();
    this.dragPrev = new THREE.Vector3();
    this.dragVel = new THREE.Vector3();
    this.throwableOrbs = [];
    this.blinkTimer = 1.6;
    this.blinkT = -1;
    this.happyE = 0;
    this.angryE = 0;
    this.surprise = 0;

    this.fpsFrames = 0;
    this.fpsLast = performance.now();
    this.fps = 60;

    this._initRenderer();
    this._initScene();
    this._resize();
    this._initHearts();
    this._initScanRing();
    this._initEvents();
    this.cinema = null;
    this.screenShake = 0;
    this.defaultModelUrl = opts.modelUrl;
    this.load(opts.modelUrl);
    this.renderer.setAnimationLoop(() => this._tick());
  }

  _initRenderer() {
    this.isPhone = !this.isMini && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);
    // MSAA is cheap on tile-based mobile GPUs and keeps edges clean at 1.5x DPR; preserveDrawingBuffer enables 3D Photo Card snapshots
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.isMini ? 2 : 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);
    window.addEventListener('resize', () => this._resize());
    this._lowFpsStreak = 0;
    this._frameParity = 0;
  }

  _resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Phones: ignore the small height jitter from the browser URL bar showing/hiding while scrolling
    if (this.isPhone && this._lastW === w && this._lastH && Math.abs(h - this._lastH) / this._lastH < 0.25) return;
    this._lastW = w;
    this._lastH = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.isMini ? 2 : (w < 768 ? 1.5 : 1.5)));
    this.renderer.setSize(w, h, false);
    if (this.camera) {
      this.camera.aspect = w / h;
      const portrait = !this.isMini && w / h < 0.78;
      // Keep crisp 26deg portrait lens in mini extension mode; widen on tall phone screens on main site
      this.camera.fov = this.isMini ? 26 : (portrait ? 40 : 28);
      // Phones: shift the frame slightly so her head has breathing room below the header while staying above cards
      if (portrait) this.camera.setViewOffset(w, h, 0, Math.round(h * 0.045), w, h);
      else this.camera.clearViewOffset();
      this.camera.updateProjectionMatrix();
    }
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.miniPresetKey = 'mini';
    const initPreset = this.isMini ? CAMERA_PRESETS.mini : CAMERA_PRESETS.hero;
    this.camera = new THREE.PerspectiveCamera(this.isMini ? 26 : 28, window.innerWidth / window.innerHeight, 0.1, 50);
    this.camera.position.set(...initPreset.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...initPreset.target);
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.55;
    this.controls.minPolarAngle = Math.PI * 0.28;
    this.controls.maxPolarAngle = Math.PI * 0.55;
    this.controls.update();
    // Phones: let vertical swipes scroll the page (horizontal swipe still rotates her)
    if (this.isPhone) {
      this.renderer.domElement.style.touchAction = 'pan-y';
    }

    if (this.isMini) {
      this.cameraOverride = {
        pos: new THREE.Vector3(...initPreset.pos),
        target: new THREE.Vector3(...initPreset.target),
      };
    }

    this.controls.addEventListener('start', () => {
      this.userDragging = true;
      if (!this.isMini) {
        this.cameraOverride = null;
      }
    });
    this.controls.addEventListener('end', () => {
      this.userDragging = false;
    });

    // Studio Environment for real liquid-chrome & glossy pink glass reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.75;
    pmrem.dispose();

    // Editorial Obsidian & Liquid Mercury Studio Lighting (balanced for MToon facial detail in mini mode)
    this.scene.add(new THREE.HemisphereLight(0xeef4ff, 0x05070a, this.isMini ? 0.85 : 1.05));
    const key = new THREE.DirectionalLight(0xffffff, this.isMini ? 1.15 : 1.6);
    key.position.set(1.2, 3.2, 2.8);
    this.scene.add(key);
    const rimIce = new THREE.DirectionalLight(0x9be8ff, 2.35);
    rimIce.position.set(-2.8, 2.3, -1.8);
    this.scene.add(rimIce);
    const rimWarm = new THREE.DirectionalLight(0xffcfa3, 1.55);
    rimWarm.position.set(2.8, 1.8, -1.8);
    this.scene.add(rimWarm);
    const rimSteel = new THREE.DirectionalLight(0x6e85a8, 0.9);
    rimSteel.position.set(0, -1.2, 2.2);
    this.scene.add(rimSteel);

    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);

    this.lookTarget = new THREE.Object3D();
    this.scene.add(this.lookTarget);

    // High-fashion Liquid Mercury Chrome & Smoked Obsidian Glass materials
    this.artObjects = [];
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf2f6ff,
      metalness: 0.98,
      roughness: 0.06,
      envMapIntensity: 1.75,
    });
    const darkChromeMat = new THREE.MeshStandardMaterial({
      color: 0x1b222e,
      metalness: 0.96,
      roughness: 0.09,
      envMapIntensity: 1.65,
    });
    const pinkGlassMat = new THREE.MeshStandardMaterial({
      color: 0xd6e6ff,
      metalness: 0.55,
      roughness: 0.05,
      transparent: true,
      opacity: 0.72,
      envMapIntensity: 1.9,
    });
    const cyanGlassMat = new THREE.MeshStandardMaterial({
      color: 0x9be8ff,
      metalness: 0.45,
      roughness: 0.05,
      transparent: true,
      opacity: 0.68,
      envMapIntensity: 1.9,
    });

    // 1. FULL 360° CYBER Y2K 3D ENVIRONMENT INSTALLATION (skipped in ultra-fast Chrome Extension ?mini=1 mode!)
    if (!this.isMini) {
      const installGroup = new THREE.Group();
      this.scene.add(installGroup);
      const isMobile = window.innerWidth < 768;

      // Subtle smoked-steel perspective floor grid fading into obsidian void
      const grid = new THREE.GridHelper(22, isMobile ? 22 : 34, 0x222c3b, 0x0d1118);
      grid.position.y = -0.002;
      grid.material.transparent = true;
      grid.material.opacity = 0.36;
      installGroup.add(grid);

      const ribbonMat = new THREE.MeshStandardMaterial({
        color: 0xe8f0fc,
        metalness: 0.95,
        roughness: 0.07,
        transparent: true,
        opacity: 0.88,
        envMapIntensity: 1.8,
      });
      const violetGlassMat = new THREE.MeshStandardMaterial({
        color: 0x2a3547,
        metalness: 0.86,
        roughness: 0.08,
        transparent: true,
        opacity: 0.76,
        envMapIntensity: 1.7,
      });

      // A. 360° Flowing Iridescent Liquid-Glass Ribbons (6 sculptural waves encircling the entire 360° dome)
      const makeRibbon = (pts) => {
        const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
        return new THREE.TubeGeometry(curve, 56, 0.044, 10, false);
      };
      const baseRibbon = [
        [-3.2, 0.25, -1.35],
        [-2.4, 0.58, -1.78],
        [-1.82, 0.22, -1.55],
        [-1.52, 0.88, -1.98],
        [-1.98, 1.56, -1.68],
        [-1.46, 2.12, -1.88],
        [-0.82, 2.42, -2.08],
      ];
      for (let k = 0; k < 3; k++) {
        const rotY = (k * Math.PI * 2) / 3;
        const pair = new THREE.Group();
        pair.rotation.y = rotY;
        for (const side of [-1, 1]) {
          const pts = baseRibbon.map(([x, y, z]) => [x * (side === -1 ? 1 : -1), y, z]);
          pair.add(new THREE.Mesh(makeRibbon(pts), ribbonMat));
        }
        installGroup.add(pair);
      }

      // B. 360° Liquid-Chrome 4-Point Y2K Stars (28 beveled 3D stars all around the 360° sky & flanks)
      const starShape = new THREE.Shape();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 1 : 0.22;
        if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      starShape.closePath();
      const starGeo = new THREE.ExtrudeGeometry(starShape, {
        depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2,
      });
      starGeo.center();

      const starMats = [chromeMat, pinkGlassMat, cyanGlassMat, chromeMat];
      const starCount = isMobile ? 16 : 28;
      for (let i = 0; i < starCount; i++) {
        const angle = (i / starCount) * Math.PI * 2 + (i % 2) * 0.11;
        const r = 2.45 + (i % 4) * 0.62;
        const y = 0.35 + ((i * 7) % 10) * 0.28;
        const sc = 0.065 + (i % 3) * 0.032;
        const st = new THREE.Mesh(starGeo, starMats[i % starMats.length]);
        st.position.set(Math.sin(angle) * r, y, -Math.cos(angle) * r);
        st.scale.setScalar(sc);
        st.lookAt(0, y, 0);
        installGroup.add(st);
        this.artObjects.push({ mesh: st, rx: 0.12 * (i % 2 ? 1 : -1), ry: 0.45 + (i % 3) * 0.15, baseY: y, phase: i * 0.9 });
      }

      // C. 360° Faceted Crystal Glass Shards & Prisms (iridescent shards floating all around 360°)
      const shardGeo = new THREE.OctahedronGeometry(0.16, 0);
      shardGeo.scale(0.62, 1.85, 0.52);
      const shardMats = [pinkGlassMat, cyanGlassMat, violetGlassMat, chromeMat, ribbonMat];
      const shardCount = isMobile ? 14 : 24;
      for (let i = 0; i < shardCount; i++) {
        const angle = (i / shardCount) * Math.PI * 2 + 0.18;
        const r = 2.35 + (i % 3) * 0.78;
        const y = 0.38 + ((i * 5) % 9) * 0.31;
        const sc = 0.68 + (i % 4) * 0.24;
        const sh = new THREE.Mesh(shardGeo, shardMats[i % shardMats.length]);
        sh.position.set(Math.sin(angle) * r, y, -Math.cos(angle) * r);
        sh.scale.setScalar(sc);
        installGroup.add(sh);
        this.artObjects.push({
          mesh: sh,
          rx: (i % 2 ? 0.28 : -0.24),
          ry: (i % 3 ? 0.36 : -0.32),
          baseY: y,
          phase: i * 1.3,
        });
      }

      // D. 360° Glossy Chrome & Translucent Glass Orbs (optimized 16x16 segments for 60 FPS)
      const decoOrbGeo = new THREE.SphereGeometry(1, 16, 16);
      const orbMats = [pinkGlassMat, chromeMat, cyanGlassMat, violetGlassMat, chromeMat];
      const orbCount = isMobile ? 16 : 26;
      for (let i = 0; i < orbCount; i++) {
        const angle = (i / orbCount) * Math.PI * 2 + 0.07;
        // Keep a clean pocket directly behind Yuzu's face so her silhouette stays crisp
        const isCenterBack = Math.abs(Math.sin(angle)) < 0.24 && Math.cos(angle) > 0.8;
        const r = isCenterBack ? 4.3 : 2.25 + (i % 4) * 0.68;
        const y = 0.28 + ((i * 3) % 8) * 0.34;
        const rad = 0.08 + (i % 4) * 0.045;
        const sp = new THREE.Mesh(decoOrbGeo, orbMats[i % orbMats.length]);
        sp.position.set(Math.sin(angle) * r, y, -Math.cos(angle) * r);
        sp.scale.setScalar(rad);
        installGroup.add(sp);
        this.artObjects.push({
          mesh: sp,
          rx: 0.15,
          ry: 0.22 * (i % 2 ? 1 : -1),
          baseY: y,
          phase: i * 0.75,
        });
      }

      // E. 360° Real 3D Chrome Tribals from user's 1.blend (/models/tribals.glb)
      // Deferred until after Yuzu VRM loads (and skipped on phones) so 100% of bandwidth goes to Yuzu first!
      this._loadTribals = () => {
        if (this._tribalsLoaded || this.isPhone) return;
        this._tribalsLoaded = true;
        const tribalLoader = new GLTFLoader();
        tribalLoader.load('/models/tribals.glb', (gltf) => {
        const byName = {};
        gltf.scene.traverse((o) => {
          if (o.isMesh && o.geometry) {
            const g = o.geometry.clone();
            g.rotateX(Math.PI / 2);
            g.computeVertexNormals();
            byName[o.name] = g;
          }
        });

        const placeArchPair = (name, x, y, z, scale, spinZ, tiltY, mat = chromeMat) => {
          const geo = byName[name];
          if (!geo) return;
          for (const side of [-1, 1]) {
            const holder = new THREE.Group();
            holder.position.set(x * side, y, z);
            holder.rotation.y = -side * tiltY;
            const m = new THREE.Mesh(geo, mat);
            m.rotation.z = side * spinZ;
            m.scale.set(side === 1 ? -scale : scale, scale, scale * 1.25);
            holder.add(m);
            installGroup.add(holder);
          }
        };

        // Hero bg-y2k style chrome tribal portal arch framing Yuzu cleanly
        placeArchPair('tribal_00', 1.68, 1.98, -1.85, 1.65, -0.32, 0.24, chromeMat);
        placeArchPair('tribal_04', 1.95, 1.24, -1.72, 1.72, 0.14, 0.30, chromeMat);
        placeArchPair('tribal_09', 1.80, 0.48, -1.65, 1.55, 0.42, 0.26, darkChromeMat);
        placeArchPair('tribal_03', 2.52, 1.56, -1.95, 1.38, -0.55, 0.36, chromeMat);

        // Full 360° surrounding tribal ring (sides, behind camera, upper dome)
        const allNames = Object.keys(byName);
        if (allNames.length) {
          const ringAngles = [
            -1.05, 1.05, -1.55, 1.55, -2.05, 2.05, -2.55, 2.55, Math.PI,
            -1.32, 1.32, -2.30, 2.30, 2.90, -2.90,
          ];
          ringAngles.forEach((ang, idx) => {
            const nm = allNames[idx % allNames.length];
            const geo = byName[nm];
            if (!geo) return;
            const r = 3.25 + (idx % 3) * 0.55;
            const y = idx >= 9 ? 2.25 + (idx % 2) * 0.45 : 0.95 + (idx % 3) * 0.42;
            const sc = 1.45 + (idx % 3) * 0.28;
            const holder = new THREE.Group();
            holder.position.set(Math.sin(ang) * r, y, -Math.cos(ang) * r);
            holder.lookAt(0, y, 0);
            const m = new THREE.Mesh(geo, idx % 3 === 0 ? darkChromeMat : chromeMat);
            m.rotation.z = (idx % 2 ? 0.28 : -0.28);
            m.scale.set(sc, sc, sc * 1.2);
            holder.add(m);
            installGroup.add(holder);
          });
        }
        });
      };
    } // end !this.isMini

    // Real 3D Pulsing Heartbeat Aura Ring on the podium floor (pulses on every lub-dub!)
    this.heartAura = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.56, 72),
      new THREE.MeshBasicMaterial({ color: 0xff8bcb, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
    );
    this.heartAura.rotation.x = -Math.PI / 2;
    this.heartAura.position.y = 0.004;
    this.scene.add(this.heartAura);

    // 2. Grabbable & Throwable Glossy Pink/Cyan Glass Spheres nestled along the 3D installation (full stage only)
    if (!this.isMini) {
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 4), pinkGlassMat);
      blob.position.set(1.24, 0.78, -0.75);
      this.scene.add(blob);
      this.throwableOrbs.push({ mesh: blob, home: blob.position.clone(), vel: new THREE.Vector3(), state: 'idle', timer: 0, hitCooldown: 0, rx: 0.22, ry: -0.20, phase: 2.1 });

      const orbLeft = new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 32), pinkGlassMat);
      orbLeft.position.set(-1.32, 1.28, -0.82);
      this.scene.add(orbLeft);
      this.throwableOrbs.push({ mesh: orbLeft, home: orbLeft.position.clone(), vel: new THREE.Vector3(), state: 'idle', timer: 0, hitCooldown: 0, rx: 0.12, ry: 0.18, phase: 1.1 });

      const orbRight = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 32), cyanGlassMat);
      orbRight.position.set(1.26, 1.52, -0.85);
      this.scene.add(orbRight);
      this.throwableOrbs.push({ mesh: orbRight, home: orbRight.position.clone(), vel: new THREE.Vector3(), state: 'idle', timer: 0, hitCooldown: 0, rx: -0.14, ry: 0.20, phase: 3.2 });
    }

    // Clean podium glow
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0.42, depthWrite: false })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.001;
    this.scene.add(glow);

    const ringMat = (color, opacity) =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
    this.ring1 = new THREE.Mesh(new THREE.RingGeometry(0.64, 0.646, 96), ringMat(0xd9d9e8, 0.28));
    this.ring1.rotation.x = -Math.PI / 2;
    this.ring1.position.y = 0.002;
    this.scene.add(this.ring1);

    this.ring2 = new THREE.Mesh(new THREE.RingGeometry(0.86, 0.864, 96, 1, 0, Math.PI * 1.4), ringMat(0x9be8ff, 0.28));
    this.ring2.rotation.x = -Math.PI / 2;
    this.ring2.position.y = 0.002;
    this.scene.add(this.ring2);

    const count = 48;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    this.sparkSeeds = [];
    const palette = [new THREE.Color('#FFFFFF'), new THREE.Color('#DCE6F5'), new THREE.Color('#9BE8FF'), new THREE.Color('#FFCFA3'), new THREE.Color('#B8C8E0')];
    for (let i = 0; i < count; i++) {
      this.sparkSeeds.push({
        r: 0.52 + Math.random() * 0.9,
        a: Math.random() * Math.PI * 2,
        y: Math.random() * 1.95,
        s: 0.16 + Math.random() * 0.35,
      });
      const c = palette[i % palette.length];
      col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.sparks = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.048,
        map: sparkTexture(false),
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.scene.add(this.sparks);
  }

  _initHearts() {
    const count = 26;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    this.hearts = [];
    const palette = [new THREE.Color('#ff5ea8'), new THREE.Color('#14F195'), new THREE.Color('#c084fc')];
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 1] = -10;
      const c = palette[i % palette.length];
      col.set([c.r, c.g, c.b], i * 3);
      this.hearts.push({ p: new THREE.Vector3(0, -10, 0), v: new THREE.Vector3(), life: 0 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.heartPoints = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.095,
        map: sparkTexture(true),
        vertexColors: true,
        transparent: true,
        depthWrite: false,
      })
    );
    this.scene.add(this.heartPoints);
  }

  _burstHearts(origin = new THREE.Vector3(0, 1.4, 0.1)) {
    for (const h of this.hearts) {
      h.p.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const sp = 0.35 + Math.random() * 0.55;
      h.v.set(Math.cos(a) * sp, 0.65 + Math.random() * 0.85, Math.sin(a) * sp);
      h.life = 0.95 + Math.random() * 0.45;
    }
  }

  _initScanRing() {
    const grp = new THREE.Group();
    grp.visible = false;

    const addMat = (color, opacity) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

    const core = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.015, 20, 96), addMat(0x72e7ff, 0.96));
    core.rotation.x = Math.PI / 2;

    const lime = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.008, 16, 96), addMat(0xc8ff65, 0.88));
    lime.rotation.x = Math.PI / 2;

    const arcPink = new THREE.Mesh(new THREE.RingGeometry(0.71, 0.748, 96, 1, 0, Math.PI * 1.35), addMat(0xff5ea8, 0.85));
    arcPink.rotation.x = -Math.PI / 2;

    const arcCyan = new THREE.Mesh(new THREE.RingGeometry(0.765, 0.785, 96, 1, Math.PI * 0.6, Math.PI * 0.92), addMat(0x72e7ff, 0.72));
    arcCyan.rotation.x = -Math.PI / 2;

    const disc = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.66, 64), addMat(0x72e7ff, 0.17));
    disc.rotation.x = -Math.PI / 2;

    const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.24, 64, 1, true), addMat(0x72e7ff, 0.13));
    curtain.position.y = -0.12;

    const light = new THREE.PointLight(0x72e7ff, 0, 2.8, 1.6);
    light.position.set(0, 0.04, 0.48);

    grp.add(core, lime, arcPink, arcCyan, disc, curtain, light);
    this.scene.add(grp);
    this.scanRing = grp;
    this.scanParts = { core, lime, arcPink, arcCyan, disc, curtain, light };
  }

  _initEvents() {
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hitBox = new THREE.Box3(new THREE.Vector3(-0.34, 0, -0.3), new THREE.Vector3(0.34, 1.68, 0.3));
    const hit = new THREE.Vector3();

    const toNdc = (e) => ({
      x: (e.clientX / window.innerWidth) * 2 - 1,
      y: -(e.clientY / window.innerHeight) * 2 + 1,
    });

    window.addEventListener('pointermove', (e) => {
      const p = toNdc(e);
      this.mouse.x = clamp(p.x, -1.3, 1.3);
      this.mouse.y = clamp(p.y, -1.2, 1.2);
      this.lastMove = performance.now();

      // Dragging a grabbed 3D glass orb to aim & throw at Yuzu!
      if (this.dragOrb) {
        ndc.set(p.x, p.y);
        ray.setFromCamera(ndc, this.camera);
        if (ray.ray.intersectPlane(this.dragPlane, hit)) {
          this.dragVel.subVectors(hit, this.dragPrev).multiplyScalar(28);
          if (this.dragVel.length() > 14) this.dragVel.setLength(14);
          this.dragOrb.mesh.position.lerp(hit, 0.78);
          this.dragPrev.copy(hit);
        }
        this.renderer.domElement.style.cursor = 'grabbing';
        return;
      }

      const dx = Math.abs(e.clientX - this.lastMouseX);
      this.lastMouseX = e.clientX;
      this.waveEnergy = Math.min(2, this.waveEnergy + dx * 0.0028);
      if (this.waveEnergy > 1.55 && performance.now() - this.lastWave > 4000 && this.vrm) {
        this.lastWave = performance.now();
        this.waveEnergy = 0;
        this.react('wave');
      }

      let hoverOrb = false;
      if (this.throwableOrbs.length) {
        ndc.set(p.x, p.y);
        ray.setFromCamera(ndc, this.camera);
        hoverOrb = ray.intersectObjects(this.throwableOrbs.map((o) => o.mesh), false).length > 0;
      }

      if (this.vrm) {
        ndc.set(p.x, p.y);
        ray.setFromCamera(ndc, this.camera);
        this.isHover = !hoverOrb && ray.ray.intersectsBox(hitBox);

        // Rub-to-Pet Head Mechanic: hold & rub cursor over her head to build Affection & Bond Level!
        if (this.isPointerDown && ray.ray.intersectBox(hitBox, hit) && hit.y > 1.24) {
          this.rubEnergy += dx * 0.012;
          if (this.rubEnergy > 0.85) {
            this.rubEnergy = 0;
            this.react('headpat', hit);
          }
        }
      }
      this.renderer.domElement.style.cursor = hoverOrb ? 'grab' : this.isHover ? 'pointer' : 'grab';
    });

    let down = null;
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      const p = toNdc(e);
      ndc.set(p.x, p.y);
      ray.setFromCamera(ndc, this.camera);
      // Check if user grabbed one of the floating 3D glass orbs!
      const orbHits = ray.intersectObjects(this.throwableOrbs.map((o) => o.mesh), false);
      if (orbHits.length > 0) {
        const hitMesh = orbHits[0].object;
        const orb = this.throwableOrbs.find((o) => o.mesh === hitMesh);
        if (orb) {
          this.dragOrb = orb;
          orb.state = 'grabbed';
          orb.vel.set(0, 0, 0);
          orb.timer = 0;
          this.controls.enabled = false;
          const camDir = new THREE.Vector3();
          this.camera.getWorldDirection(camDir);
          this.dragPlane.setFromNormalAndCoplanarPoint(camDir, orb.mesh.position);
          this.dragPrev.copy(orb.mesh.position);
          this.dragVel.set(0, 0, 0);
          this.renderer.domElement.style.cursor = 'grabbing';
          return;
        }
      }
      down = { x: e.clientX, y: e.clientY };
      this.isPointerDown = true;
    });
    window.addEventListener('pointerup', () => {
      this.isPointerDown = false;
      if (this.dragOrb) {
        const orb = this.dragOrb;
        this.dragOrb = null;
        this.controls.enabled = true;
        orb.state = 'thrown';
        orb.timer = 0;
        orb.hitCooldown = 0;
        // Aim-assisted throw toward Yuzu so flicking or clicking an orb feels super responsive!
        const toYuzu = new THREE.Vector3(0, 1.24, 0.02).sub(orb.mesh.position);
        const dist = toYuzu.length();
        const aimVel = toYuzu.normalize().multiplyScalar(Math.max(4.8, dist * 3.8));
        aimVel.y += 1.25; // slight upward arc to counter gravity
        if (this.dragVel.length() < 1.6) {
          orb.vel.copy(aimVel);
        } else {
          orb.vel.copy(this.dragVel).lerp(aimVel, 0.55);
        }
      }
    });
    dom.addEventListener('pointerup', (e) => {
      if (!down || !this.vrm) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved > 6) return;
      const p = toNdc(e);
      ndc.set(p.x, p.y);
      ray.setFromCamera(ndc, this.camera);
      if (!ray.ray.intersectsBox(hitBox, hit)) return;
      if (hit.y > 1.28) {
        this.react('headpat', hit);
      } else {
        this.surprise = 1;
        const cycle = ['kiss', 'peace', 'dance', 'shy', 'pout', 'spin'];
        this.react(cycle[this.bodyClicks++ % cycle.length], hit);
      }
    });
  }

  react(type, origin = null, customText = null) {
    const def = REACTIONS[type] || REACTIONS.happy;
    this.reaction = { type: REACTIONS[type] ? type : 'happy', time: 0, dur: def.dur };
    this.excitement = Math.min(1, this.excitement + (type === 'headpat' || type === 'kiss' ? 0.9 : 0.65));
    this.talkTimer = 1.9;
    this.idleCommentTimer = 15;

    // Affection & Bond Level progression mechanic!
    const gain = type === 'headpat' ? 14 : type === 'kiss' ? 12 : type === 'bonk' ? -12 : type === 'pout' ? -6 : 6;
    this.affection = clamp(this.affection + gain, 0, 100);
    const nextLvl = Math.min(5, 1 + Math.floor(this.affection / 22));
    let leveledUp = false;
    if (nextLvl > this.bondLevel) {
      this.bondLevel = nextLvl;
      leveledUp = true;
    }

    if (type === 'dance') this._startDanceMusic(def.dur);
    else this._stopDanceMusic();

    if (type === 'headpat') this.patCount++;
    try {
      localStorage.setItem(
        'yuzu_bond_v1',
        JSON.stringify({ patCount: this.patCount, affection: this.affection, bondLevel: this.bondLevel })
      );
    } catch { }
    if (type !== 'pout' && type !== 'bonk') this._burstHearts(origin || new THREE.Vector3(0, 1.38, 0.14));
    const displayText = leveledUp ? `BOND LVL ${this.bondLevel} UNLOCKED ♡` : (customText || def.text);
    this.opts.onReaction?.(type, displayText, this.patCount, this.affection, this.bondLevel);
  }

  say(text) {
    if (!text) return;
    this.talkTimer = 2.2;
    this.idleCommentTimer = 15;
    this.excitement = Math.min(1, this.excitement + 0.45);
    this.opts.onReaction?.('body', text, this.patCount, this.affection, this.bondLevel);
  }

  setSpeaking(on) {
    this.isSpeaking = !!on;
  }

  setOffended(on) {
    this.offended = !!on;
  }

  setHeartbeatAudio(on) {
    this.heartbeatAudioOn = !!on;
    if (on && !this.audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.audioCtx = new AC();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => { });
    }
  }

  _playLubDub() {
    if (!this.heartbeatAudioOn || !this.audioCtx) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    const thump = (startOffset, freq, gainPeak) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      osc.frequency.exponentialRampToValueAtTime(28, now + startOffset + 0.14);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.linearRampToValueAtTime(gainPeak, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + 0.18);
    };
    thump(0, 68, 0.22); // LUB
    thump(0.19, 54, 0.14); // DUB
  }

  _stopDanceMusic() {
    this.danceMusicTimers.forEach(clearTimeout);
    this.danceMusicTimers = [];
    if (this.danceMusicGain && this.audioCtx) {
      try {
        const now = this.audioCtx.currentTime;
        this.danceMusicGain.gain.cancelScheduledValues(now);
        this.danceMusicGain.gain.linearRampToValueAtTime(0.0001, now + 0.18);
      } catch { }
    }
  }

  _startDanceMusic(durationSec = 5.6) {
    this._stopDanceMusic();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.audioCtx) this.audioCtx = new AC();
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume().catch(() => { });

    const ctx = this.audioCtx;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.24, ctx.currentTime + 0.12);
    master.gain.setValueAtTime(0.24, ctx.currentTime + Math.max(0.4, durationSec - 0.55));
    master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + durationSec);
    master.connect(ctx.destination);
    this.danceMusicGain = master;

    // 130 BPM Cyber Y2K Hyperpop Synth Groove (kick + hi-hat + octave bass + sparkling arpeggio!)
    const step = 60 / 130 / 2; // eighth-note step (~0.23s)
    const totalSteps = Math.floor(durationSec / step);
    const arpNotes = [523.25, 659.25, 783.99, 1046.5, 987.77, 783.99, 659.25, 880.0]; // C5 E5 G5 C6 B5 G5 E5 A5
    const bassNotes = [130.81, 130.81, 146.83, 164.81, 110.0, 110.0, 123.47, 146.83];
    const t0 = ctx.currentTime + 0.03;

    for (let i = 0; i < totalSteps; i++) {
      const st = t0 + i * step;

      // Punchy 4-on-the-floor kick (every 2 eighth-notes)
      if (i % 2 === 0) {
        const kick = ctx.createOscillator();
        const kg = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(145, st);
        kick.frequency.exponentialRampToValueAtTime(38, st + 0.13);
        kg.gain.setValueAtTime(0.75, st);
        kg.gain.exponentialRampToValueAtTime(0.001, st + 0.16);
        kick.connect(kg);
        kg.connect(master);
        kick.start(st);
        kick.stop(st + 0.17);
      }

      // Crisp off-beat hi-hat sparkle
      if (i % 2 === 1) {
        const hat = ctx.createOscillator();
        const hg = ctx.createGain();
        hat.type = 'square';
        hat.frequency.setValueAtTime(5800 + (i % 3) * 600, st);
        hg.gain.setValueAtTime(0.08, st);
        hg.gain.exponentialRampToValueAtTime(0.001, st + 0.045);
        hat.connect(hg);
        hg.connect(master);
        hat.start(st);
        hat.stop(st + 0.05);
      }

      // Bouncy Y2K synth bass
      const bass = ctx.createOscillator();
      const bg = ctx.createGain();
      bass.type = 'sawtooth';
      const bf = bassNotes[Math.floor(i / 2) % bassNotes.length] * (i % 2 === 1 ? 2 : 1);
      bass.frequency.setValueAtTime(bf, st);
      bg.gain.setValueAtTime(0.16, st);
      bg.gain.exponentialRampToValueAtTime(0.001, st + step * 0.85);
      bass.connect(bg);
      bg.connect(master);
      bass.start(st);
      bass.stop(st + step * 0.9);

      // Glossy Y2K hyperpop arpeggio lead
      const lead = ctx.createOscillator();
      const lg = ctx.createGain();
      lead.type = 'triangle';
      lead.frequency.setValueAtTime(arpNotes[i % arpNotes.length], st);
      lg.gain.setValueAtTime(0.22, st);
      lg.gain.exponentialRampToValueAtTime(0.001, st + step * 0.9);
      lead.connect(lg);
      lg.connect(master);
      lead.start(st);
      lead.stop(st + step * 0.95);
    }

    const cleanup = setTimeout(() => {
      try { master.disconnect(); } catch { }
    }, (durationSec + 0.4) * 1000);
    this.danceMusicTimers.push(cleanup);
  }

  setParam(key, val) {
    if (key in this.params) this.params[key] = clamp(val, 0, 1);
  }

  setTurntable(on) {
    this.turntable = on;
  }

  spawnFloatingLogo(canvasSource, opts = {}) {
    if (this.floatingLogo) {
      this.scene.remove(this.floatingLogo);
      this.floatingLogo.traverse((o) => {
        if (o.isMesh) {
          o.geometry?.dispose();
          o.material?.map?.dispose?.();
          o.material?.dispose?.();
        }
      });
      this.floatingLogo = null;
    }
    const tex = new THREE.CanvasTexture(canvasSource);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    const grp = new THREE.Group();
    // Positioned cleanly beside Yuzu at chest/shoulder height — 100% visible inside viewport, never cut off!
    grp.position.set(-0.68, 1.34, -0.12);

    const matKey = opts.material || 'chrome';
    const isGlass = matKey === 'glass' || matKey === 'pink';
    const tintMap = { chrome: 0xd9d9e8, glass: 0x72e7ff, pink: 0xff8bcb, acid: 0xb8ff65, obsidian: 0x261f38 };
    const rimTint = tintMap[matKey] || 0xd9d9e8;

    // 1. Real 3D Thick Beveled Crystal-Glass / Liquid-Chrome Medallion Body
    const shape = new THREE.Shape();
    const isHex = opts.frame === 'sigil';
    if (isHex) {
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + (i * Math.PI) / 3;
        const x = Math.cos(a) * 0.27;
        const y = Math.sin(a) * 0.27;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      shape.closePath();
    } else {
      shape.absarc(0, 0, 0.26, 0, Math.PI * 2, false);
    }
    const bodyGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.018,
      bevelSegments: 5,
      curveSegments: 48,
    });
    bodyGeo.center();

    const bodyMat = isGlass
      ? new THREE.MeshPhysicalMaterial({
        color: rimTint,
        metalness: 0.12,
        roughness: 0.06,
        transmission: 0.78,
        thickness: 0.45,
        ior: 1.5,
        iridescence: 1.0,
        clearcoat: 1.0,
      })
      : new THREE.MeshPhysicalMaterial({
        color: rimTint,
        metalness: 0.94,
        roughness: 0.10,
        iridescence: 1.0,
        iridescenceIOR: 1.4,
        iridescenceThicknessRange: [180, 560],
        clearcoat: 1.0,
      });
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    grp.add(bodyMesh);

    // 2. Real 3D Sculpted Liquid-Chrome Outer Bezel Ring
    const bezel = new THREE.Mesh(
      new THREE.TorusGeometry(0.285, 0.014, 18, 64),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0.96,
        roughness: 0.07,
        iridescence: 0.9,
        clearcoat: 1.0,
      })
    );
    grp.add(bezel);

    // 3. Front & Back Embossed Logo Plates seated flush on both faces of the 3D medallion
    const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), faceMat);
    frontFace.position.z = 0.054;
    const backFace = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), faceMat);
    backFace.position.z = -0.054;
    backFace.rotation.y = Math.PI;
    grp.add(frontFace, backFace);

    this.scene.add(grp);
    this.floatingLogo = grp;
  }

  setOutfitMode(mode = 'full') {
    this.outfitMode = mode;
    if (this.vrm) {
      this._applyOutfitStyle(this.vrm, this.outfitMode);
      if (this.viewMode !== 'normal') this.setViewMode(this.viewMode);
    }
  }

  setOpenOutfit(on) {
    this.setOutfitMode(on ? 'open' : 'full');
  }

  getRigStats() {
    return { ...this.rigStats, viewMode: this.viewMode };
  }

  setViewMode(mode = 'normal') {
    this.viewMode = mode;
    if (!this.vrm) return;

    // Remove previous skeleton helper & joint markers
    if (this.skeletonHelper) {
      this.scene.remove(this.skeletonHelper);
      this.skeletonHelper.dispose?.();
      this.skeletonHelper = null;
    }
    for (const jm of this.jointMarkers) {
      jm.bone.remove(jm.mesh);
      jm.mesh.geometry.dispose();
      jm.mesh.material.dispose();
    }
    this.jointMarkers = [];

    // Restore or transform mesh materials for X-Ray Skeleton / Wireframe Breakdown
    this.vrm.scene.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        if (!mat) continue;
        if (mat.userData._origOpacity === undefined) {
          mat.userData._origOpacity = mat.opacity;
          mat.userData._origTransparent = mat.transparent;
          mat.userData._origDepthWrite = mat.depthWrite;
          mat.userData._origWireframe = !!mat.wireframe;
        }
        if (mode === 'normal') {
          mat.opacity = mat.userData._origOpacity;
          mat.transparent = mat.userData._origTransparent;
          mat.depthWrite = mat.userData._origDepthWrite;
          mat.wireframe = mat.userData._origWireframe;
        } else if (mode === 'skeleton') {
          mat.transparent = true;
          mat.opacity = 0.22;
          mat.depthWrite = false;
          mat.wireframe = false;
        } else if (mode === 'wireframe') {
          mat.transparent = true;
          mat.opacity = 0.85;
          mat.depthWrite = true;
          mat.wireframe = true;
        }
        mat.needsUpdate = true;
      }
    });

    if (mode === 'skeleton') {
      const helper = new THREE.SkeletonHelper(this.vrm.scene);
      helper.material.color.set('#b8ff65');
      helper.material.depthTest = false;
      helper.material.transparent = true;
      helper.material.opacity = 0.92;
      helper.renderOrder = 999;
      this.scene.add(helper);
      this.skeletonHelper = helper;

      // Glowing cyber-cyan / pink joint nodes on key humanoid bones
      const keyBones = [
        'head', 'neck', 'chest', 'spine', 'hips',
        'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand',
        'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand',
        'leftUpperLeg', 'leftLowerLeg', 'leftFoot',
        'rightUpperLeg', 'rightLowerLeg', 'rightFoot',
      ];
      const h = this.vrm.humanoid;
      for (const bn of keyBones) {
        const bone = h.getRawBoneNode?.(bn) || h.getNormalizedBoneNode?.(bn);
        if (!bone) continue;
        const isCore = /head|chest|hips|Foot/i.test(bn);
        const geo = new THREE.SphereGeometry(isCore ? 0.022 : 0.015, 12, 12);
        const mat = new THREE.MeshBasicMaterial({
          color: isCore ? 0xff8bcb : 0x72e7ff,
          depthTest: false,
          transparent: true,
          opacity: 0.95,
        });
        const m = new THREE.Mesh(geo, mat);
        m.renderOrder = 1000;
        bone.add(m);
        this.jointMarkers.push({ bone, mesh: m });
      }
    }
  }

  _applyOutfitStyle(vrm, mode = 'full') {
    const style = mode === true ? 'open' : mode === false ? 'full' : (mode || 'full');
    const makeTex = (canvas, orig) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.flipY = orig.flipY;
      tex.colorSpace = orig.colorSpace;
      tex.wrapS = orig.wrapS;
      tex.wrapT = orig.wrapT;
      tex.needsUpdate = true;
      return tex;
    };

    const paintBaseSkin = (ctx, w, h) => {
      const skinBase = '#eccbc4';
      const skinEdge = '#d8abb0';
      const skinBlush = 'rgba(222, 148, 154, 0.34)';
      const skinShadow = 'rgba(186, 126, 132, 0.44)';

      // 1. Fill transparent torso & upper-arm cutouts behind existing neck/forearm shading
      ctx.save();
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = skinBase;
      ctx.fillRect(0, 0, w, Math.round(h * 0.46));
      ctx.restore();

      // Seamless cylindrical shading on upper arms
      for (const x0 of [0, w * 0.76]) {
        const aw = w * 0.24;
        const ag = ctx.createLinearGradient(x0, 0, x0 + aw, 0);
        ag.addColorStop(0, skinEdge);
        ag.addColorStop(0.24, skinBase);
        ag.addColorStop(0.76, skinBase);
        ag.addColorStop(1, skinEdge);
        ctx.fillStyle = ag;
        ctx.fillRect(x0, 0, aw, h * 0.235);
        const blend = ctx.createLinearGradient(0, h * 0.22, 0, h * 0.255);
        blend.addColorStop(0, 'rgba(236,203,196,0.75)');
        blend.addColorStop(1, 'rgba(236,203,196,0)');
        ctx.fillStyle = blend;
        ctx.fillRect(x0, h * 0.22, aw, h * 0.035);
      }

      // Soft collarbone & upper chest blush shading
      const chestGrad = ctx.createRadialGradient(w * 0.5, h * 0.16, w * 0.01, w * 0.5, h * 0.16, w * 0.15);
      chestGrad.addColorStop(0, skinBlush);
      chestGrad.addColorStop(1, 'rgba(236,203,196,0)');
      ctx.fillStyle = chestGrad;
      ctx.fillRect(w * 0.30, h * 0.09, w * 0.40, h * 0.14);

      // Bare midriff / waist with soft side contours & delicate navel
      ctx.fillStyle = skinBase;
      ctx.fillRect(w * 0.24, h * 0.305, w * 0.52, h * 0.165);
      const waistG = ctx.createLinearGradient(w * 0.24, 0, w * 0.76, 0);
      waistG.addColorStop(0, skinEdge);
      waistG.addColorStop(0.18, 'rgba(236,203,196,0)');
      waistG.addColorStop(0.82, 'rgba(236,203,196,0)');
      waistG.addColorStop(1, skinEdge);
      ctx.fillStyle = waistG;
      ctx.fillRect(w * 0.24, h * 0.305, w * 0.52, h * 0.165);
      const ubShadow = ctx.createLinearGradient(0, h * 0.312, 0, h * 0.342);
      ubShadow.addColorStop(0, skinShadow);
      ubShadow.addColorStop(1, 'rgba(236,203,196,0)');
      ctx.fillStyle = ubShadow;
      ctx.fillRect(w * 0.24, h * 0.312, w * 0.52, h * 0.030);
      ctx.fillStyle = skinShadow;
      ctx.beginPath();
      ctx.ellipse(w * 0.50, h * 0.402, w * 0.004, h * 0.008, 0, 0, Math.PI * 2);
      ctx.fill();

      return { skinBase, skinEdge, skinShadow };
    };

    vrm.scene.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        if (!mat || !mat.map || !mat.map.image) continue;
        const name = mat.name || '';
        const isSkin = /Body_00_SKIN/i.test(name);
        const isTops = /Tops_01_CLOTH/i.test(name);
        if (!isSkin && !isTops) continue;

        if (!mat.userData._origMap) {
          mat.userData._origMap = mat.map;
          mat.userData._origShade = mat.shadeMultiplyTexture || null;
          mat.userData._origNormal = mat.normalMap || null;
        }

        if (isTops) {
          mat.visible = style === 'full';
          mat.needsUpdate = true;
          continue;
        }

        if (style === 'full') {
          mat.map = mat.userData._origMap;
          if ('shadeMultiplyTexture' in mat) mat.shadeMultiplyTexture = mat.userData._origShade;
          if ('normalMap' in mat) mat.normalMap = mat.userData._origNormal;
          mat.needsUpdate = true;
          continue;
        }

        const cacheKey = style === 'beach' ? '_beachMap' : '_openMap';
        if (!mat.userData[cacheKey]) {
          const orig = mat.userData._origMap;
          const img = orig.image;
          const w = img.naturalWidth || img.width || 1024;
          const h = img.naturalHeight || img.height || 1024;
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          const { skinBase, skinEdge, skinShadow } = paintBaseSkin(ctx, w, h);

          if (style === 'beach') {
            // === CYBER Y2K SUMMER STRING-TIE BIKINI SWIMWEAR ===
            // 1. Sculpted Tropical Pink-to-Aqua String Halter Bikini Top (rich contrast so it never washes out)
            const bTop = ctx.createLinearGradient(w * 0.34, h * 0.19, w * 0.66, h * 0.30);
            bTop.addColorStop(0, '#d82b8e');
            bTop.addColorStop(0.45, '#ff5eb8');
            bTop.addColorStop(0.82, '#a66bff');
            bTop.addColorStop(1, '#36d6ff');

            // Subtle skin shadow directly beneath the bikini cups for 3D depth
            ctx.fillStyle = skinShadow;
            ctx.beginPath();
            ctx.ellipse(w * 0.44, h * 0.300, w * 0.062, h * 0.012, 0, 0, Math.PI * 2);
            ctx.ellipse(w * 0.56, h * 0.300, w * 0.062, h * 0.012, 0, 0, Math.PI * 2);
            ctx.fill();

            // Left & right sculpted triangle cups
            ctx.fillStyle = bTop;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(2, w * 0.0026);
            for (const dir of [-1, 1]) {
              const cx = w * (0.50 + dir * 0.056);
              ctx.beginPath();
              ctx.moveTo(w * (0.50 + dir * 0.008), h * 0.288);
              ctx.quadraticCurveTo(w * (0.50 + dir * 0.022), h * 0.228, cx, h * 0.196);
              ctx.quadraticCurveTo(w * (0.50 + dir * 0.105), h * 0.225, w * (0.50 + dir * 0.122), h * 0.292);
              ctx.quadraticCurveTo(cx, h * 0.304, w * (0.50 + dir * 0.008), h * 0.288);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }

            // Thin crisp under-band & halter neck strings + tiny center tie knot
            ctx.fillStyle = '#e63a9b';
            ctx.fillRect(w * 0.24, h * 0.288, w * 0.52, h * 0.0055);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(w * 0.50, h * 0.290, w * 0.006, 0, Math.PI * 2);
            ctx.fill();

            // Seamless halter neck straps: curve from cup peaks around the base of the neck
            // and continue across the VRoid neck UV seam to tie cleanly at the back of the neck
            ctx.strokeStyle = '#e63a9b';
            ctx.lineWidth = Math.max(2.5, w * 0.0046);
            ctx.lineCap = 'round';
            ctx.beginPath();
            // Front chest -> side-of-neck base seam (u=0.448/0.552, v=0.089)
            ctx.moveTo(w * 0.444, h * 0.198);
            ctx.quadraticCurveTo(w * 0.464, h * 0.135, w * 0.442, h * 0.089);
            ctx.moveTo(w * 0.556, h * 0.198);
            ctx.quadraticCurveTo(w * 0.536, h * 0.135, w * 0.558, h * 0.089);
            // Back-of-neck UV island continuation (u=0.283->0.243 & 0.717->0.757, v=0.109->0.102)
            ctx.moveTo(w * 0.288, h * 0.109);
            ctx.quadraticCurveTo(w * 0.265, h * 0.105, w * 0.240, h * 0.102);
            ctx.moveTo(w * 0.712, h * 0.109);
            ctx.quadraticCurveTo(w * 0.735, h * 0.105, w * 0.760, h * 0.102);
            ctx.stroke();

            // Cute tiny tie-knot accent at the back center of the neck
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(w * 0.243, h * 0.102, w * 0.0045, 0, Math.PI * 2);
            ctx.arc(w * 0.757, h * 0.102, w * 0.0045, 0, Math.PI * 2);
            ctx.fill();

            // 2. Bare hips + Sleek High-Cut String-Tie Bikini Bottoms (thin hip strings, NO boxy sides!)
            ctx.fillStyle = skinBase;
            ctx.fillRect(w * 0.24, h * 0.445, w * 0.52, h * 0.175);
            const hipG = ctx.createLinearGradient(w * 0.24, 0, w * 0.76, 0);
            hipG.addColorStop(0, skinEdge);
            hipG.addColorStop(0.22, 'rgba(248,231,227,0)');
            hipG.addColorStop(0.78, 'rgba(248,231,227,0)');
            hipG.addColorStop(1, skinEdge);
            ctx.fillStyle = hipG;
            ctx.fillRect(w * 0.24, h * 0.445, w * 0.52, h * 0.175);

            const bBot = ctx.createLinearGradient(w * 0.40, h * 0.46, w * 0.60, h * 0.60);
            bBot.addColorStop(0, '#36d6ff');
            bBot.addColorStop(0.45, '#ff5eb8');
            bBot.addColorStop(1, '#d82b8e');

            // Thin string waist strap wrapping smoothly around the hips (slightly V-dipped in front)
            ctx.strokeStyle = '#e63a9b';
            ctx.lineWidth = Math.max(3, w * 0.0065);
            ctx.beginPath();
            ctx.moveTo(w * 0.24, h * 0.466);
            ctx.quadraticCurveTo(w * 0.37, h * 0.460, w * 0.50, h * 0.484);
            ctx.quadraticCurveTo(w * 0.63, h * 0.460, w * 0.76, h * 0.466);
            ctx.stroke();

            // Cute tiny string-tie bows on left & right hips
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(2, w * 0.003);
            for (const bx of [w * 0.365, w * 0.635]) {
              ctx.beginPath();
              ctx.ellipse(bx - w * 0.008, h * 0.464, w * 0.008, h * 0.004, -0.35, 0, Math.PI * 2);
              ctx.ellipse(bx + w * 0.008, h * 0.464, w * 0.008, h * 0.004, 0.35, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Sleek sculpted high-cut V-front bikini triangle
            ctx.fillStyle = bBot;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(2, w * 0.0024);
            ctx.beginPath();
            ctx.moveTo(w * 0.415, h * 0.474);
            ctx.quadraticCurveTo(w * 0.50, h * 0.492, w * 0.585, h * 0.474);
            ctx.quadraticCurveTo(w * 0.535, h * 0.548, w * 0.522, h * 0.608);
            ctx.lineTo(w * 0.478, h * 0.608);
            ctx.quadraticCurveTo(w * 0.465, h * 0.548, w * 0.415, h * 0.474);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Sleek minimal string V-back (narrow center back strip so hips stay bare & contoured!)
            ctx.fillStyle = bBot;
            ctx.beginPath();
            ctx.moveTo(w * 0.24, h * 0.466);
            ctx.lineTo(w * 0.295, h * 0.466);
            ctx.quadraticCurveTo(w * 0.262, h * 0.538, w * 0.258, h * 0.608);
            ctx.lineTo(w * 0.24, h * 0.608);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(w * 0.76, h * 0.466);
            ctx.lineTo(w * 0.705, h * 0.466);
            ctx.quadraticCurveTo(w * 0.738, h * 0.538, w * 0.742, h * 0.608);
            ctx.lineTo(w * 0.76, h * 0.608);
            ctx.closePath();
            ctx.fill();

            // 3. 100% Bare Sun-Kissed Beach Legs (NO stockings!) + cute Aqua/Pink Ankle Bracelet!
            for (let li = 0; li < 2; li++) {
              const x0 = li === 0 ? 0 : w * 0.76;
              const tw = w * 0.24;
              const lg = ctx.createLinearGradient(x0, 0, x0 + tw, 0);
              lg.addColorStop(0, skinEdge);
              lg.addColorStop(0.26, skinBase);
              lg.addColorStop(0.74, skinBase);
              lg.addColorStop(1, skinEdge);
              ctx.fillStyle = lg;
              ctx.fillRect(x0, h * 0.485, tw, h * 0.515);
              if (li === 0) {
                ctx.fillStyle = '#36d6ff';
                ctx.fillRect(x0, h * 0.925, tw, h * 0.007);
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(x0 + tw * 0.5, h * 0.929, w * 0.006, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          } else {
            // === CYBER Y2K BLACK & PINK CROP TOP + MICRO-SHORTS + GARTER STOCKINGS ===
            const topGrad = ctx.createLinearGradient(0, h * 0.195, 0, h * 0.305);
            topGrad.addColorStop(0, '#22182e');
            topGrad.addColorStop(0.45, '#100c16');
            topGrad.addColorStop(1, '#1c1428');
            ctx.fillStyle = topGrad;
            ctx.beginPath();
            ctx.moveTo(w * 0.24, h * 0.240);
            ctx.quadraticCurveTo(w * 0.34, h * 0.246, w * 0.40, h * 0.212);
            ctx.quadraticCurveTo(w * 0.45, h * 0.188, w * 0.50, h * 0.236);
            ctx.quadraticCurveTo(w * 0.55, h * 0.188, w * 0.60, h * 0.212);
            ctx.quadraticCurveTo(w * 0.66, h * 0.246, w * 0.76, h * 0.240);
            ctx.lineTo(w * 0.76, h * 0.304);
            ctx.lineTo(w * 0.24, h * 0.304);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = skinBase;
            ctx.beginPath();
            ctx.moveTo(w * 0.50, h * 0.234);
            ctx.lineTo(w * 0.520, h * 0.264);
            ctx.lineTo(w * 0.50, h * 0.292);
            ctx.lineTo(w * 0.480, h * 0.264);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#ff8bcb';
            ctx.lineWidth = Math.max(2, w * 0.0028);
            ctx.stroke();

            ctx.strokeStyle = '#ff8bcb';
            ctx.lineWidth = Math.max(2, w * 0.0032);
            ctx.beginPath();
            ctx.moveTo(w * 0.24, h * 0.241);
            ctx.quadraticCurveTo(w * 0.34, h * 0.247, w * 0.40, h * 0.213);
            ctx.quadraticCurveTo(w * 0.45, h * 0.189, w * 0.50, h * 0.237);
            ctx.quadraticCurveTo(w * 0.55, h * 0.189, w * 0.60, h * 0.213);
            ctx.quadraticCurveTo(w * 0.66, h * 0.247, w * 0.76, h * 0.241);
            ctx.stroke();
            ctx.fillStyle = '#ff8bcb';
            ctx.fillRect(w * 0.24, h * 0.300, w * 0.52, h * 0.004);

            ctx.fillStyle = '#100c16';
            ctx.fillRect(w * 0.41, h * 0.056, w * 0.18, h * 0.018);
            ctx.strokeStyle = '#d9d9e8';
            ctx.lineWidth = Math.max(2, w * 0.003);
            ctx.beginPath();
            ctx.arc(w * 0.50, h * 0.072, w * 0.011, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#14101c';
            ctx.lineWidth = Math.max(3, w * 0.006);
            ctx.beginPath();
            ctx.moveTo(w * 0.46, h * 0.198);
            ctx.lineTo(w * 0.478, h * 0.072);
            ctx.moveTo(w * 0.54, h * 0.198);
            ctx.lineTo(w * 0.522, h * 0.072);
            ctx.stroke();

            const shortsGrad = ctx.createLinearGradient(0, h * 0.455, 0, h * 0.60);
            shortsGrad.addColorStop(0, '#1a1426');
            shortsGrad.addColorStop(0.5, '#0f0c16');
            shortsGrad.addColorStop(1, '#161120');
            ctx.fillStyle = shortsGrad;
            ctx.fillRect(w * 0.24, h * 0.455, w * 0.52, h * 0.155);
            ctx.fillStyle = '#241b35';
            ctx.fillRect(w * 0.24, h * 0.455, w * 0.52, h * 0.020);
            ctx.fillStyle = '#ff8bcb';
            ctx.fillRect(w * 0.24, h * 0.456, w * 0.52, h * 0.0035);
            ctx.fillStyle = '#d9d9e8';
            ctx.fillRect(w * 0.476, h * 0.458, w * 0.048, h * 0.014);
            ctx.fillStyle = '#120e18';
            ctx.fillRect(w * 0.485, h * 0.460, w * 0.030, h * 0.009);

            for (const x0 of [0, w * 0.76]) {
              const tw = w * 0.24;
              ctx.fillStyle = '#110d18';
              ctx.fillRect(x0, h * 0.485, tw, h * 0.037);
              ctx.fillStyle = '#ff8bcb';
              ctx.fillRect(x0, h * 0.519, tw, h * 0.003);

              const tg = ctx.createLinearGradient(x0, 0, x0 + tw, 0);
              tg.addColorStop(0, skinEdge);
              tg.addColorStop(0.26, skinBase);
              tg.addColorStop(0.74, skinBase);
              tg.addColorStop(1, skinEdge);
              ctx.fillStyle = tg;
              ctx.fillRect(x0, h * 0.522, tw, h * 0.156);

              const shHem = ctx.createLinearGradient(0, h * 0.522, 0, h * 0.540);
              shHem.addColorStop(0, skinShadow);
              shHem.addColorStop(1, 'rgba(248,231,227,0)');
              ctx.fillStyle = shHem;
              ctx.fillRect(x0, h * 0.522, tw, h * 0.018);

              const gx = x0 + tw * 0.50;
              ctx.fillStyle = '#120e18';
              ctx.fillRect(gx - tw * 0.045, h * 0.519, tw * 0.09, h * 0.158);
              ctx.fillStyle = '#ff8bcb';
              ctx.fillRect(gx - tw * 0.014, h * 0.519, tw * 0.028, h * 0.158);
              ctx.fillStyle = '#d9d9e8';
              ctx.fillRect(gx - tw * 0.055, h * 0.664, tw * 0.11, h * 0.012);

              const stg = ctx.createLinearGradient(x0, 0, x0 + tw, 0);
              stg.addColorStop(0, '#0c0912');
              stg.addColorStop(0.36, '#2a2036');
              stg.addColorStop(0.50, '#3a2c44');
              stg.addColorStop(0.64, '#2a2036');
              stg.addColorStop(1, '#0c0912');
              ctx.fillStyle = stg;
              ctx.fillRect(x0, h * 0.678, tw, h * 0.322);

              ctx.fillStyle = '#100c16';
              ctx.fillRect(x0, h * 0.674, tw, h * 0.018);
              ctx.fillStyle = '#ff8bcb';
              ctx.fillRect(x0, h * 0.676, tw, h * 0.003);
              ctx.fillRect(x0, h * 0.688, tw, h * 0.0025);
            }
          }

          mat.userData[cacheKey] = makeTex(c, orig);
        }

        mat.map = mat.userData[cacheKey];
        if ('shadeMultiplyTexture' in mat && mat.userData._origShade) {
          mat.shadeMultiplyTexture = mat.userData[cacheKey];
        }
        if ('normalMap' in mat) mat.normalMap = null;
        mat.needsUpdate = true;
      }
    });
  }

  // === MOD STUDIO: Export UV Textures, Apply Custom PNG Textures, Live Hue Remix & Snapshots ===
  _findSlotMaterials(slot = 'skin') {
    if (!this.vrm) return [];
    const rx =
      slot === 'hair'
        ? /Hair/i
        : slot === 'dress'
          ? /Tops_01_CLOTH|Cloth/i
          : /Body_00_SKIN/i;
    const out = [];
    this.vrm.scene.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        if (!mat || !mat.map || !mat.map.image) continue;
        if (rx.test(mat.name || '') || (slot === 'hair' && /hair/i.test(o.name || ''))) {
          if (!mat.userData._origMap) {
            mat.userData._origMap = mat.map;
            mat.userData._origShade = mat.shadeMultiplyTexture || null;
            mat.userData._origNormal = mat.normalMap || null;
          }
          out.push(mat);
        }
      }
    });
    return out;
  }

  exportTexturePNG(slot = 'skin') {
    const mats = this._findSlotMaterials(slot);
    if (!mats.length) return null;
    const tex = slot === 'skin' ? mats[0].map : (mats[0].userData._origMap || mats[0].map);
    const img = tex?.image;
    if (!img) return null;
    const w = img.naturalWidth || img.width || 1024;
    const h = img.naturalHeight || img.height || 1024;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/png');
  }

  applyCustomTexture(slot = 'skin', imageUrl) {
    return new Promise((resolve, reject) => {
      const mats = this._findSlotMaterials(slot);
      if (!mats.length) return reject(new Error(`No ${slot} material found on current model`));
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        for (const mat of mats) {
          const orig = mat.userData._origMap || mat.map;
          if (mat.userData._customTex) {
            mat.userData._customTex.dispose();
            mat.userData._customTex = null;
          }
          const tex = new THREE.Texture(img);
          tex.flipY = orig.flipY;
          tex.colorSpace = orig.colorSpace;
          tex.wrapS = orig.wrapS;
          tex.wrapT = orig.wrapT;
          tex.needsUpdate = true;
          mat.userData._customTex = tex;
          mat.map = tex;
          if ('shadeMultiplyTexture' in mat && mat.userData._origShade) {
            mat.shadeMultiplyTexture = tex;
          }
          if (slot === 'skin' && 'normalMap' in mat) mat.normalMap = null;
          mat.needsUpdate = true;
        }
        // Hide outer dress mesh when applying a custom painted skin/outfit UV so it's 100% visible
        if (slot === 'skin' && this.vrm) {
          this.vrm.scene.traverse((o) => {
            if (!o.isMesh) return;
            const ms = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of ms) {
              if (m && /Tops_01_CLOTH/i.test(m.name || '')) {
                m.visible = false;
                m.needsUpdate = true;
              }
            }
          });
        } else if (slot === 'dress' && this.vrm) {
          this.vrm.scene.traverse((o) => {
            if (!o.isMesh) return;
            const ms = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of ms) {
              if (m && /Tops_01_CLOTH/i.test(m.name || '')) {
                m.visible = true;
                m.needsUpdate = true;
              }
            }
          });
        }
        resolve(true);
      };
      img.onerror = () => reject(new Error('Failed to load image texture'));
      img.src = imageUrl;
    });
  }

  applyRemixHue({ hairHue = 0, outfitHue = 0 } = {}) {
    if (!this.vrm) return;
    const applyHueToSlot = (slot, deg) => {
      const mats = this._findSlotMaterials(slot);
      for (const mat of mats) {
        const orig = mat.userData._origMap;
        if (!orig?.image) continue;
        if (Math.abs(deg) < 1) {
          if (mat.userData._customTex) {
            mat.userData._customTex.dispose();
            mat.userData._customTex = null;
          }
          mat.map = orig;
          if ('shadeMultiplyTexture' in mat) mat.shadeMultiplyTexture = mat.userData._origShade;
          mat.needsUpdate = true;
          continue;
        }
        const img = orig.image;
        const w = Math.min(1024, img.naturalWidth || img.width || 512);
        const h = Math.min(1024, img.naturalHeight || img.height || 512);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.filter = `hue-rotate(${deg}deg) saturate(1.18)`;
        ctx.drawImage(img, 0, 0, w, h);
        if (mat.userData._customTex) {
          mat.userData._customTex.dispose();
          mat.userData._customTex = null;
        }
        const tex = new THREE.CanvasTexture(c);
        tex.flipY = orig.flipY;
        tex.colorSpace = orig.colorSpace;
        tex.wrapS = orig.wrapS;
        tex.wrapT = orig.wrapT;
        tex.needsUpdate = true;
        mat.userData._customTex = tex;
        mat.map = tex;
        if ('shadeMultiplyTexture' in mat && mat.userData._origShade) {
          mat.shadeMultiplyTexture = tex;
        }
        mat.needsUpdate = true;
      }
    };
    applyHueToSlot('hair', hairHue);
    applyHueToSlot('dress', outfitHue);
  }

  captureThumbnail() {
    try {
      this.renderer.render(this.scene, this.camera);
      const src = this.renderer.domElement;
      const size = Math.min(src.width, src.height);
      const sx = Math.round((src.width - size) / 2);
      const sy = Math.round((src.height - size) * 0.28);
      const c = document.createElement('canvas');
      c.width = 240;
      c.height = 240;
      const ctx = c.getContext('2d');
      ctx.drawImage(src, sx, Math.max(0, sy), size, size, 0, 0, 240, 240);
      return c.toDataURL('image/jpeg', 0.82);
    } catch {
      return '';
    }
  }

  resetCustomModel() {
    this.outfitMode = 'full';
    this.load(this.defaultModelUrl || '/models/darkness_shibu_hd.vrm');
  }

  // === AI-DRIVEN FULL BODY CONTROLLER (arms, head, torso, turn, legs, expression) ===
  setBodyPose(cmd) {
    if (!cmd || cmd.reset) {
      this.aiBody = null;
      return;
    }
    const dur = clamp(Number(cmd.hold) || 6.0, 1.8, 16);
    this.aiBody = {
      lArm: cmd.lArm || null,
      rArm: cmd.rArm || null,
      head: cmd.head || null,
      torso: cmd.torso || null,
      leg: cmd.leg || null,
      turn: typeof cmd.turn === 'number' ? cmd.turn : 0,
      expr: cmd.expr || null,
      time: 0,
      dur,
    };
    // Clear overlapping preset reaction so explicit AI body command has crisp control
    if (cmd.lArm || cmd.rArm || cmd.torso || cmd.leg || cmd.head || cmd.turn) {
      this.reaction = null;
    }
  }

  setScrollProgress(p01) {
    this.scrollProgress = clamp(p01, 0, 1);
    this.cameraOverride = null;
  }

  setCameraPreset(key) {
    if (this.cinema) this.stopCinemaShow(true);
    const p = CAMERA_PRESETS[key];
    if (!p) return;
    this.cameraOverride = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
    };
  }

  load(url) {
    if (!url) return;
    if (this.skeletonHelper) {
      this.scene.remove(this.skeletonHelper);
      this.skeletonHelper.dispose?.();
      this.skeletonHelper = null;
    }
    this.jointMarkers = [];
    if (this.vrm) {
      this.pivot.remove(this.vrm.scene);
      VRMUtils.deepDispose(this.vrm.scene);
      this.vrm = null;
    }
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));

    const handleGltf = (gltf) => {
      const vrm = gltf.userData.vrm;
      if (!vrm) {
        this.opts.onError?.(new Error('Not a VRM file'));
        return;
      }
      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.rotateVRM0(vrm);
      vrm.scene.traverse((o) => {
        o.frustumCulled = false;
        // Enhance hourglass silhouette cleanly via VRoid's real weighted Bust1 bones
        if (o.isBone && /^J_Sec_[LR]_Bust1$/i.test(o.name)) {
          o.scale.set(1.44, 1.38, 1.56);
        }
      });

      vrm.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(vrm.scene);
      const size = box.getSize(new THREE.Vector3());
      const s = 1.62 / Math.max(size.y, 0.001);
      vrm.scene.scale.setScalar(s);
      vrm.scene.position.set(0, -box.min.y * s, 0);

      if (vrm.lookAt) vrm.lookAt.target = this.lookTarget;

      this.pivot.rotation.set(0, this.duoActive ? 0.14 : 0, 0);
      this.pivot.position.set(this.duoActive ? -0.44 : 0, 0, 0);
      this.pivot.add(vrm.scene);
      // Compute live 3D rig breakdown telemetry (bones, meshes, triangles, springbones)
      let bones = 0, meshes = 0, tris = 0;
      vrm.scene.traverse((o) => {
        if (o.isBone) bones++;
        if (o.isMesh && o.geometry) {
          meshes++;
          const g = o.geometry;
          tris += g.index ? g.index.count / 3 : (g.attributes.position?.count || 0) / 3;
        }
      });
      const springs = vrm.springBoneManager?.joints?.size || vrm.springBoneManager?.joints?.length || 0;
      this.rigStats = { bones, meshes, tris: Math.round(tris), springs };

      this.vrm = vrm;
      this.isVrm0 = vrm.meta?.metaVersion === '0';
      this._applyOutfitStyle(vrm, this.outfitMode);
      if (this.viewMode !== 'normal') this.setViewMode(this.viewMode);
      this._setupRig();
      this.opts.onLoaded?.();
      // Now load background chrome tribal arch on desktop without slowing down Yuzu
      setTimeout(() => this._loadTribals?.(), 350);
      setTimeout(() => this.react('wave'), 650);
    };

    const loadFallback = () => {
      loader.load(
        url,
        handleGltf,
        (xhr) => {
          if (xhr.total) this.opts.onProgress?.(Math.round((xhr.loaded / xhr.total) * 100));
        },
        (err) => this.opts.onError?.(err)
      );
    };

    // Fast path: stream pre-gzipped .vrm.gz (2-4.8MB) and gunzip natively in ~20ms
    const canGz = typeof DecompressionStream === 'function' && /^\/models\/(darkness_shibu|avatar_a|alicia)_(m|hd)\.vrm$/.test(url);
    if (!canGz) {
      loadFallback();
      return;
    }

    (async () => {
      try {
        const pre = window.__YUZU_PRELOAD;
        let res;
        if (pre && pre.base === url && pre.gz && pre.promise) {
          window.__YUZU_PRELOAD = null;
          res = await pre.promise;
        } else {
          res = await fetch(url + '.gz', { credentials: 'same-origin' });
        }
        if (!res.ok) throw new Error('gz HTTP ' + res.status);

        const total = Number(res.headers.get('content-length')) || 0;
        let gzBuf;
        if (res.body && total > 0) {
          const reader = res.body.getReader();
          const chunks = [];
          let received = 0;
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            received += value.byteLength;
            this.opts.onProgress?.(Math.min(96, Math.round((received / total) * 96)));
          }
          gzBuf = new Blob(chunks);
        } else {
          gzBuf = await res.blob();
          this.opts.onProgress?.(96);
        }

        const rawBuf = await new Response(gzBuf.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        this.opts.onProgress?.(99);
        loader.parse(rawBuf, '', handleGltf, (err) => {
          console.warn('VRM gz parse fallback:', err);
          loadFallback();
        });
      } catch (err) {
        console.warn('VRM gz fetch fallback:', err);
        loadFallback();
      }
    })();
  }

  _setupRig() {
    const h = this.vrm.humanoid;
    const names = [
      'hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
      'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand',
      'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand',
      'leftUpperLeg', 'leftLowerLeg', 'leftFoot',
      'rightUpperLeg', 'rightLowerLeg', 'rightFoot',
    ];
    this.bones = {};
    for (const n of names) this.bones[n] = h.getNormalizedBoneNode(n);
    this.fingerBones = { left: [], right: [] };
    this.fingerGroups = { left: {}, right: {} };
    for (const side of ['left', 'right']) {
      for (const f of ['Index', 'Middle', 'Ring', 'Little']) {
        this.fingerGroups[side][f] = [];
        for (const seg of ['Proximal', 'Intermediate', 'Distal']) {
          const b = h.getNormalizedBoneNode(`${side}${f}${seg}`);
          if (b) {
            this.fingerBones[side].push(b);
            this.fingerGroups[side][f].push(b);
          }
        }
      }
    }

    this.hipsRest = this.bones.hips.position.clone();

    this.scene.updateMatrixWorld(true);
    this.legs = [];
    for (const side of ['left', 'right']) {
      const up = this.bones[`${side}UpperLeg`];
      const lo = this.bones[`${side}LowerLeg`];
      const ft = this.bones[`${side}Foot`];
      if (!up || !lo || !ft) continue;
      const pU = up.getWorldPosition(new THREE.Vector3());
      const pL = lo.getWorldPosition(new THREE.Vector3());
      const pF = ft.getWorldPosition(new THREE.Vector3());
      this.legs.push({
        up, lo, ft,
        L1: pU.distanceTo(pL),
        L2: pL.distanceTo(pF),
        anchor: this.pivot.worldToLocal(pF.clone()),
      });
    }
  }

  _solveLeg(leg, liftY = 0, stepZ = 0, stepX = 0) {
    const { up, lo, ft, L1, L2 } = leg;
    up.quaternion.identity();
    lo.quaternion.identity();
    ft.quaternion.identity();
    up.parent.updateWorldMatrix(true, false);
    up.updateWorldMatrix(false, false);

    const hip = up.getWorldPosition(_a);
    _b.copy(leg.anchor);
    _b.x += stepX;
    _b.y += liftY;
    _b.z += stepZ;
    const target = this.pivot.localToWorld(_b);
    let D = hip.distanceTo(target);
    D = clamp(D, Math.abs(L1 - L2) + 1e-4, (L1 + L2) * 0.9995);

    up.parent.getWorldQuaternion(_qa).invert();
    const dir = target.sub(hip).normalize().applyQuaternion(_qa);
    _qb.setFromUnitVectors(DOWN, dir);

    const alpha = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1));
    const knee = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));

    // VRM 0.0 normalized bones face -Z before rotateVRM0, so knee X sign flips relative to VRM 1.0!
    const kneeSign = this.isVrm0 ? -1 : 1;
    _qc.setFromAxisAngle(AXIS_X, -alpha * kneeSign);
    up.quaternion.copy(_qb).multiply(_qc);
    lo.quaternion.setFromAxisAngle(AXIS_X, knee * kneeSign);

    lo.updateWorldMatrix(true, false);
    lo.getWorldQuaternion(_qa).invert();
    this.vrm.scene.getWorldQuaternion(_qc);
    ft.quaternion.copy(_qa.multiply(_qc));
  }

  _setExpr(exp, name, val) {
    try {
      exp.setValue(name, val);
    } catch { }
  }

  _animate(dt) {
    const b = this.bones;
    const t = this.t;
    const { sway, breathe, headTilt } = this.params;

    let type = null;
    let env = 0;
    let p = 0;
    if (this.reaction) {
      this.reaction.time += dt;
      p = this.reaction.time / this.reaction.dur;
      if (p >= 1) this.reaction = null;
      else {
        type = this.reaction.type;
        env = envelope(p);
      }
    }
    const wave = type === 'wave' ? env : 0;
    const pat = type === 'headpat' ? env : 0;
    const kiss = type === 'kiss' ? env : 0;
    const peace = type === 'peace' ? env : 0;
    const dance = type === 'dance' ? env : 0;
    const spin = type === 'spin' ? env : 0;
    const happy = type === 'happy' ? env : 0;
    const shy = type === 'shy' ? env : 0;
    const bonk = type === 'bonk' ? env : 0;
    // Persistent sulky/offended posture blend when she's mad at you!
    this.offendedBlend += ((this.offended ? 1 : 0) - this.offendedBlend) * (1 - Math.exp(-dt * 4.5));
    const sulk = this.offendedBlend;
    const pout = Math.max(type === 'pout' ? env : 0, bonk * 0.92, sulk * 0.78);

    // AI-Driven Custom Body Command smooth envelope & turn interpolation
    let ab = this.aiBody;
    let aiTargetW = 0;
    if (ab) {
      ab.time += dt;
      if (ab.time >= ab.dur) {
        this.aiBody = null;
        ab = null;
      } else {
        const fadeIn = smooth(ab.time / 0.42);
        const fadeOut = smooth((ab.dur - ab.time) / 0.65);
        aiTargetW = Math.min(fadeIn, fadeOut);
      }
    }
    this.aiBodyBlend += (aiTargetW - this.aiBodyBlend) * (1 - Math.exp(-dt * 8.5));
    const aiW = ab ? this.aiBodyBlend : 0;
    const targetTurnRad = ab && ab.turn ? (ab.turn * Math.PI) / 180 : 0;
    this.aiTurnAngle += (targetTurnRad - this.aiTurnAngle) * (1 - Math.exp(-dt * 4.5));

    const aiSquat = ab?.torso === 'squat' ? aiW : 0;
    const aiJump = ab?.torso === 'jump' ? aiW * Math.abs(Math.sin(t * 6.4)) : 0;
    const aiBow = ab?.torso === 'bow' ? aiW : 0;
    const aiLean = ab?.torso === 'leanL' ? aiW : ab?.torso === 'leanR' ? -aiW : 0;
    const aiArch = ab?.torso === 'arch' ? aiW : 0;

    const danceBeat = dance * Math.sin(t * 6.8);
    const danceGroove = dance * Math.cos(t * 3.4);
    // Graceful figure-8 contrapposto weight shift with harmonic secondary motion
    const ws =
      (Math.sin(t * 0.82) * 0.78 + Math.sin(t * 1.64 + 0.7) * 0.16 + Math.sin(t * 0.31 + 1.2) * 0.18) * sway +
      danceBeat * 0.62;
    const wsSpine = (Math.sin(t * 0.82 - 0.38) * 0.78 + Math.sin(t * 1.64 + 0.32) * 0.16) * sway + danceBeat * 0.52;
    const wsChest = (Math.sin(t * 0.82 - 0.72) * 0.78 + Math.sin(t * 1.64 - 0.04) * 0.16) * sway + danceBeat * 0.44;
    const breath = (Math.sin(t * 1.48) + 0.22 * Math.sin(t * 2.96 - 0.65)) * breathe;
    this.turn += (this.look.x * 0.32 - this.turn) * (1 - Math.exp(-dt * 2.8));
    const turn = this.turn;
    const bounce =
      happy * Math.pow(Math.max(0, Math.sin(p * Math.PI * 5)), 2) * 0.058 +
      dance * Math.pow(Math.abs(Math.sin(t * 6.8)), 1.4) * 0.038;

    // Hips + fluid contrapposto tilt + grounded leg IK
    const drop = 0.018 + breath * 0.0025 + Math.abs(ws) * 0.009 + bounce + pat * 0.015 + shy * 0.016 + pout * 0.018 + aiSquat * 0.22 - aiJump * 0.18;
    const hipShiftX = ws * 0.036 + peace * 0.026 - shy * 0.012;
    const hipShiftZ = Math.sin(t * 1.64) * 0.008 * sway + kiss * 0.024 - pout * 0.015 - aiSquat * 0.04;
    b.hips.position.set(this.hipsRest.x + hipShiftX, this.hipsRest.y - drop, this.hipsRest.z + hipShiftZ);
    b.hips.rotation.set(
      0.028 + shy * 0.055 + kiss * 0.075 + Math.sin(t * 1.64) * 0.014 * sway + aiBow * 0.14 + aiSquat * 0.12,
      ws * 0.13 + turn * 0.42 + peace * 0.22 - pout * 0.20 + danceGroove * 0.16,
      -ws * 0.085 + peace * 0.11 - kiss * 0.045
    );

    // Delayed fluid spine -> chest -> upperChest follow-through
    b.spine.rotation.set(
      0.022 + breath * 0.016 + happy * 0.035 + kiss * 0.13 - pout * 0.055 + aiBow * 0.38 + aiSquat * 0.16 - aiArch * 0.18,
      -wsSpine * 0.065 + turn * 0.26 + danceBeat * 0.16,
      wsSpine * 0.078 - peace * 0.085 + aiLean * 0.22
    );
    b.chest?.rotation.set(
      -breath * 0.026 - shy * 0.065 + pat * 0.055 + kiss * 0.095 + dance * 0.04 + aiBow * 0.28 - aiArch * 0.15,
      turn * 0.22 - wave * 0.09 + danceBeat * 0.15 - danceGroove * 0.08,
      wsChest * 0.042 - peace * 0.03 + aiLean * 0.14
    );
    b.upperChest?.rotation.set(-breath * 0.018 + aiBow * 0.12, turn * 0.12 + danceGroove * 0.06, wsChest * 0.018);

    // Auto-match VRM 0.0 vs VRM 1.0 normalized bone axis signs!
    const vSign = this.isVrm0 ? -1 : 1;

    const shrug = pat * 0.15 + shy * 0.14 + pout * 0.11 + Math.max(0, breath) * 0.022;
    const shWave = Math.sin(t * 0.82 - 0.5) * 0.022 * sway;
    const lArmUpSh = (ab?.lArm === 'up' || ab?.lArm === 'heart' || ab?.lArm === 'wave') ? aiW * 0.22 : 0;
    const rArmUpSh = (ab?.rArm === 'up' || ab?.rArm === 'heart' || ab?.rArm === 'wave') ? aiW * 0.22 : 0;
    b.leftShoulder?.rotation.set(0, 0, (shrug + shWave + danceBeat * 0.08 + peace * 0.06 + lArmUpSh) * vSign);
    b.rightShoulder?.rotation.set(0, 0, (-shrug - shWave - wave * 0.13 - kiss * 0.11 - danceBeat * 0.08 - rArmUpSh) * vSign);

    // Head & eyes follow cursor + graceful head-bob & expressive pose tilts + AI head commands
    const lx = this.look.x;
    const ly = this.look.y;
    let aiHeadYaw = 0, aiHeadPitch = 0, aiHeadTilt = 0;
    if (ab?.head && aiW > 0.001) {
      if (ab.head === 'left') aiHeadYaw = 0.58 * aiW;
      else if (ab.head === 'right') aiHeadYaw = -0.58 * aiW;
      else if (ab.head === 'up') aiHeadPitch = -0.38 * aiW;
      else if (ab.head === 'down') aiHeadPitch = 0.42 * aiW;
      else if (ab.head === 'tiltL') aiHeadTilt = 0.36 * aiW;
      else if (ab.head === 'tiltR') aiHeadTilt = -0.36 * aiW;
      else if (ab.head === 'nod') aiHeadPitch = Math.sin(t * 7.5) * 0.28 * aiW;
      else if (ab.head === 'shake') aiHeadYaw = Math.sin(t * 8.5) * 0.44 * aiW;
    }
    const tilt =
      (Math.sin(t * 0.62 - 0.9) * 0.085 + Math.sin(t * 1.24) * 0.02 - lx * 0.10) * headTilt +
      pat * 0.30 +
      shy * 0.24 +
      wave * 0.16 +
      peace * 0.26 -
      kiss * 0.18 -
      pout * 0.20 +
      danceBeat * 0.16 +
      aiHeadTilt;
    const yaw = lx * 0.62 * (1 - (ab?.head ? aiW * 0.85 : 0)) - turn + pout * 0.30 + danceGroove * 0.12 + aiHeadYaw;
    const pitch = (-ly * 0.32 * (1 - (ab?.head ? aiW * 0.85 : 0)) + pat * 0.32 + shy * 0.18 - happy * 0.07 - kiss * 0.09 + dance * Math.sin(t * 13.6) * 0.04 + aiHeadPitch) * vSign;
    b.neck?.rotation.set(pitch * 0.42, yaw * 0.42, tilt * 0.42 * vSign);
    b.head.rotation.set(pitch * 0.58, yaw * 0.58, tilt * 0.58 * vSign);
    this.lookTarget.position.set(lx * 1.15, 1.42 + ly * 0.6, 1.6);

    // Arms (graceful natural hang + expressive multi-phase choreography + AI independent arm control!)
    const down = 1.22;
    const swayL = (Math.sin(t * 0.82 + 0.55) * 0.042 + Math.sin(t * 1.64) * 0.012) * sway;
    const swayR = (Math.sin(t * 0.82 + 2.15) * 0.042 + Math.sin(t * 1.64 + 1.1) * 0.012) * sway;
    const cheer = happy * Math.sin(t * 10.5) * 0.14;
    const danceArmL = dance * Math.sin(t * 6.8) * 0.38;
    const danceArmR = dance * -Math.sin(t * 6.8) * 0.38;
    const danceWrist = dance * Math.cos(t * 6.8) * 0.28;

    const getAiArmPose = (poseName, isLeft) => {
      const s = isLeft ? 1 : -1; // Left upper arm Z+ raises arm up; Right upper arm Z- raises arm up
      const wOsc = Math.sin(t * 10.5) * 0.30;
      switch (poseName) {
        case 'up':
          return { ux: -0.14 * vSign, uy: 0.14 * s, uz: 1.18 * s * vSign, lx: -0.10 * vSign, ly: -0.14 * s, lz: 0 };
        case 'wave':
          return { ux: -0.30 * vSign, uy: -0.28 * s, uz: 0.52 * s * vSign, lx: -0.95 * vSign, ly: -0.34 * s, lz: (0.86 + wOsc) * s * vSign };
        case 'side':
          return { ux: 0, uy: 0, uz: -0.06 * s * vSign, lx: 0, ly: -0.08 * s, lz: 0 };
        case 'forward':
          return { ux: -0.12 * vSign, uy: 1.26 * s, uz: -0.14 * s * vSign, lx: 0, ly: -0.16 * s, lz: 0 };
        case 'hip':
          return { ux: 0.16 * vSign, uy: 0.26 * s, uz: -0.76 * s * vSign, lx: 0.22 * vSign, ly: -1.36 * s, lz: 0 };
        case 'cross':
          return { ux: -0.22 * vSign, uy: 0.88 * s, uz: -0.82 * s * vSign, lx: 0.16 * vSign, ly: -1.48 * s, lz: 0 };
        case 'heart':
          return { ux: -0.12 * vSign, uy: 0.18 * s, uz: 1.06 * s * vSign, lx: -0.25 * vSign, ly: -0.36 * s, lz: -1.32 * s * vSign };
        case 'peace':
          return { ux: -0.28 * vSign, uy: -0.32 * s, uz: 0.36 * s * vSign, lx: -1.04 * vSign, ly: -0.46 * s, lz: 0.84 * s * vSign };
        case 'down':
          return { ux: 0.04 * vSign, uy: 0.06 * s, uz: -down * s * vSign, lx: 0, ly: -0.16 * s, lz: 0 };
        default:
          return null;
      }
    };
    const lerp = (a, b2, w2) => a * (1 - w2) + b2 * w2;

    // Left arm
    let lUx = (0.06 - shy * 0.36 - pout * 0.24 + cheer + danceArmL * 0.45 + peace * 0.12) * vSign;
    let lUy = 0.08 + shy * 0.28 + peace * 0.18;
    let lUz = -(down + swayL - happy * 0.35 - spin * 0.52 - dance * 0.38 - peace * 0.26 - kiss * 0.10) * vSign;
    let lLx = (peace * 0.16 + dance * 0.12) * vSign;
    let lLy = -(0.20 + shy * 0.82 + pout * 0.68 + happy * 0.48 + dance * 0.62 + peace * 0.72 + kiss * 0.28);
    let lLz = 0;
    const aiL = ab?.lArm ? getAiArmPose(ab.lArm, true) : null;
    if (aiL && aiW > 0.001) {
      lUx = lerp(lUx, aiL.ux, aiW);
      lUy = lerp(lUy, aiL.uy, aiW);
      lUz = lerp(lUz, aiL.uz, aiW);
      lLx = lerp(lLx, aiL.lx, aiW);
      lLy = lerp(lLy, aiL.ly, aiW);
      lLz = lerp(lLz, aiL.lz, aiW);
    }
    b.leftUpperArm.rotation.order = 'XYZ';
    b.leftUpperArm.rotation.set(lUx, lUy, lUz);
    b.leftLowerArm.rotation.order = aiL && (ab.lArm === 'wave' || ab.lArm === 'peace' || ab.lArm === 'heart') ? 'ZYX' : 'XYZ';
    b.leftLowerArm.rotation.set(lLx, lLy, lLz);
    b.leftHand.rotation.set(
      Math.sin(t * 1.2) * 0.06 * sway + danceWrist * 0.5,
      peace * 0.22,
      (-0.08 - swayL * 1.4 - danceWrist * 0.6) * vSign
    );

    // Right arm
    const rRaise = Math.max(wave, kiss * 0.94, peace * 0.88);
    const kissSend = kiss * smooth((p - 0.42) / 0.34);
    let rUx = ((0.06 - shy * 0.36 - pout * 0.24 - cheer + danceArmR * 0.45) * (1 - rRaise) - kiss * (0.38 - kissSend * 0.14) - wave * 0.30 - peace * 0.28) * vSign;
    let rUy = -0.08 - shy * 0.28 + wave * 0.34 + kiss * (0.72 - kissSend * 0.42) + peace * 0.32;
    let rUz = (down + swayR - happy * 0.35 - spin * 0.52 - dance * 0.38 - rRaise * 0.85) * vSign;
    const osc = Math.sin(t * 10.8) * wave;
    let rLx = (-wave * 1.18 - peace * 1.04 - kiss * (0.85 - kissSend * 0.32)) * vSign;
    let rLy = 0.20 + shy * 0.82 + pout * 0.68 + happy * 0.48 + dance * 0.62 + wave * 0.34 + kiss * (1.02 - kissSend * 0.58) + peace * 0.46;
    let rLz = (-wave * 0.86 + osc * 0.30 - peace * 0.84 - kiss * (0.82 - kissSend * 0.26)) * vSign;
    const aiR = ab?.rArm ? getAiArmPose(ab.rArm, false) : null;
    if (aiR && aiW > 0.001) {
      rUx = lerp(rUx, aiR.ux, aiW);
      rUy = lerp(rUy, aiR.uy, aiW);
      rUz = lerp(rUz, aiR.uz, aiW);
      rLx = lerp(rLx, aiR.lx, aiW);
      rLy = lerp(rLy, aiR.ly, aiW);
      rLz = lerp(rLz, aiR.lz, aiW);
    }
    b.rightUpperArm.rotation.order = 'XYZ';
    b.rightUpperArm.rotation.set(rUx, rUy, rUz);
    b.rightLowerArm.rotation.order = 'ZYX';
    b.rightLowerArm.rotation.set(rLx, rLy, rLz);
    b.rightHand.rotation.set(
      Math.cos(t * 1.2) * 0.06 * sway - kissSend * 0.28 + danceWrist * 0.5,
      -kiss * 0.25,
      (0.08 + swayR * 1.4 + osc * 0.26 + kissSend * 0.22 + danceWrist * 0.6) * vSign
    );

    // Individual finger micro-animation + real Peace ✌️ sign & graceful open hand for AI arm commands!
    const fingerOrder = ['Index', 'Middle', 'Ring', 'Little'];
    for (const side of ['left', 'right']) {
      const sign = side === 'left' ? -1 : 1;
      const groups = this.fingerGroups?.[side];
      if (!groups) continue;
      const sideAiArm = side === 'left' ? ab?.lArm : ab?.rArm;
      fingerOrder.forEach((fname, fi) => {
        const segs = groups[fname] || [];
        const waveCurl = Math.sin(t * 1.3 + fi * 0.45 + (side === 'right' ? 1.2 : 0)) * 0.05;
        let baseCurl = 0.18 + fi * 0.045 + waveCurl;
        const isPeaceSide = (side === 'right' && peace > 0.05) || (sideAiArm === 'peace' && aiW > 0.05);
        const peaceAmt = sideAiArm === 'peace' ? Math.max(peace, aiW) : peace;
        if (isPeaceSide) {
          const target = fi < 2 ? 0.03 : 0.85;
          baseCurl = baseCurl * (1 - peaceAmt) + target * peaceAmt;
        } else if ((side === 'right' && (wave > 0.05 || kissSend > 0.05)) || ((sideAiArm === 'up' || sideAiArm === 'wave' || sideAiArm === 'forward') && aiW > 0.05)) {
          const openAmt = Math.max(side === 'right' ? Math.max(wave, kissSend) : 0, aiW);
          baseCurl *= 1 - openAmt * 0.82;
        }
        segs.forEach((fb, si) => fb.rotation.set(0, 0, sign * baseCurl * (1 + si * 0.14) * vSign));
      });
    }

    // 360° Spin reaction + turntable + AI body turn
    const spinRot = type === 'spin' ? smooth(p) * Math.PI * 2 : 0;
    if (this.turntable) this.turntableAngle += dt * 0.45;
    this.pivot.rotation.y = this.turntableAngle + spinRot + this.aiTurnAngle;

    // Confident wider-stance Leg & Foot IK (wider base stance + dynamic poses + AI leg lift!)
    this.pivot.updateMatrixWorld(true);
    const wideBase = 0.072;
    const idleStepL = Math.max(0, Math.sin(t * 0.82)) * 0.022 * sway;
    const idleStepR = Math.max(0, -Math.sin(t * 0.82)) * 0.022 * sway;
    const danceLiftL = dance * Math.max(0, Math.sin(t * 6.8)) * 0.11;
    const danceLiftR = dance * Math.max(0, -Math.sin(t * 6.8)) * 0.11;
    const happyLiftL = happy * Math.max(0, Math.sin(p * Math.PI * 4)) * 0.078;
    const happyLiftR = happy * Math.max(0, -Math.sin(p * Math.PI * 4)) * 0.078;
    const poutStompR = pout * Math.max(0, Math.sin(p * Math.PI * 3)) * 0.078;
    const aiLegL = (ab?.leg === 'leftUp' ? aiW * 0.24 : 0) + aiJump * 0.10;
    const aiLegR = (ab?.leg === 'rightUp' ? aiW * 0.24 : 0) + aiJump * 0.10;
    const poseWide = peace * 0.08 + kiss * 0.045 + pout * 0.055 + (ab?.leg === 'wide' ? aiW * 0.12 : 0) + aiSquat * 0.09;

    if (this.legs[0]) {
      this._solveLeg(
        this.legs[0],
        idleStepL + danceLiftL + happyLiftL + aiLegL,
        -0.025 + dance * Math.sin(t * 6.8) * 0.07 + idleStepL * 1.4 + (ab?.leg === 'leftUp' ? aiW * 0.18 : 0),
        wideBase + poseWide + dance * 0.04
      );
    }
    if (this.legs[1]) {
      this._solveLeg(
        this.legs[1],
        idleStepR + danceLiftR + happyLiftR + poutStompR + peace * 0.05 + aiLegR,
        0.048 - dance * Math.sin(t * 6.8) * 0.07 + peace * 0.095 + kiss * 0.055 + idleStepR * 1.4 + (ab?.leg === 'rightUp' ? aiW * 0.18 : 0),
        -(wideBase + poseWide + dance * 0.04)
      );
    }

    // Rich Facial expressions + multi-vowel lip-sync + AI expression override!
    const exp = this.vrm.expressionManager;
    if (exp) {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0 && this.blinkT < 0) {
        this.blinkT = 0;
        this.blinkTimer = Math.random() < 0.18 ? 0.22 : 2.0 + Math.random() * 3.4;
      }
      let blink = 0;
      if (this.blinkT >= 0) {
        this.blinkT += dt;
        const bp = this.blinkT / 0.14;
        if (bp >= 1) this.blinkT = -1;
        else blink = Math.sin(bp * Math.PI);
      }

      const aiExpr = ab?.expr || null;
      const happyTarget = Math.max(pat, happy * 0.88, dance * 0.65, peace * 0.5, this.hover * 0.18, aiExpr === 'happy' ? aiW * 0.9 : 0);
      this.happyE += (happyTarget - this.happyE) * (1 - Math.exp(-dt * 8));
      this.angryE += (Math.max(pout * 0.88, aiExpr === 'angry' ? aiW * 0.9 : 0) - this.angryE) * (1 - Math.exp(-dt * 8));
      this.surprise = Math.max(0, this.surprise - dt * 2.5);
      this.talkTimer = Math.max(0, this.talkTimer - dt);

      const isTalking = this.isSpeaking || this.talkTimer > 0;
      const talkAa = isTalking ? Math.max(0, Math.sin(t * 14.5) * 0.6 + Math.sin(t * 9.2) * 0.4) * 0.54 : 0;
      const talkIh = isTalking ? Math.max(0, Math.cos(t * 11.4 + 1.1)) * 0.30 : 0;
      const talkOu = isTalking ? Math.max(0, Math.sin(t * 7.8 + 2.3)) * 0.24 : 0;
      const kissMouth = Math.max(kiss * 0.74, aiExpr === 'kiss' ? aiW * 0.72 : 0);

      this._setExpr(exp, 'blink', this.happyE > 0.55 ? 0 : blink);
      this._setExpr(exp, 'blinkLeft', Math.max(kiss * 0.88, peace * 0.84, aiExpr === 'wink' ? aiW * 0.95 : 0));
      this._setExpr(exp, 'happy', this.happyE);
      this._setExpr(exp, 'angry', this.angryE);
      this._setExpr(exp, 'relaxed', Math.max(this.hover * 0.32, shy * 0.45, kiss * 0.25, aiExpr === 'shy' ? aiW * 0.65 : 0) * (1 - this.happyE));
      this._setExpr(exp, 'surprised', Math.max(this.surprise * 0.62, aiExpr === 'surprised' ? aiW * 0.82 : 0));
      this._setExpr(exp, 'aa', talkAa * (1 - kissMouth));
      this._setExpr(exp, 'ih', talkIh * (1 - kissMouth));
      this._setExpr(exp, 'ou', talkOu * (1 - kissMouth));
      this._setExpr(exp, 'oh', kissMouth);
    }

    this.vrm.update(dt);
  }

  startCinemaShow(opts = {}) {
    this.turntable = false;
    this.aiBody = null;
    this.cinema = {
      t: 0,
      dur: opts.dur || 9.6,
      loop: !!opts.loop,
      stagePhase: -1,
      prevView: this.viewMode || 'normal',
      onEnd: opts.onEnd || null,
    };
    this.excitement = Math.max(this.excitement, 0.85);
    this.react('spin', null, '360° Cyber Sanctuary flythrough — watch my live rig scan!');
    return this.cinema;
  }

  stopCinemaShow(restoreView = true) {
    if (!this.cinema) return;
    const cb = this.cinema.onEnd;
    this.cinema = null;
    if (this.scanRing) {
      this.scanRing.visible = false;
      if (this.scanParts?.light) this.scanParts.light.intensity = 0;
    }
    this.camera.up.set(0, 1, 0);
    if (restoreView && this.viewMode !== 'normal') {
      this.setViewMode('normal');
    }
    this.cameraOverride = {
      pos: this.camera.position.clone(),
      target: this.controls.target.clone(),
    };
    cb?.();
  }

  _updateCinema(dt) {
    const c = this.cinema;
    if (!c) return false;
    c.t += dt;
    const t = c.t;

    // Cosine ease helper between keyframes
    const ease = (a, b, x) => {
      const u = clamp((x - a) / Math.max(0.0001, b - a), 0, 1);
      return 0.5 - 0.5 * Math.cos(u * Math.PI);
    };
    const mix = (v0, v1, k) => v0 + (v1 - v0) * k;

    // 4-segment spline: Back-left low crane -> Front-right sweep -> Laser scan glide -> Intimate eye-lock close-up
    let theta, radius, camY, targetY, rollDeg;
    if (t < 2.6) {
      const k = ease(0, 2.6, t);
      theta = mix(-2.22, 0.58, k);
      radius = mix(2.78, 2.26, k);
      camY = mix(0.68, 1.12, k);
      targetY = mix(1.06, 1.04, k);
      rollDeg = mix(-3.0, 2.2, k);
    } else if (t < 5.8) {
      const k = ease(2.6, 5.8, t);
      theta = mix(0.58, -0.30, k);
      radius = mix(2.26, 1.92, k);
      camY = mix(1.12, 1.24, k);
      targetY = mix(1.04, 1.14, k);
      rollDeg = mix(2.2, -1.2, k);
    } else if (t < 7.5) {
      const k = ease(5.8, 7.5, t);
      theta = mix(-0.30, 0.10, k);
      radius = mix(1.92, 1.26, k);
      camY = mix(1.24, 1.38, k);
      targetY = mix(1.14, 1.33, k);
      rollDeg = mix(-1.2, 0.0, k);
    } else {
      const k = ease(7.5, c.dur, t);
      theta = mix(0.10, -0.05, k);
      radius = mix(1.26, 1.18, k);
      camY = mix(1.38, 1.39, k);
      targetY = mix(1.33, 1.34, k);
      rollDeg = 0;
    }

    // Choreography & Holographic X-Ray Scan triggers
    if (t >= 1.82 && c.stagePhase < 1) {
      c.stagePhase = 1;
      this.reaction = { type: 'dance', time: 0, dur: 4.3 };
      this.excitement = 0.95;
    }
    if (t >= 2.85 && c.stagePhase < 2) {
      c.stagePhase = 2;
      this.setViewMode('skeleton');
      this.opts.onCinemaView?.('skeleton');
    }
    if (t >= 4.55 && c.stagePhase < 3) {
      c.stagePhase = 3;
      this.setViewMode('wireframe');
      this.opts.onCinemaView?.('wireframe');
    }
    if (t >= 5.55 && c.stagePhase < 4) {
      c.stagePhase = 4;
      this.setViewMode('normal');
      this.opts.onCinemaView?.('normal');
      this.excitement = 1.0;
    }
    if (t >= 6.32 && c.stagePhase < 5) {
      c.stagePhase = 5;
      this.reaction = { type: 'kiss', time: 0, dur: 3.1 };
      this._burstHearts(new THREE.Vector3(0, 1.38, 0.18));
    }
    if (t >= 7.15 && c.stagePhase < 6) {
      c.stagePhase = 6;
      this._burstHearts(new THREE.Vector3(0.04, 1.36, 0.24));
    }

    // Animate 3D Holographic Laser Scan Ring (sweeps floor y=0.02 -> head y=1.80)
    if (this.scanRing && this.scanParts) {
      if (t >= 2.50 && t <= 5.80) {
        this.scanRing.visible = true;
        const sk = ease(2.50, 5.70, t);
        const fade = Math.min(1, (t - 2.50) / 0.25, (5.80 - t) / 0.28);
        const y = mix(0.02, 1.80, sk);
        this.scanRing.position.set(0, y, 0);
        this.scanParts.arcPink.rotation.z = t * 3.4;
        this.scanParts.arcCyan.rotation.z = -t * 2.6;
        const pulse = 0.94 + Math.sin(t * 18) * 0.06;
        this.scanRing.scale.set(pulse, 1, pulse);
        this.scanParts.core.material.color.setHex(t > 4.55 ? 0xc8ff65 : 0x72e7ff);
        this.scanParts.core.material.opacity = 0.95 * fade;
        this.scanParts.lime.material.opacity = 0.86 * fade;
        this.scanParts.arcPink.material.opacity = 0.84 * fade;
        this.scanParts.arcCyan.material.opacity = 0.72 * fade;
        this.scanParts.disc.material.opacity = 0.17 * fade;
        this.scanParts.curtain.material.opacity = 0.14 * fade;
        this.scanParts.light.color.setHex(t > 4.55 ? 0xc8ff65 : 0x72e7ff);
        this.scanParts.light.intensity = 3.2 * fade;
      } else {
        this.scanRing.visible = false;
        this.scanParts.light.intensity = 0;
      }
    }

    // Lock Yuzu's VRM eyes & head directly onto the moving camera lens whenever in front hemisphere
    if (Math.cos(theta) > -0.15) {
      this.mouse.x = clamp(Math.sin(theta) * 1.05, -0.88, 0.88);
      this.mouse.y = clamp((camY - 1.34) * 0.65, -0.42, 0.52);
      this.lastMove = performance.now();
    }

    this.camera.position.set(Math.sin(theta) * radius, camY, Math.cos(theta) * radius);
    this.controls.target.set(0, targetY, 0);
    const rRad = THREE.MathUtils.degToRad(rollDeg);
    this.camera.up.set(Math.sin(rRad), Math.cos(rRad), 0);
    this.camera.lookAt(this.controls.target);

    if (t >= c.dur) {
      if (c.loop) {
        c.t = 0;
        c.stagePhase = -1;
      } else {
        this.stopCinemaShow(true);
      }
    }
    return true;
  }

  _tick() {
    // Pause rendering completely when browser tab is hidden to save 100% CPU/GPU
    if (document.hidden) {
      this.clock.getDelta();
      return;
    }
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.t += dt;

    this.fpsFrames++;
    const now = performance.now();
    if (now - this.fpsLast >= 400) {
      this.fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLast));
      this.fpsFrames = 0;
      this.fpsLast = now;
      // Adaptive GPU resolution scaling on full-screen desktop/mobile stage (keep crisp 2x DPR on compact mini stage)
      if (!this.isMini && this.fps < 36 && this.renderer.getPixelRatio() > 1.05) {
        this._lowFpsStreak = (this._lowFpsStreak || 0) + 1;
        if (this._lowFpsStreak >= 4) {
          this.renderer.setPixelRatio(1);
          this._lowFpsStreak = 0;
        }
      } else {
        this._lowFpsStreak = 0;
      }
    }
    this._frameParity = (this._frameParity || 0) ^ 1;

    this.waveEnergy = Math.max(0, this.waveEnergy - dt * 1.2);
    this.excitement = Math.max(0, this.excitement - dt * 0.22);
    const targetBpm = 88 + this.hover * 18 + this.excitement * 52 + (this.offended ? 22 : 0);
    this.bpm += (targetBpm - this.bpm) * (1 - Math.exp(-dt * 3.5));

    // Real synchronized Heartbeat Pulse (lub-dub audio + 3D pulsing floor aura!)
    const prevBeat = Math.floor(this.beatPhase);
    this.beatPhase += dt * (this.bpm / 60);
    if (Math.floor(this.beatPhase) > prevBeat) {
      this._playLubDub();
    }
    if (this.heartAura) {
      const f = this.beatPhase % 1;
      const pulse = Math.exp(-Math.pow((f - 0.08) / 0.06, 2)) + 0.65 * Math.exp(-Math.pow((f - 0.28) / 0.07, 2));
      this.heartAura.scale.setScalar(1 + pulse * 0.18);
      this.heartAura.material.opacity = 0.22 + pulse * 0.55;
      this.heartAura.material.color.setHex(this.offended ? 0xff2e63 : 0xff8bcb);
    }

    // Spontaneous cute comment if user hasn't interacted for a bit (never interrupts active speech!)
    if (this.vrm && !this.reaction && !this.isSpeaking) {
      this.idleCommentTimer -= dt;
      if (this.idleCommentTimer <= 0) {
        this.idleCommentTimer = 14 + Math.random() * 8;
        const msg = IDLE_COMMENTS[Math.floor(Math.random() * IDLE_COMMENTS.length)];
        this.talkTimer = 1.6;
        this.opts.onReaction?.('idle', msg, this.patCount);
      }
    }

    if (this.userDragging && this.cinema) {
      this.stopCinemaShow(true);
    }
    const inCinema = this._updateCinema(dt);

    let tx = this.mouse.x;
    let ty = this.mouse.y;
    if (!inCinema && now - this.lastMove > 3500) {
      const w = this.t * 0.4;
      tx = Math.sin(w * 1.3) * 0.5 + Math.sin(w * 3.1) * 0.12;
      ty = Math.sin(w * 0.9 + 1) * 0.2 + 0.05;
    }
    tx = clamp(tx, -0.9, 0.9);
    ty = clamp(ty, -0.6, 0.7);
    const k = 1 - Math.exp(-dt * (inCinema ? 8.5 : 5));
    this.look.x += (tx - this.look.x) * k;
    this.look.y += (ty - this.look.y) * k;
    this.hover += ((this.isHover ? 1 : 0) - this.hover) * (1 - Math.exp(-dt * 5));

    if (this.vrm && this.bones) this._animate(dt);
    if (this.partnerVrm && this.partnerBones) this._animatePartner(dt);

    if (!inCinema && !this.userDragging) {
      let goalPos, goalTarget;
      if (this.cameraOverride) {
        goalPos = this.cameraOverride.pos;
        goalTarget = this.cameraOverride.target;
      } else {
        const scaled = this.scrollProgress * (SCROLL_CAMERAS.length - 1);
        const i0 = Math.min(SCROLL_CAMERAS.length - 2, Math.floor(scaled));
        const frac = smooth(scaled - i0);
        goalPos = _a.lerpVectors(SCROLL_CAMERAS[i0].pos, SCROLL_CAMERAS[i0 + 1].pos, frac);
        goalTarget = _b.lerpVectors(SCROLL_CAMERAS[i0].target, SCROLL_CAMERAS[i0 + 1].target, frac);
      }
      const camLerp = 1 - Math.exp(-dt * 4.2);
      this.camera.position.lerp(goalPos, camLerp);
      this.controls.target.lerp(goalTarget, camLerp);
    }

    this.sparks.visible = this.params.sparkles > 0.02;
    if (this.sparks.visible && this._frameParity === 0) {
      this.sparks.material.opacity = 0.25 + this.params.sparkles * 0.75;
      const pos = this.sparks.geometry.attributes.position;
      const spBoost = 0.6 + this.params.sparkles * 0.8 + this.excitement * 0.7;
      for (let i = 0; i < this.sparkSeeds.length; i++) {
        const s = this.sparkSeeds[i];
        const a = s.a + this.t * s.s * spBoost;
        const y = (s.y + this.t * 0.08 * spBoost) % 1.95;
        pos.setXYZ(i, Math.cos(a) * s.r, y, Math.sin(a) * s.r);
      }
      pos.needsUpdate = true;
    }

    const hPos = this.heartPoints.geometry.attributes.position;
    let anyH = false;
    for (let i = 0; i < this.hearts.length; i++) {
      const h = this.hearts[i];
      if (h.life > 0) {
        anyH = true;
        h.life -= dt;
        h.v.y -= 0.9 * dt;
        h.p.addScaledVector(h.v, dt);
        hPos.setXYZ(i, h.p.x, h.p.y, h.p.z);
      } else {
        hPos.setXYZ(i, 0, -10, 0);
      }
    }
    if (anyH) hPos.needsUpdate = true;

    this.ring1.rotation.z = this.t * 0.22;
    this.ring2.rotation.z = -this.t * 0.36;
    if (this.artObjects) {
      for (const obj of this.artObjects) {
        obj.mesh.rotation.x = this.t * obj.rx;
        obj.mesh.rotation.y = this.t * obj.ry;
        obj.mesh.position.y = obj.baseY + Math.sin(this.t * 0.9 + obj.phase) * 0.08;
      }
    }
    if (this.floatingLogo) {
      this.floatingLogo.position.y = 1.34 + Math.sin(this.t * 1.4) * 0.05;
      this.floatingLogo.rotation.y = this.t * 0.75;
      this.floatingLogo.rotation.x = Math.sin(this.t * 0.9) * 0.14;
    }

    // Physics simulation for grabbable & throwable 3D glass orbs!
    if (this.throwableOrbs) {
      for (const orb of this.throwableOrbs) {
        if (orb.hitCooldown > 0) orb.hitCooldown -= dt;
        if (orb.state === 'idle') {
          orb.mesh.rotation.x = this.t * orb.rx;
          orb.mesh.rotation.y = this.t * orb.ry;
          orb.mesh.position.y = orb.home.y + Math.sin(this.t * 0.95 + orb.phase) * 0.08;
        } else if (orb.state === 'thrown') {
          orb.timer += dt;
          orb.vel.y -= 5.8 * dt;
          orb.mesh.position.addScaledVector(orb.vel, dt);
          orb.mesh.rotation.x += dt * 7;
          orb.mesh.rotation.y += dt * 5;

          // Check collision with Yuzu (head/torso cylinder)
          const p = orb.mesh.position;
          const horiz = Math.hypot(p.x, p.z);
          if (orb.hitCooldown <= 0 && horiz < 0.36 && p.y > 0.35 && p.y < 1.68) {
            orb.hitCooldown = 0.85;
            this.orbHitCount++;
            if (this.orbHitCount % 3 === 0) {
              // REVENGE MECHANIC: Yuzu catches the 3rd orb, winds up, and hurls it back into your screen!
              orb.state = 'counter_windup';
              orb.timer = 0;
              this.setOffended(true);
              this.setBodyPose({ rArm: 'up', lArm: 'hip', expr: 'angry', hold: 1.5 });
              this.opts.onOrbHit?.(this.orbHitCount, p.clone(), true);
              continue;
            }
            orb.vel.x = (p.x >= 0 ? 1 : -1) * (1.8 + Math.random() * 1.4);
            orb.vel.z = 2.6;
            orb.vel.y = 2.1;
            this.surprise = 1.0;
            this.opts.onOrbHit?.(this.orbHitCount, p.clone(), false);
          }
          // Floor bounce
          if (p.y < 0.16) {
            p.y = 0.16;
            orb.vel.y = Math.abs(orb.vel.y) * 0.45;
            orb.vel.x *= 0.72;
            orb.vel.z *= 0.72;
          }
          if (orb.timer > 2.3) orb.state = 'returning';
        } else if (orb.state === 'counter_windup') {
          orb.timer += dt;
          const handPos = new THREE.Vector3(0.28, 1.38, 0.22);
          orb.mesh.position.lerp(handPos, 1 - Math.exp(-dt * 22));
          orb.mesh.rotation.x += dt * 16;
          orb.mesh.rotation.y += dt * 14;
          if (orb.timer >= 0.32) {
            orb.state = 'counter_throw';
            orb.timer = 0;
            orb.startPos = orb.mesh.position.clone();
            this.setBodyPose({ rArm: 'forward', lArm: 'cross', head: 'tiltR', expr: 'angry', hold: 5.0 });
          }
        } else if (orb.state === 'counter_throw') {
          orb.timer += dt;
          const dur = 0.26;
          const u = clamp(orb.timer / dur, 0, 1);
          const fwd = new THREE.Vector3();
          this.camera.getWorldDirection(fwd);
          const lensPos = this.camera.position.clone().addScaledVector(fwd, 0.36);
          orb.mesh.position.lerpVectors(orb.startPos, lensPos, u * u);
          orb.mesh.scale.setScalar(1 + u * 0.35);
          orb.mesh.rotation.x += dt * 24;
          orb.mesh.rotation.y += dt * 18;
          if (u >= 1) {
            orb.mesh.scale.setScalar(1);
            orb.state = 'smash_drop';
            orb.timer = 0;
            orb.vel.set(0.32, -3.4, -0.9);
            this.screenShake = 0.58;
            this.aiBody = null;
            this.reaction = { type: 'pout', time: 0, dur: 5.5 };
            this.opts.onScreenSmash?.();
          }
        } else if (orb.state === 'smash_drop') {
          orb.timer += dt;
          orb.vel.y -= 7.5 * dt;
          orb.mesh.position.addScaledVector(orb.vel, dt);
          orb.mesh.rotation.x += dt * 9;
          if (orb.timer > 0.65) orb.state = 'returning';
        } else if (orb.state === 'returning') {
          orb.mesh.position.lerp(orb.home, 1 - Math.exp(-dt * 4.5));
          if (orb.mesh.position.distanceTo(orb.home) < 0.025) {
            orb.mesh.position.copy(orb.home);
            orb.state = 'idle';
          }
        }
      }
    }

    if (!inCinema && this._manualScanTimer > 0 && this.scanRing && this.scanParts) {
      this._manualScanTimer = Math.max(0, this._manualScanTimer - dt);
      const p = 1 - this._manualScanTimer / (this._manualScanDur || 2.4);
      const y = 0.08 + Math.sin(p * Math.PI) * 1.56;
      const fade = Math.min(1, p * 5, (1 - p) * 5);
      this.scanRing.visible = true;
      this.scanRing.position.set(0, y, 0);
      this.scanParts.arcPink.rotation.z = this.t * 4.2;
      this.scanParts.arcCyan.rotation.z = -this.t * 3.1;
      this.scanRing.scale.set(1.04 + Math.sin(this.t * 14) * 0.04, 1, 1.04 + Math.sin(this.t * 14) * 0.04);
      this.scanParts.core.material.color.setHex(p > 0.65 ? 0xb8ff65 : 0x72e7ff);
      this.scanParts.core.material.opacity = 0.95 * fade;
      this.scanParts.lime.material.opacity = 0.85 * fade;
      this.scanParts.arcPink.material.opacity = 0.8 * fade;
      this.scanParts.arcCyan.material.opacity = 0.72 * fade;
      this.scanParts.disc.material.opacity = 0.16 * fade;
      this.scanParts.curtain.material.opacity = 0.14 * fade;
      this.scanParts.light.color.setHex(p > 0.65 ? 0xb8ff65 : 0x72e7ff);
      this.scanParts.light.intensity = 3.4 * fade;
      if (this._manualScanTimer <= 0) {
        this.scanRing.visible = false;
        this.scanParts.light.intensity = 0;
      }
    }

    if (!inCinema) this.controls.update();
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt);
      const amp = (this.screenShake / 0.58) * 0.065;
      const sx = Math.sin(this.t * 95) * amp;
      const sy = Math.cos(this.t * 113) * amp * 0.85;
      this.camera.position.x += sx;
      this.camera.position.y += sy;
      this.renderer.render(this.scene, this.camera);
      this.camera.position.x -= sx;
      this.camera.position.y -= sy;
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.opts.onFrame) {
      const offset = _a.subVectors(this.camera.position, this.controls.target);
      const sph = new THREE.Spherical().setFromVector3(offset);
      this.opts.onFrame({
        t: this.t,
        bpm: this.bpm,
        excitement: this.excitement,
        hover: this.hover,
        dist: sph.radius,
        yawDeg: THREE.MathUtils.radToDeg(sph.theta),
        pitchDeg: 90 - THREE.MathUtils.radToDeg(sph.phi),
        fps: this.fps,
      });
    }
  }

  // === v2.0: LIVE PUMP REACTION FX, VIP AURAS, LASER SCAN, AUDIO SYNC & 3D SNAPSHOT ===
  triggerPumpFX(label = 'PUMP DETECTED // $YUZUAI LIVE') {
    this.excitement = 1.0;
    this.screenShake = Math.max(this.screenShake || 0, 0.24);
    this.params.sparkles = 1.0;
    if (this.vrm) {
      this.react('dance');
    }
    if (!this._pumpLight) {
      this._pumpLight = new THREE.PointLight(0xb8ff65, 0, 7.5, 1.4);
      this._pumpLight.position.set(0, 1.45, 1.4);
      this.scene.add(this._pumpLight);
    }
    this._pumpLight.color.setHex(0xb8ff65);
    this._pumpLight.intensity = 5.5;
    if (this.heartAura) {
      this.heartAura.material.color.setHex(0xb8ff65);
    }
    if (this._pumpFade) clearInterval(this._pumpFade);
    this._pumpFade = setInterval(() => {
      if (!this._pumpLight) return;
      this._pumpLight.intensity *= 0.88;
      if (this._pumpLight.intensity < 0.08) {
        this._pumpLight.intensity = 0;
        clearInterval(this._pumpFade);
        this._pumpFade = null;
      }
    }, 60);
    this.opts.onReaction?.('happy', label, this.patCount);
  }

  triggerLaserScan(duration = 2.4) {
    this._manualScanDur = duration;
    this._manualScanTimer = duration;
    this.excitement = Math.max(this.excitement, 0.55);
  }

  setAudioLevel(bass = 0, mid = 0) {
    if (!this._audioLight) {
      this._audioLight = new THREE.PointLight(0x72e7ff, 0, 7.0, 1.4);
      this._audioLight.position.set(0, 1.25, 1.65);
      this.scene.add(this._audioLight);
    }
    const lvl = clamp(bass * 1.15 + mid * 0.45, 0, 1.2);
    this._audioLight.intensity = lvl * 4.4;
    this._audioLight.color.setHex(bass > 0.52 ? 0xb8ff65 : 0x72e7ff);
    if (this.heartAura && lvl > 0.04) {
      this.heartAura.scale.setScalar(1 + lvl * 0.34);
      this.heartAura.material.opacity = clamp(0.28 + lvl * 0.65, 0.25, 0.95);
      this.heartAura.material.color.setHex(bass > 0.52 ? 0xb8ff65 : 0xff8bcb);
    }
    if (lvl > 0.08) {
      this.params.sparkles = clamp(0.45 + lvl * 0.55, 0.45, 1.0);
      this.excitement = Math.max(this.excitement, clamp(lvl * 0.72, 0, 0.95));
    }
  }

  setVipAura(mode = 'normal') {
    this.vipAura = mode;
    if (!this._vipLight) {
      this._vipLight = new THREE.PointLight(0xffd76a, 0, 6.5, 1.5);
      this._vipLight.position.set(0, 1.35, 1.55);
      this.scene.add(this._vipLight);
    }
    if (mode === 'gold') {
      this._vipLight.color.setHex(0xffd76a);
      this._vipLight.intensity = 3.2;
      this.params.sparkles = 1.0;
      if (this.heartAura) this.heartAura.material.color.setHex(0xffd76a);
      if (this.vrm) this.react('spin');
    } else if (mode === 'overdrive') {
      this._vipLight.color.setHex(0x72e7ff);
      this._vipLight.intensity = 3.6;
      this.params.sparkles = 1.0;
      if (this.heartAura) this.heartAura.material.color.setHex(0x72e7ff);
      if (this.vrm) this.react('happy');
    } else if (mode === 'vip') {
      this._vipLight.color.setHex(0xff8bcb);
      this._vipLight.intensity = 4.0;
      this.params.sparkles = 1.0;
      if (this.heartAura) this.heartAura.material.color.setHex(0xb8ff65);
      if (this.vrm) {
        this.react('dance');
        this.startCinemaShow?.();
      }
    } else {
      this._vipLight.intensity = 0;
      if (this.cinema) this.stopCinemaShow?.(true);
    }
  }

  captureCanvasDataUrl() {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  // === v3.0: MULTI-COMPANION ROSTER (YUZU / HANA / ALICIA) & LIVE DUO STAGE ===
  switchCompanion(key = 'yuzu') {
    this.activeCompanion = key;
    const map = {
      yuzu: { url: this.defaultModelUrl || '/models/darkness_shibu_m.vrm', color: 0xff8bcb, label: 'ENTITY 01 // YUZU ONLINE' },
      hana: { url: '/models/avatar_a_m.vrm', color: 0xffb3d9, label: 'ENTITY 02 // HANA ONLINE' },
      alicia: { url: '/models/alicia_m.vrm', color: 0x72e7ff, label: 'ENTITY 03 // ALICIA ONLINE' },
    };
    const cfg = map[key] || map.yuzu;
    this.triggerLaserScan(2.4);
    if (this.heartAura) this.heartAura.material.color.setHex(cfg.color);
    this.outfitMode = 'full';
    this.load(cfg.url);
    this.opts.onReaction?.('wave', cfg.label, this.patCount);
  }

  async setDuoMode(enabled, partnerKey = null) {
    if (!enabled) {
      this.duoActive = false;
      if (this.partnerVrm && this.partnerPivot) {
        this.partnerPivot.remove(this.partnerVrm.scene);
        VRMUtils.deepDispose(this.partnerVrm.scene);
        this.partnerVrm = null;
        this.partnerBones = null;
      }
      if (this.partnerPivot) {
        this.scene.remove(this.partnerPivot);
        this.partnerPivot = null;
      }
      this.pivot.position.x = 0;
      this.pivot.rotation.y = 0;
      this.cameraOverride = null;
      this.triggerLaserScan(1.4);
      this.opts.onReaction?.('wave', 'SOLO STAGE RESTORED', this.patCount);
      return false;
    }

    const pKey = partnerKey || (this.activeCompanion === 'alicia' ? 'hana' : 'alicia');
    const url = pKey === 'hana' ? '/models/avatar_a_m.vrm' : '/models/alicia_m.vrm';

    this.duoActive = true;
    this.duoPartnerKey = pKey;
    this.triggerLaserScan(2.8);
    this.pivot.position.x = -0.44;
    this.pivot.rotation.y = 0.14;

    if (this.partnerVrm && this.partnerPivot) {
      this.partnerPivot.remove(this.partnerVrm.scene);
      VRMUtils.deepDispose(this.partnerVrm.scene);
      this.partnerVrm = null;
      this.partnerBones = null;
    }
    if (!this.partnerPivot) {
      this.partnerPivot = new THREE.Group();
      this.scene.add(this.partnerPivot);
    }
    this.partnerPivot.position.set(0.44, 0, -0.04);
    this.partnerPivot.rotation.set(0, -0.16, 0);

    try {
      const loader = new GLTFLoader();
      loader.register((parser) => new VRMLoaderPlugin(parser));
      let gltf;
      if (typeof DecompressionStream === 'function') {
        const res = await fetch(url + '.gz', { credentials: 'same-origin' });
        if (!res.ok) throw new Error('duo gz HTTP ' + res.status);
        const rawBuf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        gltf = await new Promise((resolve, reject) => loader.parse(rawBuf, '', resolve, reject));
      } else {
        gltf = await loader.loadAsync(url);
      }

      if (!this.duoActive) return false;
      const pvrm = gltf.userData.vrm;
      if (!pvrm) return false;
      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.rotateVRM0(pvrm);
      pvrm.scene.traverse((o) => { o.frustumCulled = false; });
      pvrm.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(pvrm.scene);
      const size = box.getSize(new THREE.Vector3());
      const s = 1.60 / Math.max(size.y, 0.001);
      pvrm.scene.scale.setScalar(s);
      pvrm.scene.position.set(0, -box.min.y * s, 0);
      if (pvrm.lookAt) pvrm.lookAt.target = this.lookTarget;

      this.partnerPivot.add(pvrm.scene);
      this.partnerVrm = pvrm;

      const h = pvrm.humanoid;
      const bnames = ['hips', 'spine', 'chest', 'neck', 'head', 'leftUpperArm', 'leftLowerArm', 'rightUpperArm', 'rightLowerArm'];
      this.partnerBones = {};
      for (const n of bnames) this.partnerBones[n] = h.getNormalizedBoneNode(n);
      this.partnerHipsY = this.partnerBones.hips ? this.partnerBones.hips.position.y : 0;

      // Frame both girls cleanly side by side
      this.cameraOverride = {
        pos: new THREE.Vector3(0, 1.12, 3.65),
        target: new THREE.Vector3(0, 0.92, 0),
      };

      this.react('dance');
      this.opts.onReaction?.('happy', `DUO STAGE LIVE // ${(this.activeCompanion || 'YUZU').toUpperCase()} + ${pKey.toUpperCase()}`, this.patCount);
      return true;
    } catch (err) {
      console.warn('Duo load failed:', err);
      this.setDuoMode(false);
      return false;
    }
  }

  _animatePartner(dt) {
    const t = this.t + 0.35;
    const b = this.partnerBones;
    const ex = this.partnerVrm.expressionManager;
    const dancing = this.reaction && (this.reaction.type === 'dance' || this.reaction.type === 'happy' || this.reaction.type === 'wave');
    const groove = dancing ? 1 : 0;

    if (b.hips) {
      b.hips.position.y = (this.partnerHipsY || 0) + Math.sin(t * (dancing ? 5.6 : 1.7)) * (dancing ? 0.032 : 0.008);
      b.hips.rotation.y = Math.sin(t * (dancing ? 2.8 : 0.7)) * (dancing ? 0.16 : 0.05);
    }
    if (b.spine) {
      b.spine.rotation.z = Math.sin(t * (dancing ? 2.8 : 0.85)) * (dancing ? 0.09 : 0.03);
      b.spine.rotation.x = Math.sin(t * 1.9) * 0.025;
    }
    if (b.head) {
      b.head.rotation.y = -this.look.x * 0.24 + Math.sin(t * 0.9) * 0.05;
      b.head.rotation.x = this.look.y * 0.14 + Math.sin(t * 1.4) * 0.03;
      b.head.rotation.z = Math.sin(t * (dancing ? 2.8 : 0.75)) * (dancing ? 0.11 : 0.04);
    }
    if (b.leftUpperArm && b.rightUpperArm) {
      if (dancing) {
        b.leftUpperArm.rotation.z = 0.65 + Math.sin(t * 5.6) * 0.42;
        b.rightUpperArm.rotation.z = -0.65 + Math.sin(t * 5.6) * 0.42;
        if (b.leftLowerArm) b.leftLowerArm.rotation.z = 0.55 + Math.cos(t * 5.6) * 0.35;
        if (b.rightLowerArm) b.rightLowerArm.rotation.z = -0.55 + Math.cos(t * 5.6) * 0.35;
      } else {
        b.leftUpperArm.rotation.z = 1.18 + Math.sin(t * 1.1) * 0.04;
        b.rightUpperArm.rotation.z = -1.18 - Math.sin(t * 1.1) * 0.04;
        if (b.leftLowerArm) b.leftLowerArm.rotation.z = 0.14;
        if (b.rightLowerArm) b.rightLowerArm.rotation.z = -0.14;
      }
    }
    if (ex) {
      const blink = Math.sin(t * 0.9) > 0.985 ? 1 : 0;
      try { ex.setValue('blink', blink); } catch { }
      try { ex.setValue('happy', groove ? 0.75 : 0.22); } catch { }
    }
    this.partnerVrm.update(dt);
  }
}
