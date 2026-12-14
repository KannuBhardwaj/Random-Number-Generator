import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { BALL_R, SB_R, PEG_R, TOP, makeGeo, makePath as boardPath, timing, prefix, makeMaterials, buildCabinet, buildPegBoard, buildMachine, pegGeometry, type Timing } from './board';
import { PCG32 } from './pcg32';
import { CAM, END, K, MUSIC_ENV, SUBS, TENSION } from './timeline';

// ------------------------------------------------------------------ constants
const N = 10, GEO = makeGeo(N), DX = GEO.dx;
const ORANGE = 0xf0883e, COOL = 0x9fc0ff;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
const win = (t: number, a: number, b: number, f = 0.3) => clamp((t - a) / f) * clamp((b - t) / f);
const lerp = (a: number, b: number, s: number) => a + (b - a) * s;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const pegX = GEO.pegX, rowY = GEO.rowY;
const binTopY = GEO.binTopY, floorY = GEO.floorY;
const oneTopY = rowY(0) - 0.45, oneFloorY = oneTopY - 1.6;
const binX = GEO.binX, oneBinX = (k: number) => (k - 0.5) * DX;

const g26 = new PCG32(2026n);
export const BITS = Array.from({ length: N }, () => g26.bit() as number);
const KS = prefix(BITS);
export const BIN = KS[N];

type Path = (u: number) => THREE.Vector3;
const makePath = (bits: number[], o: { r?: number; land: THREE.Vector3; startY?: number }): Path => boardPath(GEO, bits, o);
export { timing };
void PEG_R; void TOP;

export type SoundEvent = { t: number; type: string; i?: number; g?: number; f?: number; d?: number };
export type Pose = { pos: THREE.Vector3; target: THREE.Vector3 };

