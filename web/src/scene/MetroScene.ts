import * as THREE from 'three';
import type { Release } from '../types';
import type { SceneHandle, Store } from '../lib/store';
import {
  BY_DATE, DAY, LABS, LAB_BY_KEY, LAB_POS, MONTHS, MONTHS_LONG, START, TODAY, isDark, labColor, makerName, shortDate,
} from '../lib/models';

interface SceneDeps {
  canvas: HTMLCanvasElement;
  tip: HTMLElement;
  hint: HTMLElement;
  filmLayer: HTMLElement;
  filmCues: HTMLElement;
  app: HTMLElement;
  store: Store;
}

interface Station {
  m: Release;
  lab: (typeof LABS)[number];
  shape: string;
  s: number;
  ph: number;
  col: THREE.Color;
  base: THREE.Vector3;
  sc: number;
  lift: number;
  label: Label | null;
  vis: number;
  visT: number;
  labA: number;
  pop: number;
  hover: number;
  hoverT: number;
  sel: number;
  selT: number;
  phase: number;
  want?: number;
  pe?: number;
  d?: number;
}

interface Label {
  text: string;
  canvas: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
  sprite: THREE.Sprite;
  size: number;
  h: number;
  pill: boolean;
  bar?: boolean;
  barColor?: () => string;
  color?: () => string;
  depthTest?: boolean;
}

interface Line {
  lab: (typeof LABS)[number];
  ts: number[];
  geo: THREE.BufferGeometry;
  P: Float32Array;
  mat: THREE.MeshStandardMaterial;
  mesh: THREE.Mesh;
  cap: THREE.Mesh;
  end: number;
  n: number;
  op: number;
  opT: number;
  ggeo: THREE.BufferGeometry;
  G: Float32Array;
  gmat: THREE.ShaderMaterial;
}