export function createScene(canvas: HTMLCanvasElement, overlay: HTMLElement, opts: { quality?: 'high' | 'low' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const M = makeMaterials();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.quality === 'low' ? 1 : 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0d12);
  scene.fog = new THREE.Fog(0x0b0d12, 20, 40);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.4;
  const cam = new THREE.PerspectiveCamera(38, 16 / 9, 0.05, 100);
  scene.add(new THREE.HemisphereLight(0x8fa6c8, 0x0b0d12, 0.35));
  const key = new THREE.DirectionalLight(0xfff1e0, 2.2); key.position.set(-5, 8, 9); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 7, bottom: -8, near: 1, far: 30 }); key.shadow.camera.updateProjectionMatrix(); scene.add(key);

  const rim = new THREE.DirectionalLight(0x6f8cff, 1.0); rim.position.set(6, 2, -6); scene.add(rim);
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, parent: THREE.Object3D = scene) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); parent.add(b); return b;
  };

  // ---- board (realistic cabinet + pegs/bins shared with the live demo)
  const cabinet = buildCabinet(scene, M);
  const PEG_GEO = pegGeometry();
  const board10 = buildPegBoard(scene, M, GEO, PEG_GEO);
  const pegs = board10.pegs as Record<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>>;
  const binsTen = board10.bins;
  const divMat = M.divider;
  const mkBins = (count: number, xOf: (k: number) => number, top: number, bottom: number) => {
    const g = new THREE.Group(); g.position.y = top; scene.add(g);
    for (let k = 0; k <= count; k++) addBox(0.045, top - bottom, 0.8, xOf(k) - DX / 2, -(top - bottom) / 2, -0.04, divMat, g);
    return g;
  };
  const binsOne = mkBins(2, oneBinX, oneTopY, oneFloorY);
  const oneFloor = addBox(2 * DX + 0.1, 0.06, 0.8, 0, oneFloorY - 0.03, -0.04, M.aluminium);

  const glowMat = new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(DX - 0.08, binTopY - floorY), glowMat);
  glow.position.set(binX(BIN), (binTopY + floorY) / 2, -0.34); scene.add(glow);
  const binLight = new THREE.PointLight(ORANGE, 0, 4, 1.5); binLight.position.set(binX(BIN), floorY + 0.5, 0.6); scene.add(binLight);

  // ---- main ball
  const ballMat = M.steelFade, solidBallMat = M.steel;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 48, 32), ballMat); ball.castShadow = true; scene.add(ball);
  const ballGlow = new THREE.PointLight(0xffe2c4, 0, 2.2, 2); scene.add(ballGlow);
  const LAND = V(binX(BIN), floorY + BALL_R, 0);
  const P26 = makePath(BITS, { land: LAND });

  // ---- dashed paths
  function dashSet(path: Path, rows: number, color: number, mult: number, z: number) {
    const pts: { p: THREE.Vector3; d: THREE.Vector3; u: number }[] = []; let prev = path(0), acc = 0;
    for (let u = 0.002; u <= rows + 1; u += 0.002) { const p = path(u); acc += p.distanceTo(prev); if (acc >= 0.2) { acc = 0; pts.push({ p, d: p.clone().sub(prev).normalize(), u }); } prev = p; }
    const geo = new THREE.CapsuleGeometry(0.028, 0.07, 4, 8);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(mult), toneMapped: false, transparent: true });
    const ms = pts.map(({ p, d, u }) => { const m = new THREE.Mesh(geo, mat); m.position.copy(p); m.position.z = z; m.quaternion.setFromUnitVectors(V(0, 1, 0), d); m.visible = false; m.userData.u = u; scene.add(m); return m; });
    return { mat, show(f: number) { ms.forEach((m, i) => (m.visible = i < f * ms.length)); }, showU(u: number) { ms.forEach(m => (m.visible = m.userData.u <= u)); } };
  }
  const orangeDash = dashSet(P26, N, ORANGE, 2.2, 0.22);
  const ghostDash = dashSet(P26, N, 0xdfe6f2, 1.0, 0.2);

  // ---- block 2: a few balls on the full board (seed 1889)
  const gi = new PCG32(1889n), introCount = Array(N + 1).fill(0);
  const INTRO = Array.from({ length: K.introCount }, (_, i) => {
    const bits = Array.from({ length: N }, () => gi.bit() as number); const k = bits.reduce((a, b) => a + b, 0); const j = introCount[k]++;
    const land = V(binX(k), floorY + BALL_R + j * 0.31, 0);
    return { tm: timing(K.introStart + i * K.introGap, N, { hop: 0.25 }), path: makePath(bits, { land }) };
  });
  const introBalls = new THREE.InstancedMesh(new THREE.SphereGeometry(BALL_R, 32, 20), solidBallMat, INTRO.length); scene.add(introBalls);

  // ---- block 3: one peg (first seed >= 1873 giving an even left/right split, alternating start)
  let oneSeed = 1873n, oneBits: number[] = [];
  for (; ; oneSeed++) { const g = new PCG32(oneSeed); oneBits = Array.from({ length: K.oneCount }, () => g.bit() as number); if (oneBits.reduce((a, b) => a + b, 0) === K.oneCount / 2 && oneBits[0] !== oneBits[1]) break; }
  const ONE = oneBits.map((b, i) => {
    const before = oneBits.slice(0, i).filter(x => x === b).length;
    const land = V(oneBinX(b), oneFloorY + BALL_R + before * 0.31, 0);
    return { b, path: makePath([b], { land }), tm: timing(K.oneStart + i * K.oneGap, 1, { fall0: 0.4, last: 0.55 }) };
  });
  const oneBalls = new THREE.InstancedMesh(new THREE.SphereGeometry(BALL_R, 32, 20), solidBallMat, K.oneCount); scene.add(oneBalls);

  // ---- block 4: 200 balls (seed 1873) + expected curve
  const MASS = 200, gm = new PCG32(1873n), binCount = Array(N + 1).fill(0), rnd = new PCG32(99n);
  const massBalls = Array.from({ length: MASS }, (_, i) => {
    const bits = Array.from({ length: N }, () => gm.bit() as number); const k = bits.reduce((a, b) => a + b, 0); const j = binCount[k]++;
    const layer = Math.floor(j / 4), col = j % 4;
    const land = V(binX(k) + (col - 1.5) * 0.132 + (layer % 2 ? 0.02 : -0.02), floorY + SB_R + layer * 0.122, (rnd.next() / 2 ** 32 - 0.5) * 0.3);
    return { tm: timing(K.massStart + i * K.massGap, N, { fall0: 0.3, hop: 0.13, last: 0.3 }), path: makePath(bits, { r: SB_R, land }) };
  });
  const massMat = M.steelFade.clone();
  const mass = new THREE.InstancedMesh(new THREE.SphereGeometry(SB_R, 16, 10), massMat, MASS); scene.add(mass);
  [introBalls, oneBalls, mass].forEach(m => { m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; });
  const curvePts: THREE.Vector3[] = [];
  for (let x = -0.5; x <= N + 0.5; x += 0.05) {
    const e = MASS * Math.exp(-((x - N / 2) ** 2) / (2 * 2.5)) / Math.sqrt(2 * Math.PI * 2.5); // normal approx of Binomial(10, 1/2)
    curvePts.push(V(binX(0) + x * DX, floorY + SB_R + (e / 4) * 0.122 + 0.06, 0.45));
  }
  const curveMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(ORANGE).multiplyScalar(2.0), toneMapped: false, transparent: true, opacity: 0 });
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 220, 0.03, 8), curveMat));

  // ---- block 5: routes
  const combos: string[] = []; const gr = new PCG32(252n);
  while (combos.length < 14) {
    const idx = [...Array(N).keys()];
    for (let i = N - 1; i > 0; i--) { const j = Math.floor((gr.next() / 2 ** 32) * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    const b = Array(N).fill(0); idx.slice(0, 5).forEach(i => (b[i] = 1)); const s = b.join(''); if (!combos.includes(s)) combos.push(s);
  }
  const mkRoute = (bits: number[], color: number, op: number, k: number, t0: number) => {
    const p = makePath(bits, { land: V(binX(k), binTopY - 0.3, 0) });
    const pts: THREE.Vector3[] = []; for (let u = 0.6; u <= N + 1; u += 0.05) pts.push(p(u));
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6), toneMapped: false, transparent: true, opacity: op, depthWrite: false });
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, 0.022, 6);
    const m = new THREE.Mesh(geo, mat); m.position.z = 0.28; m.visible = false; scene.add(m);
    return { m, mat, geo, op, t0 };
  };
  const routes = combos.map((s, i) => mkRoute(s.split('').map(Number), ORANGE, 0.55, 5, K.routes + i * K.routeGap));
  const edgeRoute = mkRoute(Array(N).fill(0), COOL, 0.95, 0, K.edge);

  // ---- block 7: recipe machine + bit flights
  const MX = -6.3, MY = 1.0;
  const slotMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(ORANGE).multiplyScalar(1.8), toneMapped: false });
  const machine = buildMachine(M, slotMat); machine.position.set(MX, MY, 0); scene.add(machine);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 12, 48, Math.PI * 1.6), slotMat); ring.position.set(0.62, -0.42, 0.52); ring.scale.setScalar(0.5); machine.add(ring);
  const bitCubes = BITS.map(b => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color(b ? ORANGE : COOL).multiplyScalar(2), toneMapped: false })); m.visible = false; scene.add(m); return m; });
  const flightPos = (r: number, s: number) => {
    const a = V(MX + 1.0, MY - 0.2, 0.3), c = V(pegX(r, KS[r]), rowY(r), 0.42), m = V((a.x + c.x) / 2, Math.max(a.y, c.y) + 1.2, 0.6), q = 1 - s;
    return V(q * q * a.x + 2 * q * s * m.x + s * s * c.x, q * q * a.y + 2 * q * s * m.y + s * s * c.y, q * q * a.z + 2 * q * s * m.z + s * s * c.z);
  };

  // ---- main-ball timelines
  const T1 = timing(K.drop1, N, { hop: K.hop1 });
  const T8a = timing(K.drop8a, N, { hop: K.hop8 });
  const T8b = timing(K.drop8b, N, { hop: K.hop8 });
  const T9 = timing(K.drop9, N, { hop: K.hop9 });
  const P4 = V(pegX(4, KS[4]), rowY(4), 0);

  // ---- overlays (HTML, always face the viewer)
  overlay.innerHTML = `
    <div class="cs-o cs-tint"></div><div class="cs-o cs-vig"></div>
    <div class="cs-o cs-eyebrow">CHECKPOINT 01 · THE SEED</div>
    <div class="cs-tag">SIMULATION</div>
    <div class="cs-o cs-seed">Seed: 2026<small>PRNG · PCG32 · 1 = right, 0 = left</small></div>
    <div class="cs-o cs-bits">${BITS.map(b => `<span>${b}</span>`).join('')}</div>
    <div class="cs-o cs-counts"></div>
    <div class="cs-o cs-term"></div>
    <div class="cs-o cs-ph"><div class="k">THE GALTON BOARD</div><div class="t">Francis Galton</div><div class="d">first showed his board in 1874</div></div>
    <div class="cs-o cs-lbl cs-l252">← 252 routes to the middle</div>
    <div class="cs-o cs-lbl cool cs-l1">1 route to the edge →</div>
    <div class="cs-o cs-lbl cs-lcurve">expected shape</div>
    <div class="cs-o cs-yr">2026</div>
    <div class="cs-o cs-mlabel">RECIPE<small>PRNG · PCG32</small></div>
    <div class="cs-bitfly">${BITS.map(b => `<div class="cs-o cs-bitf ${b ? 'one' : 'zero'}">${b}</div>`).join('')}</div>
    <div class="cs-o cs-rew">◀◀ REWIND</div>
    <div class="cs-o cs-sub"></div>
`;
  const $ = (c: string) => overlay.querySelector('.' + c) as HTMLElement;
  const el = {
    tint: $('cs-tint'), vig: $('cs-vig'), eyebrow: $('cs-eyebrow'), seed: $('cs-seed'), bits: $('cs-bits'), counts: $('cs-counts'), term: $('cs-term'),
    ph: $('cs-ph'), l252: $('cs-l252'), l1: $('cs-l1'), lcurve: $('cs-lcurve'), yr: $('cs-yr'), mlabel: $('cs-mlabel'), rew: $('cs-rew'),
    sub: $('cs-sub'),
  };
  const bitSpans = [...el.bits.children] as HTMLElement[];
  const bitFly = [...overlay.querySelectorAll('.cs-bitf')] as HTMLElement[];
  let W = 1280, H = 720;
  const proj = (v: THREE.Vector3) => { const p = v.clone().project(cam); return [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H, p.z] as const; };
  const place = (e: HTMLElement, v: THREE.Vector3, op: number) => {
    if (op <= 0.001) { e.style.opacity = '0'; return; }
    const [x, y, z] = proj(v); e.style.transform = `translate(${x}px, ${y}px)`; e.style.opacity = z < 1 ? String(op) : '0';
  };
  let subsOn = true;

  // ---- post
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, cam));
  const bokeh = new BokehPass(scene, cam, { focus: 16, aperture: 0.0004, maxblur: 0.006 }); composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(640, 360), 0.5, 0.4, 1.0); composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---- director camera
  function directorPose(t: number): Pose {
    let i = 0; while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++;
    const res = (k: (typeof CAM)[number]) => [k[0], k[1], k[2], k[3] === 'peg' ? P4.x : k[3], k[4] === 'peg' ? P4.y : k[4]] as number[];
    const a = res(CAM[i]), b = res(CAM[i + 1]), s = ease((t - a[0]) / Math.max(1e-6, b[0] - a[0]));
    const v = a.map((x, j) => lerp(x, b[j], s));
    const az = v[1] + 0.012 * Math.sin(t * 0.35), rad = v[2];
    return { pos: V(v[3] + Math.sin(az) * rad, v[4] + 0.03 * rad + 0.1, Math.cos(az) * rad), target: V(v[3], v[4], 0) };
  }

  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = V(1, 1, 1), S0 = V(0, 0, 0), HIDE = V(0, -50, 0);
  const setOp = (e: HTMLElement, op: number) => { e.style.opacity = String(op); };

  /** Update every object for timeline time t (pure function of t), then draw with the current camera. */
  const bU = bokeh.uniforms as Record<string, { value: number }>;
  /** Draw the scene as it stands (used by the live demo after the handoff). */
  function draw(focusOn: THREE.Vector3, aperture = 0.0005) {
    cam.updateMatrixWorld();
    bU.focus.value = cam.position.distanceTo(focusOn); bU.aperture.value = aperture;
    composer.render();
  }
  function render(t: number, focusOn?: THREE.Vector3) {
    cam.updateMatrixWorld();
    const dofTarget = focusOn ?? directorPose(t).target;
    // depth of field: focus on what the camera looks at; stronger in the peg close-up
    bU.focus.value = cam.position.distanceTo(dofTarget);
    bU.aperture.value = t >= K.freeze[0] + 1 && t < K.freeze[1] - 1 ? 0.004 : 0.0005;
    renderer.toneMappingExposure = 1.05 * ease(t / K.boardIn) * (1 - win(t, K.dip[0], K.dip[1], 0.45));

    // board configuration (one-row mode in block 3)
    for (let r = 1; r < N; r++) {
      const grow = t < K.oneSwitch ? 1 : t < K.rowsGrow ? 0 : ease((t - (K.rowsGrow + K.rowsGap * (r - 1))) / 0.3);
      for (let k = 0; k <= r; k++) pegs[r + ',' + k].scale.setScalar(Math.max(1e-4, grow));
    }
    const oneVis = t < K.oneSwitch ? 0 : t < K.binsOneOut ? 1 : 1 - ease((t - K.binsOneOut) / 0.4);
    binsOne.scale.y = Math.max(1e-4, oneVis); oneFloor.scale.x = Math.max(1e-4, oneVis);
    binsTen.scale.y = Math.max(1e-4, t < K.oneSwitch ? 1 : t < K.binsTenIn ? 0 : ease((t - K.binsTenIn) / 0.6));

    // peg flashes (block 7)
    for (const id in pegs) pegs[id].material.emissive.setHex(0x000000);
    BITS.forEach((b, r) => {
      const arr = K.bitsStart + r * K.bitsGap + K.bitsDur, f = t >= arr && t < K.machine[1] - 0.4 ? 0.35 + 0.65 * Math.exp(-(t - arr) * 3) : 0;
      if (f > 0) pegs[r + ',' + KS[r]].material.emissive.set(new THREE.Color(b ? ORANGE : COOL).multiplyScalar(f * 1.4));
    });

    // main ball
    let bp: THREE.Vector3 | null = null, bvis = 0;
    if (t < K.introStart - 0.6) { bp = P26(T1.u(t)); bvis = 1; }
    else if (t >= K.freeze[0] && t < K.freeze[1]) { bp = P26(5); bvis = win(t, K.freeze[0], K.freeze[1], 0.6); }
    else if (t >= K.drop8a - 0.4 && t < K.ghostOut) {
      bvis = clamp((t - (K.drop8a - 0.4)) / 0.4);
      if (t < K.rewind[0]) bp = P26(T8a.u(t));
      else if (t < K.rewind[1]) bp = P26((N + 1) * (1 - ease((t - K.rewind[0]) / (K.rewind[1] - K.rewind[0]))));
      else bp = P26(T8b.u(t));
    } else if (t >= K.b9) {
      // proof drop, then the QTE handoff: the landed ball fades and a fresh ball waits at the top for the demo
      const h = K.handoff[0];
      if (t < h + 1.0) { bvis = clamp((t - (K.b9 + 0.2)) / 0.5) * (1 - clamp((t - (h + 0.5)) / 0.5)); bp = P26(T9.u(t)); }
      else { bvis = clamp((t - (h + 1.0)) / 0.6); bp = P26(0); }
    }
    if (bp) ball.position.copy(bp);
    ballMat.opacity = bvis; ball.visible = bvis > 0.01;
    ballGlow.position.copy(ball.position).add(V(0, 0, 0.5));
    ballGlow.intensity = (t >= K.freeze[0] && t < K.freeze[1] ? 1.2 : 0.6) * bvis;

    // dashed paths
    const pd1 = clamp((t - K.path1[0]) / (K.path1[1] - K.path1[0])), pd9 = clamp((t - K.path9[0]) / (K.path9[1] - K.path9[0]));
    if (t < K.introStart - 0.6) { orangeDash.show(pd1); orangeDash.mat.opacity = t < T1.land ? 1 : 1 - 0.6 * clamp((t - T1.land) / 1.5); }
    else if (t >= K.b9) { orangeDash.show(pd9); orangeDash.mat.opacity = (t < T9.land ? 1 : 1 - 0.5 * clamp((t - T9.land) / 1.5)) * (1 - clamp((t - K.handoff[0]) / 0.6)); }
    else orangeDash.show(0);
    if (t >= K.drop8a && t < K.ghostOut) { ghostDash.showU(t < K.rewind[0] ? T8a.u(t) : N + 1); ghostDash.mat.opacity = 0.55 * clamp((K.ghostOut - t) / 0.5); } else ghostDash.show(0);

    // target-bin glow
    let g = 0, land = Infinity;
    if (t < K.introStart) { g = clamp((t - K.glow1) / 0.5) * clamp((K.introStart - t) / 0.6); land = T1.land; }
    else if (t >= K.b9) { g = clamp((t - K.glow9) / 0.5) * clamp((K.handoff[0] + 0.6 - t) / 0.6); land = T9.land; }
    const pulse = t > land ? 1 + 1.2 * Math.exp(-(t - land) * 2.5) : 1;
    glowMat.opacity = 0.22 * g * pulse; binLight.intensity = 6 * g * pulse;

    // instanced ball sets
    INTRO.forEach((o, i) => { const vis = t >= o.tm.contact(0) - 0.4 && t < K.oneSwitch; M4.compose(vis ? o.path(o.tm.u(t)) : HIDE, Q, vis ? S1 : S0); introBalls.setMatrixAt(i, M4); });
    introBalls.instanceMatrix.needsUpdate = true; introBalls.visible = t > K.introStart - 0.2 && t < K.oneSwitch;
    ONE.forEach((o, i) => {
      const vis = t >= o.tm.contact(0) - 0.4 && t < K.binsOneOut + 0.4, sc = t < K.binsOneOut ? 1 : 1 - ease((t - K.binsOneOut) / 0.4);
      M4.compose(vis ? o.path(o.tm.u(t)) : HIDE, Q, vis ? S1.clone().multiplyScalar(Math.max(1e-4, sc)) : S0); oneBalls.setMatrixAt(i, M4);
    });
    oneBalls.instanceMatrix.needsUpdate = true; oneBalls.visible = t > K.oneStart - 0.5 && t < K.binsOneOut + 0.5;
    const massOn = t >= K.massStart && t < K.massOut + 1.4;
    if (massOn) {
      massBalls.forEach((b, i) => { const vis = t >= b.tm.contact(0) - 0.3; M4.compose(vis ? b.path(b.tm.u(t)) : HIDE, Q, vis ? S1 : S0); mass.setMatrixAt(i, M4); });
      mass.instanceMatrix.needsUpdate = true;
    }
    mass.visible = massOn;
    massMat.opacity = t < K.routes - 0.4 ? 1 : t < K.massOut ? lerp(1, 0.35, ease((t - (K.routes - 0.4)) / 0.8)) : 0.35 * (1 - ease((t - K.massOut) / 1.2));
    curveMat.opacity = 0.95 * win(t, K.curve[0], K.curve[1], 0.8);

    for (const r of [...routes, edgeRoute]) {
      const prog = clamp((t - r.t0) / 0.9);
      r.m.visible = t >= r.t0 && t < K.routesOut + 0.6;
      r.geo.setDrawRange(0, Math.floor(((r.geo.index?.count ?? 0) * prog) / 3) * 3);
      r.mat.opacity = r.op * clamp((K.routesOut - t) / 0.6 + 1);
    }

    // machine + bit flights
    machine.visible = t >= K.machine[0] && t < K.machine[1];
    machine.scale.setScalar(Math.max(1e-4, 1.25 * ease((t - K.machine[0]) / 0.6) * (1 - ease((t - (K.machine[1] - 0.6)) / 0.6))));
    ring.rotation.z = t >= K.whirr[0] ? (t - K.whirr[0]) * 3.2 : 0;
    BITS.forEach((_, r) => {
      const s = (t - (K.bitsStart + r * K.bitsGap)) / K.bitsDur, on = s >= 0 && s <= 1 && t < K.machine[1];
      bitCubes[r].visible = on;
      if (on) { const p = flightPos(r, ease(s)); bitCubes[r].position.copy(p); bitCubes[r].rotation.set(t * 3, t * 2, 0); place(bitFly[r], p.clone().add(V(0, 0.32, 0)), 1); }
      else bitFly[r].style.opacity = '0';
    });

    // HTML overlays
    setOp(el.eyebrow, clamp((t - 0.6) / 0.6) * (1 - win(t, K.dip[0], K.dip[1], 0.45)));
    setOp(el.seed, Math.max(clamp((t - K.seedIn) / 0.5) * clamp((K.introStart - 0.4 - t) / 0.5), win(t, K.yr - 0.2, K.machine[1] - 0.6, 0.5), win(t, K.drop8a - 0.2, K.ghostOut - 0.2, 0.4), clamp((t - (K.b9 + 0.2)) / 0.4)));
    setOp(el.bits, Math.max(clamp((t - K.path1[0]) / 0.4) * clamp((K.introStart - 0.4 - t) / 0.5), win(t, K.bitsStart, K.machine[1] - 0.6, 0.4), win(t, K.drop8a - 0.2, K.ghostOut - 0.2, 0.4), clamp((t - K.path9[0]) / 0.4)));
    bitSpans.forEach((s, r) => {
      let c = '#394050';
      if (t < K.introStart) c = t >= T1.contact(r) ? '#ffffff' : pd1 * N > r ? '#f0883e' : '#394050';
      else if (t < K.drop8a - 0.4) c = t >= K.bitsStart + r * K.bitsGap + K.bitsDur ? (BITS[r] ? '#f0883e' : '#9fc0ff') : '#394050';
      else if (t < K.b9) c = (t < K.rewind[0] && t >= T8a.contact(r)) || (t >= K.rewind[1] && t >= T8b.contact(r)) ? '#ffffff' : '#f0883e';
      else c = t >= K.handoff[0] + 1.0 ? '#f0883e' : t >= T9.contact(r) ? '#ffffff' : pd9 * N > r ? '#f0883e' : '#394050';
      s.style.color = c;
    });
    const L = ONE.filter(o => t >= o.tm.land && !o.b).length, R = ONE.filter(o => t >= o.tm.land && o.b).length;
    const countsHtml = `LEFT ${L} · RIGHT ${R}<small>one peg · two bins</small>`;
    if (el.counts.innerHTML !== countsHtml) el.counts.innerHTML = countsHtml;
    setOp(el.counts, win(t, K.counts[0], K.counts[1], 0.4));
    let term = '', termOp = 0;
    if (t >= K.term4[0] - 0.4 && t < K.term4[1] + 0.4) { term = '<b>Binomial distribution</b><br>With many rows it looks like a bell (normal) curve.'; termOp = win(t, K.term4[0], K.term4[1], 0.4); }
    else if (t >= K.routes - 0.4 && t < K.routesOut + 0.4) { term = '<b>Routes into a bin = “n choose k”</b><br>10 rows, middle bin: 252 routes.<br>Edge bin: 1 route.'; termOp = win(t, K.routes, K.routesOut, 0.4); }
    else if (t >= K.simplify[0] - 0.4 && t < K.simplify[1] + 0.4) { term = '<b>Simplification:</b> we mean the program itself, not the hardware it runs on.'; termOp = win(t, K.simplify[0], K.simplify[1], 0.4); }
    if (el.term.innerHTML !== term) el.term.innerHTML = term;
    setOp(el.term, termOp);
    setOp(el.ph, win(t, K.phIn[0], K.phIn[1], 0.5));
    place(el.l252, V(binX(7.0), floorY + 1.3, 0.6), win(t, K.l252, K.routesOut, 0.4));
    place(el.l1, V(binX(0) - 0.9, floorY + 1.0, 0.6), win(t, K.l1, K.routesOut, 0.4));
    place(el.lcurve, V(binX(8.2), floorY + 1.4, 0.5), curveMat.opacity * 0.9);
    place(el.mlabel, V(MX, MY - 1.2, 0.7), machine.visible ? win(t, K.machine[0] + 0.8, K.machine[1] - 0.6, 0.4) : 0);
    const yrS = clamp((t - K.yr) / 0.8);
    place(el.yr, V(MX, MY + 2.4 - 1.7 * ease(yrS), 0.5), t < K.yr ? 0 : t < K.yr + 0.8 ? 1 : clamp(1 - (t - K.yr - 0.8) / 0.25));
    setOp(el.rew, win(t, K.rewind[0], K.rewind[1], 0.15)); setOp(el.tint, win(t, K.rewind[0], K.rewind[1], 0.2));
    setOp(el.vig, win(t, K.freeze[0], K.freeze[1] - 0.2, 0.8) * 0.9 + win(t, K.glow9 + 0.4, K.drop9 + 0.2, 0.3) * 0.5);
    const cur = subsOn ? SUBS.find(([a, b]) => t >= a - 0.3 && t <= b + 0.3) : undefined;
    if (cur) { if (el.sub.textContent !== cur[2]) el.sub.textContent = cur[2]; setOp(el.sub, win(t, cur[0], cur[1], 0.25)); } else setOp(el.sub, 0);

    composer.render();
  }

  function resize(w: number, h: number) {
    W = w; H = h; renderer.setSize(w, h, false); composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    overlay.style.fontSize = (16 * Math.min(w / 1280, h / 720)) + 'px';
  }

  // ---- sound cues for the audio engine
  const ev: SoundEvent[] = [];
  const pathBlips = (t0: number, d: number) => { for (let r = 0; r < N; r++) ev.push({ t: t0 + (d * r) / N, type: BITS[r] ? 'blip1' : 'blip0' }); ev.push({ t: t0, type: 'riser', d }); };
  pathBlips(K.path1[0], K.path1[1] - K.path1[0]); ev.push({ t: K.glow1, type: 'ding2' });
  for (let r = 0; r < N; r++) ev.push({ t: T1.contact(r), type: 'tock', i: r });
  ev.push({ t: T1.land, type: 'clack' }, { t: T1.land + 0.02, type: 'ding' });
  INTRO.forEach(o => { for (let r = 0; r < N; r++) ev.push({ t: o.tm.contact(r), type: 'tock', i: r, g: 0.7 }); ev.push({ t: o.tm.land, type: 'clack', g: 0.7 }); });
  ev.push({ t: K.dip[0] + 0.3, type: 'whoosh' });
  ONE.forEach(o => ev.push({ t: o.tm.contact(0), type: 'tock', i: 0 }, { t: o.tm.land, type: 'clack', g: 0.7 }));
  for (let r = 1; r < N; r++) ev.push({ t: K.rowsGrow + K.rowsGap * (r - 1), type: 'pop', i: r });
  massBalls.forEach((b, i) => { for (let r = i % 2; r < N; r += 2) ev.push({ t: b.tm.contact(r), type: 'tick' }); ev.push({ t: b.tm.land, type: 'tick', g: 1.4 }); });
  routes.forEach((r, i) => ev.push({ t: r.t0, type: 'chime', f: 1046.5 * (1 + 0.02 * (i % 5)) }));
  ev.push({ t: edgeRoute.t0, type: 'chime', f: 784, g: 1.6 });
  ev.push({ t: K.scratch, type: 'scratch' });
  ev.push({ t: K.machine[0] + 0.1, type: 'whoosh' }, { t: K.yr + 0.8, type: 'thunk' }, { t: K.whirr[0], type: 'whirr', d: K.whirr[1] - K.whirr[0] });
  BITS.forEach((b, r) => { ev.push({ t: K.bitsStart + r * K.bitsGap, type: b ? 'blip1' : 'blip0', g: 1.4 }); ev.push({ t: K.bitsStart + r * K.bitsGap + K.bitsDur, type: 'tock', i: r }); });
  for (let r = 0; r < N; r++) ev.push({ t: T8a.contact(r), type: 'tock', i: r }, { t: T8b.contact(r), type: 'tock', i: r });
  ev.push({ t: T8a.land, type: 'clack' }, { t: T8b.land, type: 'clack' }, { t: K.rewind[0], type: 'rewind', d: K.rewind[1] - K.rewind[0] });
  pathBlips(K.path9[0], K.path9[1] - K.path9[0]); ev.push({ t: K.glow9, type: 'ding2' });
  for (let r = 0; r < N; r++) ev.push({ t: T9.contact(r), type: 'tock', i: r });
  ev.push({ t: T9.land, type: 'clack', g: 1.5 }, { t: T9.land + 0.02, type: 'ding', g: 1.5 });
  ev.push({ t: K.handoff[0] + 1.0, type: 'whoosh' });
  for (let t = TENSION[0][0]; t < TENSION[0][1]; t += 1.2) ev.push({ t, type: 'beat' });
  ev.sort((a, b) => a.t - b.t);

  /** Handoff progress 0..1 (0 before K.handoff[0], 1 at END). The live demo fades its controls in with this. */
  const handoff = (t: number) => clamp((t - K.handoff[0]) / (END - K.handoff[0]));

  return {
    renderer, scene, camera: cam, render, draw, resize, directorPose, handoff, hud: { seed: el.seed, bits: el.bits, sub: el.sub, overlay }, materials: M, cabinet, board10, pegGeometry: PEG_GEO, geo: GEO,
    /** Objects the live demo reuses (same board, same ball, same generator). */
    parts: { ball, pegs, binsTen, glow, glowMat, binLight, orangeDash, ghostDash, P26, LAND },
    events: ev, music: MUSIC_ENV, tension: TENSION,
    setSubtitles(on: boolean) { subsOn = on; },
    meta: { bits: BITS, bin: BIN, oneSeed: String(oneSeed), oneBits, binCount, landings: { T1: T1.land, T9: T9.land } },
    dispose() { renderer.dispose(); pmrem.dispose(); overlay.innerHTML = ''; },
  };
}
export type CutsceneScene = ReturnType<typeof createScene>;