const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class MetroScene implements SceneHandle {
  private store: Store;
  private deps: SceneDeps;
  private _wake: () => void = () => {};
  private _onSelect: (m: Release, fly: boolean) => void = () => {};
  private _onSelChange: () => void = () => {};
  private _onFilter: () => void = () => {};
  private _onView: () => void = () => {};
  private _startFilm: () => void = () => {};
  private _stopFilm: () => void = () => {};
  private _retheme: () => void = () => {};
  private _orbit: (delta: number) => void = () => {};
  private _resetView: () => void = () => {};
  private _dispose: () => void = () => {};

  constructor(deps: SceneDeps) {
    this.deps = deps;
    this.store = deps.store;
    this.init3D();
  }

  wake() { this._wake(); }
  onSelect(m: Release, fly: boolean) { this._onSelect(m, fly); }
  onSelChange() { this._onSelChange(); }
  onFilter() { this._onFilter(); }
  onView() { this._onView(); }
  startFilm() { this._startFilm(); }
  stopFilm() { this._stopFilm(); }
  retheme() { this._retheme(); }
  orbit(delta: number) { this._orbit(delta); }
  resetView() { this._resetView(); }
  dispose() { this._dispose(); }

  private init3D() {
    const store = this.store;
    const self = this;
    const { canvas, tip, hint, filmLayer, filmCues, app } = this.deps;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();

    // A small studio made of soft light panels, baked into an environment map so glossy surfaces have something to reflect.
    (function buildEnv() {
      const env = new THREE.Scene();
      const room = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial({ color: 0x7d8590, side: THREE.BackSide }));
      room.position.y = 8;
      env.add(room);
      const panel = (w: number, h: number, x: number, y: number, z: number, rx: number, ry: number, k: number) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
        m.position.set(x, y, z);
        m.rotation.set(rx, ry, 0);
        env.add(m);
      };
      panel(26, 12, 0, 17.5, 0, Math.PI / 2, 0, 5);
      panel(10, 6, -19.5, 8, 4, 0, Math.PI / 2, 3.2);
      panel(8, 5, 19.5, 6, -8, 0, -Math.PI / 2, 1.6);
      panel(14, 4, 4, 5, -19.5, 0, 0, 1.2);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x3a3f46 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -1.9;
      env.add(floor);
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(env, 0.035).texture;
      pm.dispose();
    })();

    const camera = new THREE.PerspectiveCamera(40, 1, 1, 6000);

    /* layout */
    const DX = 1.6, HUB = -70, LANE = 14, NL = LABS.length, R0 = 215;
    const laneOff = (i: number) => (i - (NL - 1) / 2) * LANE;
    const lin = (t: number, off: number, out: THREE.Vector3) => out.set((t - 174) * DX, 0, off);
    const ringP = (t: number, off: number, out: THREE.Vector3) => {
      const tt = t < 0 ? t * 0.12 : t;
      const th = -Math.PI / 2 + (tt / 365) * Math.PI * 2;
      const r = R0 + off * 1.05;
      return out.set(Math.cos(th) * r, 0, Math.sin(th) * r);
    };
    const _a = new THREE.Vector3(), _b = new THREE.Vector3();
    let K = 0;

    function bentOff(lane: number, t: number) {
      const lo = laneOff(lane);
      const run = Math.max(0, (t - HUB) * DX);
      return Math.sign(lo) * Math.min(Math.abs(lo), run);
    }

    function posOff(t: number, off: number, out: THREE.Vector3) {
      lin(t, off, _a);
      if (K <= 0) return out.copy(_a);
      ringP(t, off, _b);
      if (K >= 1) return out.copy(_b);
      return out.copy(_a).lerp(_b, K);
    }

    function pos(lane: number | null, t: number, out: THREE.Vector3) {
      return posOff(t, lane == null ? 0 : bentOff(lane, t), out);
    }

    /* materials */
    function themeColors() {
      return {
        bg: new THREE.Color(css('--bg')),
        ink: new THREE.Color(css('--ink')),
        muted: new THREE.Color(css('--muted')),
        line: new THREE.Color(css('--line-3d')),
        surface: new THREE.Color(css('--surface')),
        body: new THREE.Color(isDark() ? '#e9edf2' : '#ffffff'),
      };
    }
    let TC = themeColors();
    scene.background = TC.bg.clone();
    scene.fog = new THREE.Fog(TC.bg.clone(), 400, 1400);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x8a929c, 0.55);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff6ea, 2.1);
    sun.position.set(-120, 260, 160);
    scene.add(sun);
    scene.add(sun.target);
    sun.castShadow = true;
    {
      const sz = innerWidth <= 820 ? 1024 : 2048;
      sun.shadow.mapSize.set(sz, sz);
    }
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.6;
    sun.shadow.radius = 5;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 1400;
    const SUN_DIR = new THREE.Vector3(-120, 260, 160).normalize().multiplyScalar(500);

    let shadowKey = '';
    const cam = { target: new THREE.Vector3(), dist: 200, yaw: -0.55, pitch: 0.42 };
    let viewShift = 0, viewW = 0, viewH = 0;

    function fitShadow() {
      const half = Math.max(90, Math.min(560, cam.dist * 0.62));
      const key = `${Math.round(cam.target.x / 4)},${Math.round(cam.target.z / 4)},${Math.round(half / 4)}`;
      if (key === shadowKey) return;
      shadowKey = key;
      sun.target.position.copy(cam.target);
      sun.position.copy(cam.target).add(SUN_DIR);
      const c = sun.shadow.camera as THREE.OrthographicCamera;
      c.left = -half; c.right = half; c.top = half; c.bottom = -half;
      c.updateProjectionMatrix();
      sun.target.updateMatrixWorld();
    }

    const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShadowMaterial({ opacity: isDark() ? 0.5 : 0.22 }));
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.y = -0.2;
    shadowFloor.receiveShadow = true;
    scene.add(shadowFloor);

    /* ground dot field for depth (hidden once the shader grid is in) */
    const dotsGeo = new THREE.BufferGeometry();
    {
      const arr: number[] = [];
      for (let x = -700; x <= 700; x += 20) for (let z = -420; z <= 420; z += 20) arr.push(x, -0.5, z);
      dotsGeo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    }
    const dotsMat = new THREE.PointsMaterial({ color: TC.line, size: 2.2, sizeAttenuation: true, transparent: true, opacity: 0.9 });
    const dots = new THREE.Points(dotsGeo, dotsMat);
    scene.add(dots);

    /* atmosphere */
    const FX = { t: { value: 0 }, dark: { value: isDark() ? 1 : 0 } };
    const FXC = () => (isDark()
      ? { top: '#02040a', hor: '#0b1222', glow: '#1d2f63', grid: '#4f7bd1', mote: 1.0, line: 1.0, emis: 0.45, exp: 1.12 }
      : { top: '#d6deec', hor: '#f4f2ee', glow: '#ffffff', grid: '#7b8aa3', mote: 0.5, line: 0.46, emis: 0.13, exp: 0.97 });

    const glowVS = `attribute vec2 aUV; varying vec2 vUV; void main(){ vUV = aUV; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
    const glowFS = `uniform vec3 uColor; uniform float uOp, uTime, uSeed, uStrength, uDark; varying vec2 vUV;
      void main(){ float edge = 1.0 - abs(vUV.y); float core = pow(edge, 2.4);
        float f = fract(vUV.x*0.011 - uTime*0.22 + uSeed); float pulse = pow(f, 22.0) + 0.35*pow(fract(f*3.0), 40.0);
        float a = (core*0.22 + pulse*pow(edge,1.2)*0.9) * uOp * uStrength;
        gl_FragColor = vec4(uColor*(1.0 + pulse*(0.8 + uDark)), a);
        #include <colorspace_fragment>
      }`;

    /* lab lines as ribbons */
    const lines: Line[] = [];
    const W = 1.5, STEP = 1.5;
    LABS.forEach((l) => {
      const ms = BY_DATE.filter((m) => m.lab === l.key);
      const end = Math.min(TODAY + 4, Math.max(...ms.map((m) => m.day)) + 4);
      const ts: number[] = [];
      for (let t = HUB; t < end; t += STEP) ts.push(t);
      ts.push(end);
      const n = ts.length;
      const geo = new THREE.BufferGeometry();
      const P = new Float32Array(n * 2 * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
      const N = new Float32Array(n * 2 * 3);
      for (let i = 1; i < N.length; i += 3) N[i] = 1;
      geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      const idx: number[] = [];
      for (let i = 0; i < n - 1; i++) {
        if (l.dashed && Math.floor(i / 2) % 2 === 1) continue;
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      geo.setIndex(idx);
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(labColor(l)), roughness: 0.42, metalness: 0, envMapIntensity: 0.7,
        transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: true,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 1;
      mesh.receiveShadow = true;
      scene.add(mesh);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 7), mat);
      cap.castShadow = true;
      scene.add(cap);
      const ggeo = new THREE.BufferGeometry();
      const G = new Float32Array(n * 2 * 3);
      ggeo.setAttribute('position', new THREE.BufferAttribute(G, 3));
      const UV = new Float32Array(n * 2 * 2);
      for (let i = 0; i < n; i++) { UV[i * 4] = ts[i]; UV[i * 4 + 1] = 1; UV[i * 4 + 2] = ts[i]; UV[i * 4 + 3] = -1; }
      ggeo.setAttribute('aUV', new THREE.BufferAttribute(UV, 2));
      ggeo.setIndex(idx);
      const gmat = new THREE.ShaderMaterial({
        vertexShader: glowVS, fragmentShader: glowFS, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(labColor(l)) }, uOp: { value: 1 }, uTime: FX.t, uDark: FX.dark,
          uSeed: { value: Math.random() }, uStrength: { value: 1 },
        },
      });
      const gmesh = new THREE.Mesh(ggeo, gmat);
      gmesh.renderOrder = 2;
      gmesh.frustumCulled = false;
      scene.add(gmesh);
      lines.push({ lab: l, ts, geo, P, mat, mesh, cap, end, n, op: 1, opT: 1, ggeo, G, gmat });
    });

    const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();

    function layoutLine(L: Line) {
      const { ts, P } = L, n = ts.length, y = 0.25;
      for (let i = 0; i < n; i++) {
        pos(LAB_POS[L.lab.key], ts[i], tmp);
        pos(LAB_POS[L.lab.key], ts[Math.min(n - 1, i + 1)], tmp2);
        pos(LAB_POS[L.lab.key], ts[Math.max(0, i - 1)], tmp3);
        let dx = tmp2.x - tmp3.x, dz = tmp2.z - tmp3.z;
        const len = Math.hypot(dx, dz) || 1;
        dx /= len; dz /= len;
        const nx = -dz * W, nz = dx * W;
        P[i * 6] = tmp.x + nx; P[i * 6 + 1] = y; P[i * 6 + 2] = tmp.z + nz;
        P[i * 6 + 3] = tmp.x - nx; P[i * 6 + 4] = y; P[i * 6 + 5] = tmp.z - nz;
        const G = L.G, gx = nx * 4.2, gz = nz * 4.2;
        G[i * 6] = tmp.x + gx; G[i * 6 + 1] = y + 0.08; G[i * 6 + 2] = tmp.z + gz;
        G[i * 6 + 3] = tmp.x - gx; G[i * 6 + 4] = y + 0.08; G[i * 6 + 5] = tmp.z - gz;
      }
      L.geo.attributes.position.needsUpdate = true;
      L.geo.computeBoundingSphere();
      L.ggeo.attributes.position.needsUpdate = true;
      pos(LAB_POS[L.lab.key], L.end, tmp);
      pos(LAB_POS[L.lab.key], L.end - 1, tmp2);
      L.cap.position.set(tmp.x, 0.4, tmp.z);
      L.cap.rotation.y = -Math.atan2(tmp.z - tmp2.z, tmp.x - tmp2.x);
    }

    /* hub */
    const hubMat = new THREE.MeshPhysicalMaterial({ color: TC.body, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 });
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 1.6, 48), hubMat);
    hub.castShadow = true;
    scene.add(hub);
    const hubRingMat = new THREE.MeshBasicMaterial({ color: TC.ink });
    const hubRing = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 8.6, 1.2, 48), hubRingMat);
    scene.add(hubRing);

    /* text sprites */
    const sprites: Label[] = [];

    function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    }

    function drawLabel(o: Label) {
      const c = o.canvas, g = c.getContext('2d')!;
      const dpr = 2, fs = o.size * dpr;
      g.font = `700 ${fs}px Overpass, system-ui, sans-serif`;
      const tw = g.measureText(o.text).width;
      const padX = o.pill ? 14 * dpr : 2 * dpr, bar = o.bar ? 6 * dpr : 0;
      c.width = Math.ceil(tw + padX * 2 + bar + (o.bar ? 8 * dpr : 0));
      c.height = Math.ceil(fs * 1.7);
      g.font = `700 ${fs}px Overpass, system-ui, sans-serif`;
      g.textBaseline = 'middle';
      if (o.pill) {
        g.fillStyle = css('--surface');
        roundRect(g, 0, 0, c.width, c.height, c.height * 0.28);
        g.fill();
        g.strokeStyle = css('--line');
        g.lineWidth = dpr;
        roundRect(g, 1, 1, c.width - 2, c.height - 2, c.height * 0.28);
        g.stroke();
      }
      if (o.bar) {
        g.fillStyle = o.barColor!();
        g.fillRect(padX, c.height * 0.2, bar, c.height * 0.6);
      }
      g.fillStyle = o.color ? o.color() : css('--ink');
      g.fillText(o.text, padX + bar + (o.bar ? 8 * dpr : 0), c.height / 2 + fs * 0.04);
      o.tex.needsUpdate = true;
      o.sprite.scale.set((c.width / c.height) * o.h, o.h, 1);
    }

    function makeLabel(text: string, opts: Partial<Label> = {}): Label {
      const canvas = document.createElement('canvas');
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: opts.depthTest !== false, fog: false });
      const sprite = new THREE.Sprite(mat);
      sprite.renderOrder = 5;
      const o: Label = { text, canvas, tex, sprite, size: 28, h: 6, pill: false, ...opts };
      drawLabel(o);
      sprites.push(o);
      scene.add(sprite);
      return o;
    }

    const labLabels = LABS.map((l) => makeLabel(l.name, { size: 26, h: 4.8, pill: true, bar: true, barColor: () => labColor(l) }));
    const monthDays = MONTHS.map((_, i) => Math.round((Date.UTC(2026, i, 1) - START) / DAY));
    const monthLabels = MONTHS_LONG.map((n) => makeLabel(n, { size: 34, h: 8.5 }));
    const mGeo = new THREE.BufferGeometry();
    const mP = new Float32Array(12 * 2 * 3);
    mGeo.setAttribute('position', new THREE.BufferAttribute(mP, 3));
    const mMat = new THREE.LineBasicMaterial({ color: TC.muted, transparent: true, opacity: 0.55 });
    const mLines = new THREE.LineSegments(mGeo, mMat);
    scene.add(mLines);
    const EDGE = laneOff(NL - 1) + 12;
    let mOff = -(EDGE + 16);

    function layoutMonths() {
      monthDays.forEach((d, i) => {
        posOff(d, -EDGE, tmp);
        mP.set([tmp.x, 0.1, tmp.z], i * 6);
        posOff(d, EDGE, tmp);
        mP.set([tmp.x, 0.1, tmp.z], i * 6 + 3);
        posOff(d + 3, mOff, tmp);
        monthLabels[i].sprite.position.set(tmp.x, 4.5, tmp.z);
      });
      mGeo.attributes.position.needsUpdate = true;
      mGeo.computeBoundingSphere();
    }

    /* playhead gate */
    const gGeo = new THREE.BufferGeometry();
    const gP = new Float32Array(6 * 3 * 2);
    gGeo.setAttribute('position', new THREE.BufferAttribute(gP, 3));
    const gMat = new THREE.LineBasicMaterial({ color: TC.ink, transparent: true, opacity: 0.8 });
    const gate = new THREE.LineSegments(gGeo, gMat);
    scene.add(gate);
    const gateFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: TC.ink, transparent: true, opacity: 0.04, side: THREE.DoubleSide, depthWrite: false }));
    scene.add(gateFill);

    function layoutGate(T: number) {
      const H = 26;
      posOff(T, -EDGE, tmp);
      posOff(T, EDGE, tmp2);
      gP.set([tmp.x, 0, tmp.z, tmp.x, H, tmp.z, tmp.x, H, tmp.z, tmp2.x, H, tmp2.z, tmp2.x, H, tmp2.z, tmp2.x, 0, tmp2.z], 0);
      gGeo.attributes.position.needsUpdate = true;
      gGeo.computeBoundingSphere();
      gateFill.position.set((tmp.x + tmp2.x) / 2, H / 2, (tmp.z + tmp2.z) / 2);
      const len = Math.hypot(tmp2.x - tmp.x, tmp2.z - tmp.z);
      gateFill.scale.set(len, H, 1);
      gateFill.rotation.set(0, -Math.atan2(tmp2.z - tmp.z, tmp2.x - tmp.x), 0);
    }

    /* stations */
    const SH: Record<string, () => THREE.BufferGeometry> = {
      text: () => new THREE.CylinderGeometry(1, 1, 1, 40),
      code: () => new THREE.BoxGeometry(1.7, 1, 1.7),
      image: () => { const g = new THREE.BoxGeometry(1.5, 1, 1.5); g.rotateY(Math.PI / 4); return g; },
      video: () => { const g = new THREE.CylinderGeometry(1.25, 1.25, 1, 3); g.rotateY(Math.PI / 2); return g; },
      audio: () => new THREE.CylinderGeometry(1.1, 1.1, 1, 6),
    };
    const GEO: Record<string, THREE.BufferGeometry> = {};
    Object.keys(SH).forEach((k) => (GEO[k] = SH[k]()));
    const SIZE: Record<number, number> = { 1: 4.4, 2: 3.1, 3: 2.3 };
    const PART: Record<string, { y: number; sx: number; sy: number }> = {
      rim: { y: 0.55, sx: 1.28, sy: 1.1 },
      body: { y: 0.95, sx: 1, sy: 1.5 },
      outer: { y: 0.35, sx: 1.55, sy: 0.7 },
    };
    const stations: Station[] = [];
    const stationOf = new Map<Release, Station>();
    BY_DATE.forEach((m) => {
      const lab = LAB_BY_KEY[m.lab];
      const st: Station = {
        m, lab, shape: GEO[m.makes[0]] ? m.makes[0] : 'text', s: SIZE[m.tier] || 2.3,
        ph: m.tier === 1 ? 13 + (m.id % 3) * 4 : 0, col: new THREE.Color(labColor(lab)),
        base: new THREE.Vector3(), sc: 0, lift: 0, label: null, vis: 1, visT: 1, labA: 1,
        pop: reduce ? 1 : 0, hover: 0, hoverT: 0, sel: 0, selT: 0, phase: Math.random() * 6.28,
      };
      if (m.tier === 1) st.label = makeLabel(m.name, { size: 26, h: 5, pill: true, bar: true, barColor: () => labColor(lab) });
      stations.push(st);
      stationOf.set(m, st);
    });

    const rimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.08 });
    const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1 });
    const outerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.15 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.75 });
    const parts: { kind: string; im: THREE.InstancedMesh; list: Station[] }[] = [];

    function addPart(kind: string, geo: THREE.BufferGeometry, mat: THREE.Material, list: Station[]) {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.castShadow = true;
      im.receiveShadow = false;
      list.forEach((st, i) => im.setColorAt(i, st.col));
      scene.add(im);
      parts.push({ kind, im, list });
    }

    Object.keys(GEO).forEach((k) => {
      const list = stations.filter((st) => st.shape === k);
      addPart('rim', GEO[k], rimMat, list);
      addPart('body', GEO[k], bodyMat, list);
      addPart('outer', GEO[k], outerMat, list.filter((st) => st.m.access !== 'closed'));
    });
    addPart('pole', new THREE.CylinderGeometry(0.22, 0.22, 1, 8), poleMat, stations.filter((st) => st.m.tier === 1));

    const hitIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.7, 1.7, 6, 12), new THREE.MeshBasicMaterial({ visible: false }), stations.length);
    hitIM.frustumCulled = false;
    scene.add(hitIM);

    const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();

    function layoutStations() {
      stations.forEach((st, i) => {
        pos(LAB_POS[st.lab.key], st.m.day, st.base);
        _m4.compose(_p.set(st.base.x, 2, st.base.z), _q, _s.set(st.s, 1, st.s));
        hitIM.setMatrixAt(i, _m4);
      });
      hitIM.instanceMatrix.needsUpdate = true;
      hitIM.boundingSphere = null;
    }

    function writeStations() {
      parts.forEach((P) => {
        P.list.forEach((st, i) => {
          const sc = st.sc;
          if (P.kind === 'pole') {
            _p.set(st.base.x, st.lift + (st.ph / 2 + 1) * sc, st.base.z);
            _s.set(sc, Math.max(1e-4, st.ph * sc), sc);
            _c2.copy(st.col);
          } else {
            const d = PART[P.kind];
            _p.set(st.base.x, st.lift + d.y * sc, st.base.z);
            _s.set(st.s * d.sx * sc, d.sy * sc, st.s * d.sx * sc);
            _c2.copy(P.kind === 'rim' ? st.col : P.kind === 'body' ? TC.body : st.m.access === 'open-source' ? TC.ink : TC.muted);
          }
          _m4.compose(_p, _q, _s);
          P.im.setMatrixAt(i, _m4);
          _c.copy(TC.bg).lerp(_c2, 0.15 + 0.85 * st.vis);
          P.im.setColorAt(i, _c);
        });
        P.im.instanceMatrix.needsUpdate = true;
        if (P.im.instanceColor) P.im.instanceColor.needsUpdate = true;
      });
    }

    /* sky */
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color() } },
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top, hor, glow; varying vec3 vP; void main(){ float h = normalize(vP).y;
        vec3 c = mix(hor, top, smoothstep(-0.02, 0.55, h)); c += glow * exp(-abs(h)*9.0) * 0.55; gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 16), skyMat);
    sky.renderOrder = -10;
    scene.add(sky);

    /* floor grid */
    const gridMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uColor: { value: new THREE.Color() }, uCenter: { value: new THREE.Vector2() }, uA: { value: 0.3 }, uR: { value: 700 } },
      vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uColor; uniform vec2 uCenter; uniform float uA, uR; varying vec2 vW;
        float grid(vec2 p, float s){ vec2 g = abs(fract(p/s - 0.5) - 0.5) / fwidth(p/s); return 1.0 - min(min(g.x, g.y), 1.0); }
        void main(){ float l = grid(vW, 20.0)*0.45 + grid(vW, 100.0)*0.9; float f = 1.0 - smoothstep(uR*0.25, uR, distance(vW, uCenter));
          gl_FragColor = vec4(uColor, l * f * uA);
          #include <colorspace_fragment>
        }`,
    });
    const gridFloor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), gridMat);
    gridFloor.rotation.x = -Math.PI / 2;
    gridFloor.position.y = -0.4;
    gridFloor.renderOrder = -1;
    scene.add(gridFloor);
    dots.visible = false;

    /* stop glows */
    const SG = stations.length;
    const sgPos = new Float32Array(SG * 3), sgCol = new Float32Array(SG * 3), sgSize = new Float32Array(SG), sgA = new Float32Array(SG), sgPh = new Float32Array(SG);
    stations.forEach((st, i) => { sgPh[i] = st.m.tier === 1 ? 1 + i * 0.37 : 0; });
    const sgGeo = new THREE.BufferGeometry();
    sgGeo.setAttribute('position', new THREE.BufferAttribute(sgPos, 3));
    sgGeo.setAttribute('aColor', new THREE.BufferAttribute(sgCol, 3));
    sgGeo.setAttribute('aSize', new THREE.BufferAttribute(sgSize, 1));
    sgGeo.setAttribute('aA', new THREE.BufferAttribute(sgA, 1));
    sgGeo.setAttribute('aPh', new THREE.BufferAttribute(sgPh, 1));
    const sgMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uScale: { value: 600 }, uTime: FX.t, uStrength: { value: 1 } },
      vertexShader: `attribute vec3 aColor; attribute float aSize, aA, aPh; uniform float uScale, uTime; varying vec3 vC; varying float vA;
        void main(){ vC = aColor; float b = aPh > 0.0 ? 1.0 + 0.18*sin(uTime*1.7 + aPh) : 1.0; vA = aA * (aPh > 0.0 ? 0.85 + 0.15*b : 1.0);
          vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = aSize * b * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uStrength; varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5)*2.0; if (d > 1.0) discard;
        float a = exp(-d*d*5.0) * (1.0 - d); gl_FragColor = vec4(vC * (1.0 + exp(-d*d*30.0)), a * vA * uStrength);
        #include <colorspace_fragment>
      }`,
    });
    const stopGlow = new THREE.Points(sgGeo, sgMat);
    stopGlow.frustumCulled = false;
    stopGlow.renderOrder = 3;
    scene.add(stopGlow);

    function updateGlows() {
      stations.forEach((st, i) => {
        sgPos[i * 3] = st.base.x;
        sgPos[i * 3 + 1] = st.lift + 1.2 * st.sc;
        sgPos[i * 3 + 2] = st.base.z;
        sgCol[i * 3] = st.col.r; sgCol[i * 3 + 1] = st.col.g; sgCol[i * 3 + 2] = st.col.b;
        sgSize[i] = st.s * 7.5 * st.sc;
        sgA[i] = st.vis * Math.min(1, st.pop) * (0.55 + 0.6 * st.hover + 0.45 * st.sel);
      });
      ['position', 'aColor', 'aSize', 'aA'].forEach((k) => (sgGeo.attributes[k].needsUpdate = true));
    }

    /* motes */
    const MN = innerWidth <= 820 ? 260 : 520;
    const moP = new Float32Array(MN * 3), moC = new Float32Array(MN * 3), moS = new Float32Array(MN);
    for (let i = 0; i < MN; i++) {
      moP[i * 3] = (Math.random() - 0.45) * 1100;
      moP[i * 3 + 1] = Math.random();
      moP[i * 3 + 2] = (Math.random() - 0.5) * 560;
      moS[i] = Math.random();
      const c = new THREE.Color(labColor(LABS[i % LABS.length])).lerp(new THREE.Color('#ffffff'), 0.45);
      moC[i * 3] = c.r; moC[i * 3 + 1] = c.g; moC[i * 3 + 2] = c.b;
    }
    const moGeo = new THREE.BufferGeometry();
    moGeo.setAttribute('position', new THREE.BufferAttribute(moP, 3));
    moGeo.setAttribute('aColor', new THREE.BufferAttribute(moC, 3));
    moGeo.setAttribute('aS', new THREE.BufferAttribute(moS, 1));
    const moMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uTime: FX.t, uScale: { value: 600 }, uA: { value: 1 } },
      vertexShader: `attribute vec3 aColor; attribute float aS; uniform float uTime, uScale; varying vec3 vC; varying float vA;
        void main(){ vC = aColor; float y = mod(position.y*90.0 + uTime*(2.0 + aS*4.0), 90.0); vec3 p = vec3(position.x + sin(uTime*0.2 + aS*40.0)*6.0, y, position.z + cos(uTime*0.17 + aS*30.0)*6.0);
          vA = smoothstep(0.0, 12.0, y) * (1.0 - smoothstep(60.0, 90.0, y)) * (0.55 + 0.45*sin(uTime*1.3 + aS*60.0));
          vec4 mv = modelViewMatrix * vec4(p,1.0); gl_PointSize = (0.9 + aS*1.6) * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uA; varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5)*2.0; if (d > 1.0) discard; gl_FragColor = vec4(vC, (1.0-d)*(1.0-d)*vA*uA);
        #include <colorspace_fragment>
      }`,
    });
    const motes = new THREE.Points(moGeo, moMat);
    motes.frustumCulled = false;
    motes.renderOrder = 4;
    if (!reduce) scene.add(motes);

    /* selection ripple */
    const rippleMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const ripple = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 72), rippleMat);
    ripple.rotation.x = -Math.PI / 2;
    ripple.visible = false;
    scene.add(ripple);

    /* hover halo */
    const hoverMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const hoverRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), hoverMat);
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.visible = false;
    scene.add(hoverRing);

    function applyFX() {
      const c = FXC(), dark = isDark();
      FX.dark.value = dark ? 1 : 0;
      skyMat.uniforms.top.value.set(c.top);
      skyMat.uniforms.hor.value.set(c.hor);
      skyMat.uniforms.glow.value.set(c.glow);
      scene.background = null;
      (scene.fog as THREE.Fog).color.set(c.hor);
      gridMat.uniforms.uColor.value.set(c.grid);
      gridMat.uniforms.uA.value = dark ? 0.32 : 0.3;
      const add = dark ? THREE.AdditiveBlending : THREE.NormalBlending;
      lines.forEach((L) => {
        L.gmat.blending = add;
        L.gmat.uniforms.uStrength.value = c.line;
        L.gmat.uniforms.uColor.value.set(labColor(L.lab));
        L.gmat.needsUpdate = true;
        L.mat.emissive.set(labColor(L.lab));
        L.mat.emissiveIntensity = c.emis;
      });
      sgMat.blending = add;
      sgMat.uniforms.uStrength.value = dark ? 0.9 : 0.42;
      sgMat.needsUpdate = true;
      moMat.blending = add;
      moMat.uniforms.uA.value = c.mote;
      moMat.needsUpdate = true;
      rippleMat.blending = add;
      rippleMat.needsUpdate = true;
      hoverMat.blending = add;
      hoverMat.needsUpdate = true;
      renderer.toneMappingExposure = c.exp;
    }

    function fxResize() {
      const k = (renderer.getPixelRatio() * canvas.clientHeight) / (2 * Math.tan((camera.fov * Math.PI) / 360));
      sgMat.uniforms.uScale.value = k;
      moMat.uniforms.uScale.value = k;
    }

    /* selection halo and beam */
    const haloMat = new THREE.MeshBasicMaterial({ color: TC.ink, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 64), haloMat);
    halo.rotation.x = -Math.PI / 2;
    scene.add(halo);
    const beamMat = new THREE.MeshBasicMaterial({ color: TC.ink, transparent: true, opacity: 0, depthWrite: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1, 16, 1, true), beamMat);
    scene.add(beam);

    /* trains */
    const trains: { L: Line; car: THREE.Group; mat: THREE.MeshPhysicalMaterial; w: THREE.Mesh; u: number; speed: number }[] = [];
    if (!reduce) {
      LABS.forEach((l, i) => {
        const L = lines[i];
        const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(labColor(l)), roughness: 0.3, metalness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.15, transparent: true });
        const car = new THREE.Group();
        const a = new THREE.Mesh(new THREE.BoxGeometry(7, 2.2, 2.6), mat);
        a.position.y = 1.6;
        a.castShadow = true;
        car.add(a);
        const w = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.6, 2.7), new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.08, metalness: 0.6 }));
        w.position.y = 2.1;
        car.add(w);
        scene.add(car);
        trains.push({ L, car, mat, w, u: Math.random(), speed: 0.018 + Math.random() * 0.012 });
      });
    }

    /* intro reveal */
    let reveal: number = reduce ? 1e9 : HUB;
    function applyReveal() {
      lines.forEach((L) => {
        let n = L.n;
        if (reveal < L.end) {
          n = 0;
          while (n < L.n && L.ts[n] <= reveal) n++;
        }
        L.geo.setDrawRange(0, Math.max(0, n - 1) * 6);
        L.ggeo.setDrawRange(0, Math.max(0, n - 1) * 6);
        L.cap.visible = reveal >= L.end;
      });
    }

    /* camera */
    const goal = { target: new THREE.Vector3(), dist: 200, yaw: -0.55, pitch: 0.42 };
    const rideDefaults = () => (innerWidth <= 820 ? { pitch: 0.62, yaw: -0.95, dist: 250 } : { pitch: 0.55, yaw: -0.55, dist: 215 });
    let userRide = rideDefaults();
    // follow: a station the camera keeps tracking (its position is only known once the frame loop has laid it out, and moves while views morph)
    let freeMap: { target: THREE.Vector3; dist: number; yaw: number; pitch: number; follow?: Station } | null = null;

    function fitDist(halfW: number, halfH: number) {
      const vfov = (camera.fov * Math.PI) / 180, a = camera.aspect;
      const dh = halfH / Math.tan(vfov / 2), dw = halfW / (Math.tan(vfov / 2) * a);
      return Math.max(dh, dw);
    }

    function viewGoal() {
      const narrow = innerWidth <= 820;
      if (store.ui.view === 'ride') {
        pos(null, store.T, tmp);
        const panelOpen = store.ui.panelOpen;
        const tz = store.ui.sel ? stationOf.get(store.ui.sel)!.base.z : narrow ? 10 : 0;
        goal.target.set(tmp.x + (narrow ? 34 : panelOpen ? 0 : 40), 0, tz);
        goal.dist = userRide.dist;
        goal.yaw = userRide.yaw;
        goal.pitch = userRide.pitch;
      } else if (freeMap) {
        if (freeMap.follow) freeMap.target.copy(freeMap.follow.base);
        goal.target.copy(freeMap.target);
        goal.dist = freeMap.dist;
        goal.yaw = freeMap.yaw;
        goal.pitch = freeMap.pitch;
      } else if (store.ui.view === 'map') {
        // keep the year centred in the space the detail panel leaves free
        // A tall screen turns the map a quarter, so the year reads top to bottom.
        const tall = camera.aspect < 0.8;
        goal.target.set(tall ? 22 : -30, 0, tall ? 6 : 16);
        goal.yaw = tall ? Math.PI / 2 : 0;
        goal.pitch = tall ? 1.38 : narrow ? 1.25 : 1.08;
        goal.dist = tall ? Math.max(fitDist(150, 0), fitDist(0, 560)) : fitDist(455, 140);
      } else {
        goal.target.set(0, 0, 22);
        goal.yaw = 0;
        goal.pitch = 1.45;
        goal.dist = Math.max(fitDist(350, 0) * (narrow ? 1.2 : 1.06), fitDist(0, 350) * 1.42);
      }
    }

    function applyCam() {
      const cp = Math.cos(cam.pitch);
      camera.position.set(cam.target.x + cam.dist * cp * Math.sin(cam.yaw), cam.target.y + cam.dist * Math.sin(cam.pitch), cam.target.z + cam.dist * cp * Math.cos(cam.yaw));
      camera.lookAt(cam.target);
    }

    /* morph between line and ring */
    let kFrom = 0, kTo = 0, kStart = 0, kDur = 1;
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    function morphTo(k: number) {
      kFrom = K; kTo = k; kStart = performance.now(); kDur = reduce ? 0 : 1300;
      if (reduce) { K = k; relayout(); }
    }

    function relayout() {
      lines.forEach(layoutLine);
      layoutMonths();
      layoutStations();
      pos(null, HUB, tmp);
      hub.position.set(tmp.x, 0.8, tmp.z);
      hubRing.position.set(tmp.x, 0.6, tmp.z);
      labLabels.forEach((o, i) => {
        pos(i, -5, tmp);
        o.sprite.center.set(1, 0.5);
        o.sprite.position.set(tmp.x, 3.2, tmp.z);
      });
    }

    function computeVis() {
      stations.forEach((st) => { st.visT = store.visible(st.m) ? 1 : 0; });
      lines.forEach((L) => { L.opT = store.filters.labs.has(L.lab.key) ? 1 : 0.12; });
      // Month filter on the map itself: picked months keep their labels, the rest fade; trains pause while filtered.
      const months = store.filters.months;
      monthLabels.forEach((o, i) => {
        const mat = o.sprite.material as THREE.SpriteMaterial;
        mat.transparent = true;
        mat.opacity = months.has(i) ? 1 : 0.15;
      });
      trains.forEach((tr) => { tr.car.visible = months.size === 12; });
    }

    this._onSelect = (m: Release, fly: boolean) => {
      if (store.ui.view === 'ride') {
        store.setT(m.day);
        userRide.dist = Math.min(userRide.dist, innerWidth <= 820 ? 230 : 185);
      } else if (fly) {
        store.setT(m.day); // keep the timeline head on the open stop in every view
        const st = stationOf.get(m)!;
        freeMap = { target: st.base.clone(), dist: Math.min(goal.dist, 240), yaw: cam.yaw, pitch: Math.min(cam.pitch, 1.1), follow: st };
      }
    };
    this._onSelChange = () => { stations.forEach((st) => { st.selT = st.m === store.ui.sel ? 1 : 0; }); };
    this._onFilter = () => { computeVis(); };
    this._onView = () => {
      freeMap = null;
      morphTo(store.ui.view === 'ring' ? 1 : 0);
      if (store.ui.view === 'ride') userRide = rideDefaults();
      hint.textContent = store.ui.view === 'ride'
        ? 'Scroll or drag to move through the year. Right-drag or twist to orbit. Tap a stop to open it.'
        : store.ui.view === 'map'
          ? 'Drag to move the map, pinch or scroll to zoom. Right-drag or twist to orbit. Tap a stop to open it.'
          : 'The year runs clockwise from the top. Each ring is one lab. Drag to orbit the clock.';
      showHint();
    };
    this._wake = () => wake();
    this._orbit = (delta: number) => {
      if (store.ui.view === 'ride') userRide.yaw += delta;
      else { ensureFree(); freeMap!.yaw += delta; }
      wake();
    };
    this._resetView = () => {
      if (store.ui.view === 'ride') userRide = rideDefaults();
      else freeMap = null;
      wake();
    };
    this._startFilm = () => filmStart();
    this._stopFilm = () => filmStop();
    computeVis();

    /* interaction */
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let hovered: Release | null = null;

    function pick(cx: number, cy: number): Release | null {
      const r = canvas.getBoundingClientRect();
      ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObject(hitIM, false);
      for (const h of hits) {
        const m = stations[h.instanceId!].m;
        const st = stationOf.get(m)!;
        if (store.visible(m) && st.pop > 0.5) return m;
      }
      return null;
    }

    function setHover(m: Release | null, cx: number, cy: number) {
      if (hovered && hovered !== m) stationOf.get(hovered)!.hoverT = 0;
      hovered = m;
      canvas.style.cursor = m ? 'pointer' : drag ? 'grabbing' : 'grab';
      if (m) {
        stationOf.get(m)!.hoverT = 1;
        tip.textContent = '';
        const b = document.createElement('b');
        b.textContent = m.name;
        const s = document.createElement('span');
        s.textContent = `${makerName(m)}, ${m.monthOnly ? MONTHS_LONG[new Date(START + m.day * DAY).getUTCMonth()] : shortDate(m.day)}`;
        tip.append(b, s);
        const r = app.getBoundingClientRect();
        let x = cx - r.left + 14, y = cy - r.top + 14;
        if (x > r.width - 250) x = cx - r.left - 250;
        tip.style.left = x + 'px';
        tip.style.top = y + 'px';
        tip.classList.add('on');
      } else tip.classList.remove('on');
    }

    const pointers = new Map<number, { x: number; y: number }>();
    let drag: { x: number; y: number; button: number; shift: boolean; moved: number } | null = null;
    let pinch: { d: number; ang: number; mx: number; my: number } | null = null;
    let tapCand: { x: number; y: number; t: number } | null = null;

    canvas.addEventListener('pointerdown', (e) => {
      wake();
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      hideHint();
      if (pointers.size === 1) {
        drag = { x: e.clientX, y: e.clientY, button: e.button, shift: e.shiftKey, moved: 0 };
        tapCand = { x: e.clientX, y: e.clientY, t: performance.now() };
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
        drag = null;
        tapCand = null;
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      wake();
      if (!pointers.has(e.pointerId)) {
        if (e.pointerType === 'mouse') setHover(pick(e.clientX, e.clientY), e.clientX, e.clientY);
        return;
      }
      const prev = pointers.get(e.pointerId)!;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        zoom(pinch.d / d);
        if (store.ui.view === 'ride') {
          userRide.yaw -= ang - pinch.ang;
          userRide.pitch = Math.max(0.1, Math.min(1.35, userRide.pitch + (my - pinch.my) * 0.003));
        } else {
          ensureFree();
          freeMap!.yaw -= ang - pinch.ang;
          panBy(mx - pinch.mx, my - pinch.my);
        }
        pinch = { d, ang, mx, my };
        return;
      }
      if (!drag) return;
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.moved > 6) { tapCand = null; setHover(null, 0, 0); }
      if (store.ui.view === 'ride') {
        if (drag.button === 2 || drag.shift) {
          // full 360 orbit, also while riding
          userRide.yaw -= dx * 0.006;
          userRide.pitch = Math.max(0.1, Math.min(1.35, userRide.pitch + dy * 0.005));
        } else {
          store.stopPlay();
          store.setT(store.T - dx * 0.35 * (innerWidth <= 820 ? 1.6 : 1));
          userRide.pitch = Math.max(0.1, Math.min(1.35, userRide.pitch + dy * 0.004));
        }
      } else if (store.ui.view === 'ring' && drag.button !== 2 && !drag.shift) {
        // on the clock, dragging orbits; right-drag still moves it
        ensureFree();
        freeMap!.yaw -= dx * 0.006;
        freeMap!.pitch = Math.max(0.2, Math.min(1.5, freeMap!.pitch + dy * 0.005));
      } else if (drag.button === 2 || drag.shift) {
        ensureFree();
        freeMap!.yaw -= dx * 0.006;
        freeMap!.pitch = Math.max(0.2, Math.min(1.5, freeMap!.pitch + dy * 0.005));
      } else panBy(dx, dy);
    });

    function endPointer(e: PointerEvent) {
      wake();
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (tapCand && pointers.size === 0 && performance.now() - tapCand.t < 600) {
        const m = pick(e.clientX, e.clientY);
        if (m) { store.stopPlay(); store.select(m, true); }
      }
      if (pointers.size === 0) { drag = null; tapCand = null; }
    }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('pointerleave', () => { if (!drag) { setHover(null, 0, 0); wake(); } });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('dblclick', (e) => {
      if (pick(e.clientX, e.clientY)) return;
      if (store.ui.view === 'ride') userRide = rideDefaults();
      else freeMap = null;
      wake();
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      hideHint();
      wake();
      if (store.ui.view === 'ride' && !e.ctrlKey) { store.stopPlay(); store.setT(store.T + (e.deltaY + e.deltaX) * 0.06); }
      else zoom(Math.exp(e.deltaY * 0.0012));
    }, { passive: false });

    function ensureFree() {
      if (!freeMap) freeMap = { target: goal.target.clone(), dist: goal.dist, yaw: goal.yaw, pitch: goal.pitch };
    }
    function zoom(f: number) {
      if (store.ui.view === 'ride') { userRide.dist = Math.max(70, Math.min(520, userRide.dist * f)); return; }
      ensureFree();
      freeMap!.dist = Math.max(60, Math.min(1600, freeMap!.dist * f));
    }
    function panBy(dx: number, dy: number) {
      ensureFree();
      freeMap!.follow = undefined;
      const s = (freeMap!.dist / innerHeight) * 0.85;
      const cy = Math.cos(freeMap!.yaw), sy = Math.sin(freeMap!.yaw);
      freeMap!.target.x -= (dx * cy + (dy * sy) / Math.max(0.3, Math.sin(freeMap!.pitch))) * s;
      freeMap!.target.z -= (-dx * sy + (dy * cy) / Math.max(0.3, Math.sin(freeMap!.pitch))) * s;
      freeMap!.target.x = Math.max(-500, Math.min(500, freeMap!.target.x));
      freeMap!.target.z = Math.max(-420, Math.min(420, freeMap!.target.z));
    }

    /* hint */
    let hintTimer = 0;
    function showHint() {
      if (introDone) {
        hint.classList.remove('gone');
        clearTimeout(hintTimer);
        hintTimer = window.setTimeout(hideHint, 5000);
      }
    }
    function hideHint() { hint.classList.add('gone'); }

    /* theme changes */
    function retheme() {
      TC = themeColors();
      dotsMat.color.copy(TC.line);
      mMat.color.copy(TC.muted);
      gMat.color.copy(TC.ink);
      gateFill.material.color.copy(TC.ink);
      hubMat.color.copy(TC.body);
      hubRingMat.color.copy(TC.ink);
      haloMat.color.copy(TC.ink);
      beamMat.color.copy(TC.ink);
      hoverMat.color.copy(TC.ink);
      stations.forEach((st) => st.col.set(labColor(st.lab)));
      lines.forEach((L) => L.mat.color.set(labColor(L.lab)));
      trains.forEach((tr) => tr.mat.color.set(labColor(tr.L.lab)));
      shadowFloor.material.opacity = isDark() ? 0.5 : 0.22;
      applyFX();
      sprites.forEach(drawLabel);
      wake();
    }
    this._retheme = retheme;
    new MutationObserver(retheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', retheme);

    /* resize */
    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      fxResize();
      wake();
    }
    addEventListener('resize', resize);
    resize();

    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (m && !Array.isArray(m) && ((m as any).isMeshBasicMaterial || (m as any).isSpriteMaterial || (m as any).isPointsMaterial || (m as any).isLineBasicMaterial)) m.toneMapped = false;
    });

    /* start */
    applyFX();
    fxResize();
    K = kTo = store.ui.view === 'ring' ? 1 : 0;
    relayout();
    applyReveal();
    if (store.ui.sel) {
      this._onSelect(store.ui.sel, true);
      this._onSelChange();
    }
    let introDone = reduce;
    // A shared link already names what to show: run a shorter intro so the stop arrives quickly.
    const deepLink = location.hash.length > 1 && !/^#film/i.test(location.hash);
    let t0 = performance.now();
    if (reduce) {
      viewGoal();
      cam.target.copy(goal.target);
      cam.dist = goal.dist;
      cam.yaw = goal.yaw;
      cam.pitch = goal.pitch;
    } else {
      cam.target.set(-120, 0, 0);
      cam.dist = 900;
      cam.yaw = -0.2;
      cam.pitch = 1.2;
    }

    /* film */
    interface Cue { a: number; b: number; el: HTMLElement; words: HTMLElement[]; blocks: HTMLElement[]; nums: HTMLElement[] }
    const F = { on: false, t: 0, cues: [] as Cue[], acts: [] as { t: number; f: () => void; done: boolean }[], rec: /[?&]rec\b/.test(location.search) };
    if (F.rec) document.body.classList.add('rec');
    const FILM_LEN = 62;
    const byName = (n: string) => BY_DATE.find((m) => m.name === n);
    const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
    const smooth = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
    const easeO = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
    const easeIO = (x: number) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
    const RIDE: [number, number][] = [[8, 0], [11, 28], [13.6, 42], [16.2, 52], [19.2, 112], [21.6, 113], [24.4, 195], [26.8, 196], [29, 245], [31.4, 290], [33.6, 338], [36.2, TODAY]];
    function rideDay(t: number) {
      if (t <= RIDE[0][0]) return 0;
      for (let i = 1; i < RIDE.length; i++) {
        const [t1, d1] = RIDE[i - 1], [t2, d2] = RIDE[i];
        if (t <= t2) return d1 + (d2 - d1) * easeIO((t - t1) / (t2 - t1));
      }
      return TODAY;
    }
    const labC = (k: string) => labColor(LAB_BY_KEY[k]);
    function addWords(el: HTMLElement, text: string) {
      text.split(' ').forEach((w) => {
        const o = document.createElement('span');
        o.className = 'w';
        const i = document.createElement('span');
        i.textContent = w;
        o.appendChild(i);
        el.append(o, ' ');
      });
    }
    function cue(a: number, b: number, cls: string, parts: (string | number | undefined)[][], color?: string) {
      const el = document.createElement('div');
      el.className = `fc ${cls}`;
      if (color) el.style.setProperty('--c', color);
      parts.forEach(([tag, cl, text, n]) => {
        const e = document.createElement(tag as string);
        e.className = cl as string;
        if (n != null) { e.dataset.n = String(n); e.textContent = '0'; }
        else if (cl === 'h' || cl === 's' || cl === 'num') addWords(e, text as string);
        else e.textContent = text as string;
        el.appendChild(e);
      });
      filmCues.appendChild(el);
      F.cues.push({ a, b, el, words: [...el.querySelectorAll<HTMLElement>('.w>span')], blocks: [...el.children] as HTMLElement[], nums: [...el.querySelectorAll<HTMLElement>('[data-n]')] });
    }
    function buildFilm() {
      filmCues.textContent = '';
      F.cues = [];
      const N = store.countReleases(), labsN = new Set(BY_DATE.map(makerName)).size;
      const openH1 = BY_DATE.filter((m) => m.access !== 'closed' && m.day < 181).length;
      const openH2 = BY_DATE.filter((m) => m.access !== 'closed' && m.day >= 181).length;
      const monthN = (mo: number) => BY_DATE.filter((m) => new Date(START + m.day * DAY).getUTCMonth() === mo).length;
      cue(0.6, 4.1, 'title', [['div', 'k', 'A year of AI, on one map'], ['h1', 'h', '2026'], ['p', 's', `${N} releases. ${labsN} labs. One year.`]]);
      cue(4.5, 7.8, 'lower', [['div', 'k', 'How to read it'], ['h2', 'h', 'Every lab is a line.'], ['p', 's', 'Every release is a stop on it, placed on the day it shipped.']]);
      ([[1, 'February', 11.6, 15.8], [3, 'April', 17.2, 23.4], [6, 'July', 23.6, 28.6], [8, 'September', 28.8, 31.4], [10, 'November', 31.6, 33.4], [11, 'December', 33.6, 36]] as [number, string, number, number][]).forEach(([mo, name, a, b]) =>
        cue(a, b, 'chapter', [['div', 'h', name], ['div', 'n', `${monthN(mo)} releases`]]));
      cue(13.4, 16, 'lower r', [['div', 'k', 'February 12'], ['h2', 'h', 'Five releases in one day.'], ['p', 's', 'GLM-5, Seedance 2.0, MiniMax M2.5, GPT-5.3-Codex-Spark, Gemini 3 Deep Think.']], labC('zai'));
      cue(19, 23.4, 'lower r', [['div', 'k', 'April 23 and 24'], ['h2', 'h', 'Two flagships, a day apart.'], ['p', 's', 'OpenAI ships GPT-5.5. DeepSeek answers with V4 Pro and Flash, open source.']], labC('deepseek'));
      cue(24.2, 28.4, 'lower r', [['div', 'k', 'July 15 and 16'], ['h2', 'h', 'Open weights keep coming.'], ['p', 's', "Thinking Machines Inkling, then Moonshot's Kimi K3: two open models in two days."]], labC('moonshot'));
      cue(28.8, 31.2, 'lower r', [['div', 'k', 'September 3'], ['h2', 'h', 'GPT-6 Astra.'], ['p', 's', 'A new generation on the OpenAI line.']], labC('openai'));
      cue(33.4, 36.2, 'lower r', [['div', 'k', 'The busiest month'], ['h2', 'h', `December: ${monthN(11)} releases.`], ['p', 's', 'GPT-6.3 Astra, MiniMax M4, Nano Banana 3 and Claude Opus 5.6 among them.']], labC('anthropic'));
      cue(37, 43.4, 'lower', [['div', 'k', 'Pull back'], ['h2', 'h', 'And the year becomes a map.'], ['p', 's', `${LABS.length} lines, ${labsN} labs, ${N} stops, January to December.`]]);
      cue(45.2, 50.6, 'lower', [['div', 'k', 'Bend it'], ['h2', 'h', 'And it becomes a clock.'], ['p', 's', 'The year runs clockwise from the top. Each ring is one lab.']]);
      cue(51, 55.6, 'stat', [['div', 'k', 'Releases you can download'], ['div', 'row', '']], labC('deepseek'));
      {
        const c = F.cues[F.cues.length - 1];
        const rowEl = c.el.querySelector('.row')!;
        ([[openH1, 'January to June'], [openH2, 'July to December']] as [number, string][]).forEach(([v, l]) => {
          const d = document.createElement('div');
          const n = document.createElement('div');
          n.className = 'num';
          n.dataset.n = String(v);
          n.textContent = '0';
          const t = document.createElement('div');
          t.className = 'lab';
          t.textContent = l;
          d.append(n, t);
          rowEl.appendChild(d);
        });
        c.nums = [...c.el.querySelectorAll<HTMLElement>('[data-n]')];
      }
      cue(56.2, 62, 'end', [['div', 'mk', ''], ['h2', 'h', 'Every AI model released in 2026.'], ['p', 's', 'Ride it yourself. Open any stop.'], ['div', 'u', 'modelsrelease2026.kkshah2005.workers.dev']]);
      const mk = F.cues[F.cues.length - 1].el.querySelector('.mk')!;
      mk.innerHTML = document.querySelector('.mark')!.outerHTML.replace('class="mark"', 'class="fl-mark"');
      const sel = (n: string) => () => {
        const m = byName(n);
        if (m) {
          store.patchUI({ sel: m, panelOpen: true }, false);
          self._onSelChange();
          store.notify();
        }
      };
      const unsel = () => {
        store.patchUI({ sel: null, panelOpen: false }, false);
        self._onSelChange();
        store.notify();
      };
      F.acts = ([[13.2, sel('GLM-5')], [16.4, unsel], [19.1, sel('GPT-5.5')], [21.4, sel('DeepSeek V4 Pro and Flash')], [23.4, unsel],
        [24.3, sel('Thinking Machines Inkling')], [26.6, sel('Kimi K3')], [28.5, unsel], [28.9, sel('GPT-6 Astra')], [31.2, unsel],
        [36.4, () => { unsel(); store.setView('map'); }], [44.4, () => store.setView('ring')]] as [number, () => void][]).map(([t, f]) => ({ t, f, done: false }));
    }

    function filmStart() {
      if (F.on) return;
      store.suppressHash(true);
      store.stopPlay();
      store.patchUI({ panelOpen: false, listOpen: false, filtersOpen: false, boardOpen: false, paletteOpen: false, compareOpen: false, film: true });
      store.resetFilters();
      if (store.ui.view !== 'ride') store.setView('ride');
      buildFilm();
      F.t = 0;
      F.on = true;
      document.body.classList.add('filming');
      hint.classList.add('gone');
      store.setT(0);
      replayIntro();
      wake();
    }

    function filmStop() {
      if (!F.on) return;
      F.on = false;
      document.body.classList.remove('filming');
      filmCues.textContent = '';
      store.patchUI({ sel: null, panelOpen: false, film: false }, false);
      self._onSelChange();
      store.notify();
      store.suppressHash(false);
      if (store.ui.view !== 'ride') store.setView('ride');
      else { store.writeHash(); self._onView(); }
      if (location.hash === '#film') history.replaceState(null, '', location.pathname + location.search);
      (window as any).__filmDone = true;
      wake();
    }

    function replayIntro() {
      if (reduce) return;
      introDone = false;
      t0 = performance.now() + 400;
      reveal = HUB;
      stations.forEach((st) => { st.pop = 0; });
      applyReveal();
      cam.target.set(-120, 0, 0);
      cam.dist = 900;
      cam.yaw = -0.2;
      cam.pitch = 1.2;
    }

    function filmTick(dt: number) {
      F.t += dt;
      const t = F.t;
      F.acts.forEach((a) => { if (!a.done && t >= a.t) { a.done = true; a.f(); } });
      if (t >= 8 && t < 36.4 && store.ui.view === 'ride') store.setT(rideDay(t));
      F.cues.forEach((c) => {
        if (t < c.a - 0.05 || t > c.b + 0.05) { c.el.style.opacity = '0'; return; }
        const out = easeO((c.b - t) / 0.55), inn = easeO((t - c.a) / 0.5);
        c.el.style.opacity = String(Math.min(inn, out));
        c.el.style.filter = out < 1 ? `blur(${((1 - out) * 8).toFixed(2)}px)` : 'none';
        c.el.style.translate = `0 ${((1 - out) * -14).toFixed(2)}px`;
        c.words.forEach((w, i) => {
          const p = easeO((t - c.a - 0.08 - i * 0.055) / 0.75);
          w.style.transform = `translateY(${((1 - p) * 105).toFixed(2)}%)`;
        });
        c.blocks.forEach((b, i) => {
          if (b.querySelector('.w') || b.classList.contains('row')) return;
          const p = easeO((t - c.a - 0.05 - i * 0.14) / 0.7);
          b.style.opacity = String(p);
          b.style.transform = `translateY(${((1 - p) * 14).toFixed(2)}px)`;
        });
        c.nums.forEach((n) => {
          const p = easeO((t - c.a - 0.25) / 1.4);
          n.textContent = String(Math.round(+(n.dataset.n || 0) * p));
        });
      });
      const bar = (innerWidth <= 820 ? 4 : 7.5) * smooth(t / 1.4);
      (filmLayer.querySelector('.fl-bar.t') as HTMLElement).style.height = bar + 'vh';
      (filmLayer.querySelector('.fl-bar.b') as HTMLElement).style.height = bar + 'vh';
      (filmLayer.querySelector('.fl-fade') as HTMLElement).style.opacity = String(t < 0.9 ? 1 - easeO(t / 0.9) : t > FILM_LEN - 1.2 ? smooth((t - (FILM_LEN - 1.2)) / 1.2) : 0);
      (filmLayer.querySelector('.fl-end') as HTMLElement).style.opacity = String(0.9 * smooth((t - 55.6) / 1.1));
      (filmLayer.querySelector('.fl-dim') as HTMLElement).style.opacity = String(Math.max(0.62 * (1 - smooth((t - 3.6) / 1.2)), 0.55 * (smooth((t - 50.8) / 0.8) - smooth((t - 55.4) / 0.8))));
      (filmLayer.querySelector('.fl-shade') as HTMLElement).style.opacity = t > 8 && t < 55 ? '1' : '0.6';
      (filmLayer.querySelector('.fl-prog') as HTMLElement).style.width = (t / FILM_LEN) * 100 + '%';
      if (t >= FILM_LEN) filmStop();
    }

    function filmCam() {
      const t = F.t;
      if (t < 36.4) {
        const r = smooth((t - 8) / 28.4);
        goal.dist *= 1 - 0.16 * r;
        goal.yaw += 0.22 * Math.sin(r * Math.PI) - 0.06 * r;
        goal.pitch += -0.05 * Math.sin(r * Math.PI);
      } else if (t < 44.4) {
        const r = smooth((t - 36.4) / 8);
        goal.yaw += -0.16 + 0.26 * r;
        goal.dist *= 0.98 - 0.16 * r;
        goal.pitch -= 0.06 * (1 - r);
        goal.target.z += 40;
      } else {
        const r = (t - 44.4) / (FILM_LEN - 44.4), e = smooth((t - 44.4) / 2.2), c = smooth((t - 51) / 1.4) - smooth((t - 55.6) / 1.2);
        const side = innerWidth <= 820 ? 0 : 1;
        goal.target.x -= 300 * e * side * (1 - c);
        goal.yaw += 0.06 * r;
        goal.pitch -= 0.26 * e;
        goal.dist *= 1.02 - 0.12 * smooth(r);
      }
    }

    /* render loop: only while something moves */
    const IDLE = 12000;
    // var, not let: resize() can wake the loop before this line runs.
    var frames = 0, last = performance.now(), lastInput = performance.now(), running = false, atime = 0, labNameA = 1;
    function wake() {
      lastInput = performance.now();
      if (!running) {
        running = true;
        last = performance.now();
        requestAnimationFrame(frame);
      }
    }

    const near = (a: number, b: number, e: number) => Math.abs(a - b) < e;
    const approach = (a: number, b: number, k: number, e: number) => {
      const n = a + (b - a) * k;
      return Math.abs(b - n) < e ? b : n;
    };

    function backOut(x: number) {
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }

    function frame(now: number) {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const ambient = !reduce && (store.ui.playing || now - lastInput < IDLE);
      const adt = ambient ? dt : 0;
      atime += adt;
      let busy = ambient || pointers.size > 0;
      if (F.on) { busy = true; lastInput = now; filmTick(dt); }
      if (!introDone) {
        busy = true;
        const p = Math.min(1, (now - t0 - (deepLink ? 100 : 300)) / (deepLink ? 1400 : 2600));
        reveal = HUB + Math.max(0, p) * (TODAY + 10 - HUB);
        if (p >= 1) { introDone = true; reveal = 1e9; showHint(); lastInput = now; }
        applyReveal();
        if (store.ui.view === 'ride' && !store.ui.sel) store.setT(0);
      }
      if (K !== kTo) {
        busy = true;
        const p = kDur ? Math.min(1, (now - kStart) / kDur) : 1;
        K = kFrom + (kTo - kFrom) * ease(p);
        if (p >= 1) K = kTo;
        relayout();
      }
      if (store.ui.playing) {
        busy = true;
        store.setT(store.T + dt * 24);
        if (store.T >= TODAY) store.stopPlay();
      }
      viewGoal();
      if (F.on) filmCam();
      if (cam.target.distanceToSquared(goal.target) > 1e-4 || !near(cam.dist, goal.dist, 0.01) || !near(cam.yaw, goal.yaw, 1e-4) || !near(cam.pitch, goal.pitch, 1e-4)) {
        busy = true;
        const camK = reduce ? 1 : 1 - Math.exp(-dt * (introDone ? 4.2 : deepLink ? 2.8 : 1.6));
        cam.target.lerp(goal.target, camK);
        cam.dist += (goal.dist - cam.dist) * camK;
        cam.yaw += (goal.yaw - cam.yaw) * camK;
        cam.pitch += (goal.pitch - cam.pitch) * camK;
      } else {
        cam.target.copy(goal.target);
        cam.dist = goal.dist;
        cam.yaw = goal.yaw;
        cam.pitch = goal.pitch;
      }
      // Frame the scene in the space the open panels leave free: shift the projection centre, not the world.
      {
        const wide = innerWidth > 820 && !store.ui.film;
        const edge = 26; // viewport edge + bezel
        const left = wide && store.ui.filtersOpen ? 304 + edge : 0;
        const right = wide && store.ui.panelOpen ? Math.min(392, innerWidth * 0.34) + edge : 0;
        const want = (right - left) / 2;
        const prev = viewShift;
        viewShift = reduce || Math.abs(want - viewShift) < 0.4 ? want : viewShift + (want - viewShift) * (1 - Math.exp(-dt * 5));
        if (viewShift !== want) busy = true;
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (viewShift !== prev || viewW !== w || viewH !== h) {
          viewW = w; viewH = h;
          if (Math.abs(viewShift) < 0.01) camera.clearViewOffset();
          else camera.setViewOffset(w, h, viewShift, 0, w, h);
        }
      }
      applyCam();
      const fog = scene.fog as THREE.Fog;
      const fogFar = store.ui.view === 'ride' ? 900 + cam.dist * 2 : 4000;
      if (!near(fog.far, fogFar, 1)) { busy = true; fog.far += (fogFar - fog.far) * (reduce ? 1 : 0.08); }
      else fog.far = fogFar;
      fog.near = fog.far * 0.45;
      lines.forEach((L) => {
        L.op = approach(L.op, L.opT, reduce ? 1 : Math.min(1, dt * 6), 0.003);
        if (L.op !== L.opT) busy = true;
        L.mat.opacity = L.op;
      });
      const k = reduce ? 1 : Math.min(1, dt * 8), ks = reduce ? 1 : Math.min(1, dt * 5);
      const narrowNow = innerWidth <= 820, winA = narrowNow ? 20 : 30, winB = narrowNow ? 50 : 70;
      stations.forEach((st) => {
        st.vis = approach(st.vis, st.visT, k, 0.002);
        st.hover = approach(st.hover, st.hoverT, k, 0.002);
        st.sel = approach(st.sel, st.selT, ks, 0.002);
        if (st.pop < 1 && reveal >= st.m.day) st.pop = Math.min(1, st.pop + dt * 3.2);
        if (st.vis !== st.visT || st.hover !== st.hoverT || st.sel !== st.selT || (st.pop < 1 && reveal >= st.m.day)) busy = true;
        const pe = st.pop >= 1 ? 1 : backOut(st.pop);
        // filtered-out stops shrink away entirely, so a filter shows only what it selects
        st.sc = Math.max(1e-4, pe * st.vis * (1 + 0.25 * st.hover + 0.15 * st.sel));
        st.lift = st.sel * 2.2;
        if (st.label) {
          const d = st.m.day - store.T;
          const want = st.hoverT > 0 || st.selT > 0 ? 1 : store.ui.view === 'ride' ? (d >= -winA && d <= winB ? 1 : 0) : store.ui.view === 'map' && !narrowNow ? 1 : 0;
          st.want = st.vis > 0.5 ? want : 0;
          st.pe = pe;
          st.d = d;
          st.label.sprite.position.set(st.base.x, (st.ph + 4.2) * st.sc + st.lift, st.base.z);
          const ls = store.ui.view === 'ride' ? 1 : Math.max(1, cam.dist / 420);
          st.label.sprite.scale.set((st.label.canvas.width / st.label.canvas.height) * st.label.h * ls, st.label.h * ls, 1);
        }
      });
      camera.updateMatrixWorld();
      const labelled = stations.filter((st) => st.label);
      const cands = labelled.filter((st) => st.want);
      const rank = (st: Station) => (st.selT ? -3 : st.hoverT ? -2 : (st.labA > 0.5 ? -1 : 0)) + Math.abs(st.d || 0) / 1000;
      cands.sort((a, b) => rank(a) - rank(b));
      const taken: number[][] = [];
      const ppu = canvas.clientHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
      cands.forEach((st) => {
        const sp = st.label!.sprite;
        const v = new THREE.Vector3().copy(sp.position).project(camera);
        if (v.z > 1) { st.want = 0; return; }
        const dist = camera.position.distanceTo(sp.position);
        const hpx = (sp.scale.y * ppu) / dist, wpx = (sp.scale.x * ppu) / dist;
        const x = ((v.x + 1) / 2) * canvas.clientWidth, y = ((1 - v.y) / 2) * canvas.clientHeight;
        const r = [x - wpx / 2 - 4, y - hpx / 2 - 3, x + wpx / 2 + 4, y + hpx / 2 + 3];
        if (taken.some((t) => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1])) {
          if (!st.selT && !st.hoverT) { st.want = 0; return; }
        }
        taken.push(r);
      });
      labelled.forEach((st) => {
        st.labA = approach(st.labA, st.want || 0, k, 0.002);
        if (st.labA !== st.want) busy = true;
        const lv = st.vis * (st.pe || 0) * st.labA;
        st.label!.sprite.visible = lv > 0.05;
        (st.label!.sprite.material as THREE.SpriteMaterial).opacity = lv;
      });
      writeStations();
      updateGlows();
      FX.t.value = atime;
      sky.position.copy(camera.position);
      gridMat.uniforms.uCenter.value.set(cam.target.x, cam.target.z);
      gridMat.uniforms.uR.value = Math.max(420, cam.dist * 2.2);
      lines.forEach((L) => { L.gmat.uniforms.uOp.value = L.op; });
      const mo = store.ui.view === 'ride' ? -(EDGE + 16) : EDGE + 26;
      if (mo !== mOff) { busy = true; mOff = approach(mOff, mo, reduce ? 1 : Math.min(1, dt * 5), 0.01); layoutMonths(); }
      const ms = store.ui.view === 'ride' ? 1 : Math.max(1, cam.dist / 480);
      monthLabels.forEach((o) => o.sprite.scale.set((o.canvas.width / o.canvas.height) * o.h * ms, o.h * ms, 1));
      labNameA = approach(labNameA, store.ui.view === 'ring' || F.on ? 0 : 1, reduce ? 1 : Math.min(1, dt * 6), 0.003);
      if (labNameA !== (store.ui.view === 'ring' || F.on ? 0 : 1)) busy = true;
      labLabels.forEach((o, i) => {
        o.sprite.scale.set((o.canvas.width / o.canvas.height) * o.h * ms, o.h * ms, 1);
        (o.sprite.material as THREE.SpriteMaterial).opacity = lines[i].op * labNameA;
        o.sprite.visible = reveal > HUB + 30 && labNameA > 0.02;
        // On the upright phone map the names run along their lines, so neighbours never collide.
        const upright = store.ui.view === 'map' && camera.aspect < 0.8;
        (o.sprite.material as THREE.SpriteMaterial).rotation = upright ? Math.PI / 2 : 0;
        o.sprite.center.set(upright ? 0 : 1, 0.5);
      });
      if (store.ui.sel) {
        const st = stationOf.get(store.ui.sel)!;
        halo.position.set(st.base.x, 0.4, st.base.z);
        halo.scale.setScalar(st.s * 2.6);
        haloMat.color.copy(st.col);
        haloMat.opacity = approach(haloMat.opacity, 0.35, reduce ? 1 : 0.12, 0.003);
        if (haloMat.opacity !== 0.35) busy = true;
        beam.position.set(st.base.x, 30, st.base.z);
        beam.scale.set(1, 60, 1);
        beamMat.color.copy(st.col);
        beamMat.opacity = approach(beamMat.opacity, 0.13, reduce ? 1 : 0.1, 0.003);
        if (beamMat.opacity !== 0.13) busy = true;
        beam.visible = halo.visible = true;
        if (!reduce) {
          const p = (atime * 0.55) % 1;
          ripple.visible = true;
          ripple.position.set(st.base.x, 0.5, st.base.z);
          ripple.scale.setScalar(st.s * (2.4 + 7 * p));
          rippleMat.color.copy(st.col);
          rippleMat.opacity = (1 - p) * (1 - p) * 0.7;
        }
      } else {
        haloMat.opacity = 0;
        halo.visible = false;
        ripple.visible = false;
        beamMat.opacity = beamMat.opacity > 0.01 ? beamMat.opacity * 0.85 : 0;
        beam.visible = beamMat.opacity > 0;
        if (beam.visible) busy = true;
      }
      if (hovered) {
        const st = stationOf.get(hovered)!;
        hoverRing.visible = true;
        hoverRing.position.set(st.base.x, 0.45, st.base.z);
        hoverRing.scale.setScalar(st.s * (2.2 + 0.1 * Math.sin(atime * 3)));
        hoverMat.color.copy(st.col);
        hoverMat.opacity = 0.35 * st.hover;
      } else hoverRing.visible = false;
      layoutGate(store.T);
      gate.visible = gateFill.visible = introDone;
      trains.forEach((tr) => {
        const L = tr.L;
        tr.u = (tr.u + adt * tr.speed * (store.ui.playing ? 2 : 1)) % 1;
        const t = HUB + (L.end - HUB) * tr.u;
        pos(LAB_POS[L.lab.key], t, tmp);
        pos(LAB_POS[L.lab.key], t + 1, tmp2);
        tr.car.position.set(tmp.x, 0.2, tmp.z);
        tr.car.rotation.y = -Math.atan2(tmp2.z - tmp.z, tmp2.x - tmp.x);
        tr.car.visible = reveal > t && L.op > 0.5;
        tr.mat.opacity = L.op;
      });
      fitShadow();
      if (!(window as any).__skipRender) renderer.render(scene, camera);
      frames++;
      if (busy) requestAnimationFrame(frame);
      else running = false;
    }

    (window as any).__frames = () => frames;
    (window as any).__calls = () => renderer.info.render.calls;

    this._dispose = () => {
      running = false;
      renderer.dispose();
    };

    wake();
    (window as any).__ready = true;
    if (location.hash === '#film' || F.rec) filmStart();
    if (reduce) showHint();
  }
}
