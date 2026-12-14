// @ts-nocheck
// Checkpoint 3 real-time cutscene engine (three.js). Port of the offline renderer in
// video/cp3/src/scene.js: same timeline, same recorded simulated run, same look.
// The director camera plays by default; when the viewer grabs the view (orbit/zoom/pan,
// mouse or touch) it goes free until "Back to director view". Objects are not interactive.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildTimeline, wrap2 } from './timeline';
import { makeMaterials, opticalTable, postStack, photonSource, beamSplitterMount, spcm, counterUnit, iris, cableBetween } from './models';
import OUT from './outcomes.json';

export function createEngine(root, stage) {
const W = 1280, H = 720, ORANGE = 0xf0883e, BLUE = 0x5b8def;
const TL = buildTimeline();
const B = id => TL.blocks.find(b => b.id === id);
const cueStart = (blk, i) => B(blk).cues[i].start;
const _q = {}; const $ = id => _q[id] || (_q[id] = root.querySelector('#' + id));
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const win = (t, a, b, f = 0.4) => Math.min(sstep((t - a) / f), sstep((b - t) / f));
const lerp = (a, b, x) => a + (b - a) * x;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const S = { free: false, blend: 1, dt: 0, fromPos: new THREE.Vector3(), fromQuat: new THREE.Quaternion(), lastWob: -1, subsOn: true, showHonest: false, showNext: false };

// ---------------- renderer / scene ----------------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.domElement.style.width = W + 'px'; renderer.domElement.style.height = H + 'px';
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.prepend(renderer.domElement); renderer.domElement.style.touchAction = 'none';
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0d12);
scene.fog = new THREE.Fog(0x0b0d12, 16, 34);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;
const cam = new THREE.PerspectiveCamera(42, W / H, 0.05, 100);

const amb = new THREE.HemisphereLight(0x8fa3c0, 0x0b0d12, 0.35); scene.add(amb);
const key = new THREE.DirectionalLight(0xfff4e8, 1.3); key.position.set(-5, 11, 7); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key);
const rim = new THREE.DirectionalLight(0x8fb0ff, 0.5); rim.position.set(6, 5, -8); scene.add(rim);
const warm = new THREE.PointLight(ORANGE, 0, 9, 1.6); warm.position.set(0, 1.6, 0); scene.add(warm);

// ---------------- bench (realistic models, see models.ts) ----------------
const Y = 1.0, SRC = V(-5.4, Y, 0), SRC_OUT = V(-4.35, Y, 0), BS = V(0, Y, 0);
const D0P = V(5.3, Y, 0), D1P = V(0, Y, -5.3), D0F = V(4.7, Y, 0), D1F = V(0, Y, -4.7);
const bench = new THREE.Group(); scene.add(bench);
const M = makeMaterials();
bench.add(opticalTable(M));
function stand(x, z, h, rotY = 0) { const p = postStack(M, h); p.position.set(x, 0, z); p.rotation.y = rotY; bench.add(p); return p; }
// source
const source = photonSource(M, ORANGE); source.g.position.set(SRC_OUT.x - 1.135, Y, 0); bench.add(source.g);
const srcGlowMat = source.glowMat;
stand(source.g.position.x - 0.5, 0, Y - 0.39); stand(source.g.position.x + 0.5, 0, Y - 0.39);
// iris on the input beam
const ir = iris(M); ir.position.set(-2.3, Y, 0); bench.add(ir); stand(-2.3, 0, Y - 0.25, Math.PI / 2);
// beam splitter
const bsm = beamSplitterMount(M, 0.9); bsm.g.position.copy(BS); bench.add(bsm.g); stand(0, 0, Y - 0.645, Math.PI / 4);
// detectors + counters + cables
function detector(front, rotY, counterPos) {
  const d = spcm(M, ORANGE); d.g.position.copy(front); d.g.rotation.y = rotY; bench.add(d.g);
  const bodyC = V(0.95, 0, 0).applyAxisAngle(V(0, 1, 0), rotY).add(front); stand(bodyC.x, bodyC.z, Y - 0.31, rotY);
  const cu = counterUnit(M); cu.g.position.copy(counterPos); cu.g.scale.setScalar(1.35); bench.add(cu.g);
  d.g.updateMatrixWorld(true); cu.g.updateMatrixWorld(true);
  bench.add(cableBetween(M, d.g.localToWorld(d.bncLocal.clone()), cu.g.localToWorld(cu.bncLocal.clone()), 0.5));
  return { g: d.g, sensorMat: d.sensorMat, flash: d.flash, cv: cu.cv, tex: cu.tex, disp: cu.screen, last: null };
}
const DET = [detector(D0F, 0, V(5.6, 0, 2.3)), detector(D1F, Math.PI / 2, V(-2.4, 0, -4.9))];
// shadows: everything opaque on the bench casts/receives
bench.traverse(o => { if (o.isMesh) { const tr = o.material && o.material.transparent; o.castShadow = !tr; o.receiveShadow = true; } });
function drawDisplay(d, name, n, hot, vis) {
  const k = `${n}|${hot.toFixed(2)}|${vis.toFixed(2)}`; if (d.last === k) return; d.last = k;
  const c = d.cv.getContext('2d'); c.clearRect(0, 0, 320, 150);
  c.globalAlpha = vis; c.fillStyle = 'rgba(11,13,18,0.92)'; c.strokeStyle = hot > 0.02 ? `rgba(240,136,62,${0.4 + 0.6 * hot})` : '#2f3746'; c.lineWidth = 4;
  c.beginPath(); c.roundRect(4, 4, 312, 142, 16); c.fill(); c.stroke();
  c.fillStyle = '#c9d1dc'; c.font = '600 36px ui-monospace, "DejaVu Sans Mono", Menlo, monospace'; c.fillText(name, 22, 48);
  c.fillStyle = hot > 0.02 ? `rgb(${230 + 10 * hot},${233 - 60 * hot},${239 - 150 * hot})` : '#e6e9ef'; c.font = '700 70px ui-monospace, "DejaVu Sans Mono", Menlo, monospace'; c.textAlign = 'right'; c.fillText(String(n), 296, 124); c.textAlign = 'left';
  d.tex.needsUpdate = true; d.disp.material.opacity = 1;
}

// ---------------- beams ----------------
function rod(a, b, r, mat) { const d = b.clone().sub(a); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 12, 1, true), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); scene.add(m); return m; }
const railMat = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
const rails = [rod(SRC_OUT, BS, 0.022, railMat[0]), rod(BS, D0F, 0.022, railMat[1]), rod(BS, D1F, 0.022, railMat[2])];
const laserMat = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
const laser = [rod(SRC_OUT, BS, 0.06, laserMat[0]), rod(BS, D0F, 0.042, laserMat[1]), rod(BS, D1F, 0.042, laserMat[2])];

// glow sprite texture
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,214,170,0.85)'); gr.addColorStop(0.45, 'rgba(240,136,62,0.25)'); gr.addColorStop(1, 'rgba(240,136,62,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
function makeGlow(scale) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); s.scale.setScalar(scale); scene.add(s); return s; }
// photon pool: core + two ghosts each
const POOL = Array.from({ length: 10 }, () => ({ core: makeGlow(0.75), g0: makeGlow(0.6), g1: makeGlow(0.6), tr: [makeGlow(0.45), makeGlow(0.35), makeGlow(0.25)] }));
// stream (points)
const NS = 1600; const sGeo = new THREE.BufferGeometry(); const sPos = new Float32Array(NS * 3), sCol = new Float32Array(NS * 3);
sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
const stream = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 0.38, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(stream);

// ---------------- qubit sphere (shared look D6) + measurement ring (D7) ----------------
const QP = V(0, 2.65, 0);
const qubit = new THREE.Group(); qubit.position.copy(QP); scene.add(qubit);
const qGlass = new THREE.Mesh(new THREE.SphereGeometry(0.52, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0xdce8ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, clearcoat: 1, depthWrite: false }));
const qRim = new THREE.Mesh(new THREE.SphereGeometry(0.535, 48, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0 } },
  vertexShader: 'varying vec3 n; varying vec3 v; void main(){ n=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); v=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
  fragmentShader: 'uniform float o; varying vec3 n; varying vec3 v; void main(){ float f=pow(1.-abs(dot(n,v)),2.5); gl_FragColor=vec4(vec3(0.75,0.85,1.)*f*o,1.); }' }));
const NC = 260; const cGeo = new THREE.BufferGeometry(); const cBase = new Float32Array(NC * 4); const cPos = new Float32Array(NC * 3); const cColA = new Float32Array(NC * 3);
for (let i = 0; i < NC; i++) { const r = 0.42 * Math.cbrt((i * 0.6180339887) % 1); const th = (i * 2.399963) % (2 * Math.PI), ph = Math.acos(1 - 2 * ((i * 0.7548776662) % 1)); cBase.set([r, th, ph, (i * 0.5698) % 1], i * 4); const c = i % 2 ? [0.94, 0.53, 0.24] : [0.36, 0.55, 0.94]; cColA.set(c, i * 3); }
cGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3)); cGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NC * 3), 3));
const cloud = new THREE.Points(cGeo, new THREE.PointsMaterial({ size: 0.16, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
const digitTex = ['0', '1'].map(ch => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = '700 92px ui-monospace, "DejaVu Sans Mono", Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; });
const qCore = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 24), new THREE.MeshStandardMaterial({ color: 0x1a1208, emissive: ORANGE, emissiveIntensity: 1.3, transparent: true, opacity: 0 }));
const qDigit = new THREE.Sprite(new THREE.SpriteMaterial({ map: digitTex[0], transparent: true, opacity: 0, depthTest: false, color: 0x0b0d12 })); qDigit.scale.setScalar(0.42);
qubit.add(qGlass, qRim, cloud, qCore, qDigit);
const ringMat = new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const rings = [new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64), ringMat.clone()), new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64), ringMat.clone())]; rings.forEach(r => scene.add(r));

// ---------------- shop window (B2, illustration) ----------------
const shop = new THREE.Group(); shop.position.set(0, 0, 40); scene.add(shop);
{
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.9 })); ground.rotation.x = -Math.PI / 2; shop.add(ground);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4, 9), new THREE.MeshStandardMaterial({ color: 0x232833, roughness: 0.8 })); wall.position.set(0, 2, 0); shop.add(wall);
  const hole = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.4, 3.6), new THREE.MeshBasicMaterial({ color: 0x000000 })); hole.position.set(0, 1.6, 0); hole.visible = false; shop.add(hole);
  // room interior (warm) behind the glass
  const room = new THREE.Mesh(new THREE.BoxGeometry(4, 3.2, 8.6), new THREE.MeshStandardMaterial({ color: 0x3a2a1c, side: THREE.BackSide, roughness: 0.9, emissive: 0x2a1a0c, emissiveIntensity: 0.5 })); room.position.set(2.2, 1.6, 0); shop.add(room);
  const lamp = new THREE.PointLight(0xffb070, 6, 8, 1.5); lamp.position.set(2.4, 2.8, 0); shop.add(lamp);
  const street = new THREE.PointLight(0x9fb8ff, 5, 10, 1.5); street.position.set(-3.5, 3.6, 1.5); shop.add(street);
  const frameM = new THREE.MeshStandardMaterial({ color: 0x0f1115, metalness: 0.6, roughness: 0.4 });
  [[0, 0.38, 0, 0.12, 0.1, 3.8], [0, 2.82, 0, 0.12, 0.1, 3.8], [0, 1.6, -1.85, 0.12, 2.5, 0.1], [0, 1.6, 1.85, 0.12, 2.5, 0.1]].forEach(([x, y, z, a, b, c]) => { const f = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), frameM); f.position.set(x - 0.22, y, z); shop.add(f); });
  // cut the wall: rebuild as 4 pieces around a window opening
  wall.visible = false;
  [[2, 0.2, 9, 0.4], [2, 3.4, 9, 1.2], [2, 1.6, 2.7, 2.4, -3.15], [2, 1.6, 2.7, 2.4, 3.15]].forEach(([_, y, d, h, z = 0]) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, h, d), wall.material); p.position.set(-0.2, y, z); shop.add(p); });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.4), new THREE.MeshPhysicalMaterial({ color: 0xcfe0ff, metalness: 0.2, roughness: 0.02, transparent: true, opacity: 0.22, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
  glass.rotation.y = Math.PI / 2; glass.position.set(-0.22, 1.6, 0); shop.add(glass);
  // people (simple figures)
  const person = (col, x, z, ry) => { const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 }); const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.9, 8, 16), m); b.position.y = 0.85; const h = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), m); h.position.y = 1.65; g.add(b, h); g.position.set(x, 0, z); g.rotation.y = ry; shop.add(g); return g; };
  person(0x6f7f99, -1.6, 0.5, 0); person(0xc08a5a, 1.7, -0.7, 0);
  // reflection: faint mirrored ghost of the outside person, seen "behind" the glass
  const ghostM = new THREE.MeshBasicMaterial({ color: 0x9fb4d8, transparent: true, opacity: 0.18, depthWrite: false });
  const gb = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.9, 8, 16), ghostM); gb.position.set(1.16, 0.85, 0.5); const gh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), ghostM); gh.position.set(1.16, 1.65, 0.5); shop.add(gb, gh);
}
const EYE = V(-1.6, 1.65, 40.5), HIT = V(-0.22, 1.6, 40.1), IN_EYE = V(1.7, 1.65, 39.3);
const shopRayMat = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
const shopRays = [rod(EYE, HIT, 0.03, shopRayMat[0]), rod(HIT, V(-1.6, 1.62, 39.7), 0.03, shopRayMat[1]), rod(HIT, IN_EYE, 0.03, shopRayMat[2])];
const shopDot = makeGlow(0.5);

// ---------------- labels (HTML pinned to 3D) ----------------
const LBL = [];
function label(text, sub, pos) { const d = document.createElement('div'); d.className = 'lbl'; d.innerHTML = text + (sub ? `<em>${sub}</em>` : ''); $('labels').appendChild(d); const l = { d, pos }; LBL.push(l); return l; }
const L = {
  src: label('PHOTON SOURCE', 'one photon at a time', V(-5.4, 1.75, 0)),
  bs: label('BEAM SPLITTER', 'half-silvered mirror', V(0, 1.8, 0.3)),
  d0: label('D0 · BIT 0', 'straight through', V(5.65, 2.0, 0)),
  d1: label('D1 · BIT 1', 'reflected', V(0, 2.0, -5.65)),
  refl: label('REFLECTED', 'your reflection', V(-1.0, 2.05, 40)),
  trans: label('TRANSMITTED', 'they see you', V(0.9, 2.05, 39.4)),
  qb: label('THE PHOTON\'S STATE', 'cloudy = undecided', V(0, 3.15, 0)),
};
const proj = new THREE.Vector3();
function placeLabels() { for (const l of LBL) { proj.copy(l.pos).project(cam); const x = (proj.x + 1) / 2 * W, y = (1 - proj.y) / 2 * H; l.d.style.left = x + 'px'; l.d.style.top = y + 'px';
  const ok = proj.z < 1 && x > 90 && x < W - 90 && y > 110 && y < H - 110; if (!ok) l.d.style.opacity = 0; } }

// ---------------- post ----------------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.7, 0.5, 0.82); composer.addPass(bloom);
composer.addPass(new OutputPass());
// zoom bubble (D4)
const bubbleRT = new THREE.WebGLRenderTarget(512, 512, { samples: 4 }); bubbleRT.texture.colorSpace = THREE.SRGBColorSpace;
const bubbleCam = new THREE.PerspectiveCamera(30, 1, 0.05, 50); bubbleCam.position.set(1.25, Y + 0.75, 1.55); bubbleCam.lookAt(0, Y, 0);
const ortho = new THREE.OrthographicCamera(0, W, H, 0, -1, 1); const over = new THREE.Scene();
const bubble = new THREE.Mesh(new THREE.CircleGeometry(150, 64), new THREE.MeshBasicMaterial({ map: bubbleRT.texture, transparent: true, opacity: 0, toneMapped: false })); over.add(bubble);
const bubbleRing = new THREE.Mesh(new THREE.RingGeometry(150, 155, 64), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0 })); over.add(bubbleRing);
const bubbleLineG = new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(1, 1, 0)]);
const bubbleLine = new THREE.Line(bubbleLineG, new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0 })); over.add(bubbleLine);
const BUB = V(1010, 720 - 290, 0); bubble.position.copy(BUB); bubbleRing.position.copy(BUB);

// ---------------- photon events ----------------
// Each event: fire time, outcome, progress function s(t) in [0,2] (0..1 source->mirror, 1..2 mirror->detector), epoch for counters.
const EV = [];
function linear(fire, dA, dB) { return t => t < fire ? -1 : t < fire + dA ? (t - fire) / dA : 1 + Math.min(1, (t - fire - dA) / dB); }
function addPhoton(fire, outcome, epoch, dA = 0.55, dB = 0.55, opts = {}) { const s = opts.s || linear(fire, dA, dB); EV.push({ fire, outcome, epoch, s, detect: opts.detect ?? fire + dA + dB, slow: !!opts.slow, stream: !!opts.stream, bubble: !!opts.bubble }); }

const b1 = B(1), b2 = B(2), b3 = B(3), b4 = B(4), b5 = B(5), b6 = B(6), b7 = B(7);
// Hook money shot
const HOOK_END = 3.1, REW_END = 4.0;
OUT.hook.forEach((o, i) => addPhoton(0.15 + i * 0.36, o, 'hook', 0.45, 0.5));
// B3 photons: from the dimmed laser, a few single photons; one slow one for the zoom bubble
let si = 0;
const b3first = cueStart(3, 1);
[0, 1.6, 3.4].forEach(dt => addPhoton(b3first + dt, OUT.single[si++], 'single'));
{ const f = cueStart(3, 2) - 0.6; const dA = 2.2, dB = 1.4; addPhoton(f, OUT.single[si++], 'single', dA, dB, { bubble: true, s: t => t < f ? -1 : t < f + dA ? sstep((t - f) / dA) : 1 + Math.min(1, (t - f - dA) / dB) }); }
for (let t = cueStart(3, 3) - 0.4; t < b4.end - 1.2; t += 1.15) addPhoton(t, OUT.single[si++ % OUT.single.length], 'single');
// B5/B6 the slow photon (superposition held, measured in the beat)
const SLOW_FIRE = b5.start + 0.8, SLOW_BS = SLOW_FIRE + 2.4, SLOW_HOLD = 0.42, SLOW_DET = b6.start + 2.2;
addPhoton(SLOW_FIRE, OUT.slow[0], 'single', 0, 0, { slow: true, detect: SLOW_DET, s: t => {
  if (t < SLOW_FIRE) return -1; if (t < SLOW_BS) return sstep((t - SLOW_FIRE) / 2.4);
  const holdStart = SLOW_BS + 2.2; if (t < holdStart) return 1 + SLOW_HOLD * sstep((t - SLOW_BS) / 2.2);
  if (t < b6.start + 0.2) return 1 + SLOW_HOLD + 0.03 * Math.sin((t - holdStart) * 0.6);
  return 1 + lerp(SLOW_HOLD + 0.03 * Math.sin((b6.start + 0.2 - holdStart) * 0.6), 1, sstep((t - b6.start - 0.2) / 2.0)); } });
// B7 run of 1,000
// After the cutscene: LIVE mode. Same scene, same camera pose, counters reset; photons are drawn
// fresh with crypto.getRandomValues at fire time (nothing pre-recorded). Live time continues after TL.end.
const RUN_START = b7.start + 0.6; // counters reset here (start of the handoff)
const RUN_DONE = TL.end;
const LIVE = { on: false, t0: 0, fired: 0 };
function cryptoBits(n) { const out = new Uint8Array(n); for (let s0 = 0; s0 < n; s0 += 65536) { const m = Math.min(65536, n - s0); const u = new Uint8Array(m); crypto.getRandomValues(u); for (let i = 0; i < m; i++) out[s0 + i] = u[i] & 1; } return out; }
function liveFire(n, now) { n = Math.max(1, Math.min(10000, Math.floor(n))); const bits = cryptoBits(n); const single = Math.min(n, 10); const span = n > single ? Math.min(8, 1.5 + (n - single) / 150) : 0;
  let start = Math.max(now + 0.1, LIVE.lastFire || 0);
  for (let i = 0; i < n; i++) { const f = i < single ? start + i * 0.25 : start + single * 0.25 + (i - single) * (span / (n - single)); addPhoton(f, bits[i], 'live', 0.45, 0.45, { stream: i >= single }); LIVE.lastFire = f; }
  LIVE.fired += n; return LIVE.lastFire + 0.9; }
function epochAt(t) { return t < REW_END ? 'hook' : t < RUN_START ? 'single' : 'live'; }
function countsAt(t, epoch) { let c = [0, 0], bits = []; for (const e of EV) if (e.epoch === epoch && e.detect <= t) { c[e.outcome]++; bits.push(e.outcome); } return { c, bits }; }

// ---------------- camera keys ----------------
const P = {
  hero: [V(-8.2, 3.6, 8.4), V(0.4, 0.7, -1.6), 40], hero2: [V(-6.6, 4.2, 9.4), V(0.6, 0.7, -1.8), 40],
  wide: [V(7.5, 8.2, 8.5), V(0, 0.5, -1.8), 40], wide2: [V(8.8, 7.0, 7.0), V(0.2, 0.6, -1.6), 40],
  source: [V(-8.4, 2.6, 4.6), V(-3.4, 0.8, -0.2), 40], alongBeam: [V(-3.6, 1.9, 3.2), V(0.8, 0.7, -0.8), 42],
  mirror: [V(2.4, 2.3, 3.0), V(0, 1.1, -0.5), 40], qubit: [V(3.4, 3.2, 4.2), V(0, 1.5, -1.0), 40],
  dets: [V(6.6, 4.3, 4.6), V(1.6, 0.9, -2.0), 44], top: [V(2.6, 10.5, 5.8), V(1.4, 0.4, -1.8), 44],
  shop: [V(-6.2, 2.2, 44.8), V(0.2, 1.6, 40.0), 42], shop2: [V(-5.0, 2.6, 46.0), V(0.4, 1.5, 39.8), 42],
  away: [V(10, 15, 16), V(0, 0, -1.5), 40],
};
for (const k of Object.keys(P)) if (!k.startsWith('shop')) { P[k][0].y += 0.3; P[k][1].y += 0.3; } // beam height is 1.0
const KEYS = [
  [0, 'hero'], [HOOK_END, 'hero2'], [HOOK_END + 0.01, 'wide'], [b1.end - 3.5, 'wide2'], [b1.end - 0.01, 'wide2'],
  [b2.start, 'shop'], [cueStart(2, 2) - 0.6, 'shop2'], [cueStart(2, 2) - 0.59, 'source'], [b2.end, 'alongBeam'],
  [cueStart(3, 1) + 1.5, 'alongBeam'], [cueStart(3, 2) - 0.2, 'hero'], [b3.end, 'hero2'],
  [b4.start + 0.5, 'hero2'], [b4.end, 'wide'],
  [b5.start + 0.6, 'source'], [SLOW_BS, 'mirror'], [cueStart(5, 3), 'qubit'], [b5.end, 'qubit'],
  [b6.start + 0.2, 'qubit'], [SLOW_DET - 0.4, 'dets'], [b6.end, 'dets'],
  [b7.start + 0.3, 'dets'], [b7.end - 0.8, 'top'], [b7.end + 1, 'top'],
].map(([t, k]) => ({ t, p: P[k] }));
function camAt(t) {
  if (S.free) return;
  let i = 0; while (i < KEYS.length - 1 && KEYS[i + 1].t <= t) i++;
  const a = KEYS[i], b = KEYS[Math.min(i + 1, KEYS.length - 1)];
  const x = b.t > a.t ? sstep((t - a.t) / (b.t - a.t)) : 0;
  const pos = a.p[0].clone().lerp(b.p[0], x), look = a.p[1].clone().lerp(b.p[1], x);
  pos.x += 0.12 * Math.sin(t * 0.21); pos.y += 0.08 * Math.sin(t * 0.17 + 1); // slow breathing drift
  cam.position.copy(pos); cam.lookAt(look); cam.fov = lerp(a.p[2], b.p[2], x); cam.updateProjectionMatrix();
}

// ---------------- per-frame ----------------
const tmp = V(0, 0, 0);
function posOn(s, path) { if (s <= 1) return tmp.copy(SRC_OUT).lerp(BS, s).clone(); const u = s - 1; return BS.clone().lerp(path ? D1F : D0F, u); }
const PING = [], pings = []; // measurement signature moments (exported for audio)

function renderAt(T) {
  // hook rewind: map time backwards
  let t = T; const rewinding = T > HOOK_END && T < REW_END;
  if (rewinding) t = HOOK_END * (1 - (T - HOOK_END) / (REW_END - HOOK_END));
  const ep = rewinding ? 'hook' : epochAt(T);
  if (S.free) { controls.update(); } else { camAt(T); if (S.blend < 1) { S.blend = Math.min(1, S.blend + S.dt / 1.1); const k = sstep(S.blend); const dp = cam.position.clone(), dq = cam.quaternion.clone(); cam.position.copy(S.fromPos).lerp(dp, k); cam.quaternion.copy(S.fromQuat).slerp(dq, k); } }

  const inShop = T >= b2.start && T < cueStart(2, 2) - 0.6;
  shop.visible = inShop; bench.visible = !inShop; DET.forEach(d => d.disp.visible = !inShop);
  scene.fog.near = inShop ? 30 : 16; scene.fog.far = inShop ? 60 : 34;

  // ---- bench lighting by block
  const dark = T > REW_END && T < b1.end ? 0.45 : 1;
  key.intensity = (inShop ? 0.3 : 1.3) * dark ;
  amb.intensity = (inShop ? 0.15 : 0.35) * dark;
  srcGlowMat.opacity = 0.25 + 0.5 * (T > b3.start || T < HOOK_END ? 1 : 0);

  // ---- laser (B2 second half, dims through B3)
  const lOn = sstep((T - (cueStart(2, 2) - 0.2)) / 0.8) * (1 - sstep((T - (b3.start + 0.3)) / 3.5));
  laserMat[0].opacity = 0.9 * lOn; laserMat[1].opacity = 0.3 * lOn; laserMat[2].opacity = 0.3 * lOn;
  warm.intensity = 2.5 * lOn;

  // ---- rails glow (paths) : faint guide; in superposition both arms glow equally (D5)
  let railBase = 0.06 * (inShop ? 0 : 1);
  let armGlow = 0;
  // ---- photons
  const active = []; const counts = [0, 0]; let flashes = [0, 0];
  const showEp = ep;
  for (const e of EV) {
    if (e.epoch !== showEp) continue;
    if (e.detect <= t) { counts[e.outcome]++; const dt = t - e.detect; if (dt < 0.6) flashes[e.outcome] = Math.max(flashes[e.outcome], Math.exp(-dt * (e.stream ? 9 : 5)) * (e.stream ? 0.5 : 1)); }
    const s = e.s(t); if (s < 0) continue;
    if (e.detect <= t - 0.35) continue; // gone
    active.push({ e, s });
  }
  // stream points (B7 photons after the first 20)
  let np = 0;
  for (const { e, s } of active) {
    if (!e.stream) continue;
    const det = e.detect <= t;
    if (s <= 1) { if (np < NS) { const p = posOn(s, 0); sPos.set([p.x, p.y, p.z], np * 3); sCol.set([1, 0.8, 0.6], np * 3); np++; } }
    else if (!det) { for (const path of [0, 1]) if (np < NS) { const p = posOn(s, path); sPos.set([p.x, p.y, p.z], np * 3); sCol.set([0.45, 0.32, 0.2], np * 3); np++; } }
    if (s > 1 && !det) armGlow = Math.max(armGlow, 0.35);
  }
  sGeo.setDrawRange(0, np); sGeo.attributes.position.needsUpdate = true; sGeo.attributes.color.needsUpdate = true;
  // individual photons
  let k = 0; let bubbleOn = 0;
  for (const P_ of POOL) { P_.core.material.opacity = 0; P_.g0.material.opacity = 0; P_.g1.material.opacity = 0; P_.tr.forEach(x => x.material.opacity = 0); }
  for (const { e, s } of active) {
    if (e.stream || k >= POOL.length) continue; const P_ = POOL[k++];
    const det = e.detect <= t; const sinceDet = t - e.detect;
    if (s <= 1) {
      P_.core.position.copy(posOn(s, 0)); P_.core.material.opacity = 1; P_.core.scale.setScalar(e.slow ? 0.95 : 0.75);
      P_.tr.forEach((x, j) => { const ss = Math.max(0, s - 0.035 * (j + 1) * (e.slow ? 0.6 : 1)); x.position.copy(posOn(ss, 0)); x.material.opacity = 0.5 - j * 0.14; });
    } else {
      // amplitude on both arms: two half-bright ghosts. After the click: winner flashes into its detector, loser fades.
      const pulse = 0.85 + 0.15 * Math.sin(t * 9);
      for (const path of [0, 1]) {
        const g = path ? P_.g1 : P_.g0; g.position.copy(posOn(s, path));
        let o = 0.55 * pulse, sc = e.slow ? 0.85 : 0.6;
        if (det) { if (path === e.outcome) { o = Math.max(0, 1 - sinceDet / 0.3); sc *= 1 + sinceDet * 3; } else o = 0.55 * Math.max(0, 1 - sinceDet / 0.25); }
        g.material.opacity = o; g.scale.setScalar(sc);
      }
      if (!det) armGlow = Math.max(armGlow, e.slow ? 0.55 : 0.4);
    }
    if (e.bubble && s > 0.55 && s < 1.6) bubbleOn = 1;
  }
  railMat[0].opacity = railBase + (inShop ? 0 : 0.05);
  railMat[1].opacity = railBase + armGlow * 0.5; railMat[2].opacity = railBase + armGlow * 0.5;
  // detector flash + displays
  DET.forEach((d, i) => { d.sensorMat.emissiveIntensity = 0.05 + 3.5 * flashes[i]; d.flash.intensity = 6 * flashes[i]; });
  const dispVis = inShop ? 0 : (T < b1.end || T >= cueStart(3, 1) - 0.5 ? 1 : 0.0);
  DET.forEach((d, i) => { d.disp.visible = !inShop; drawDisplay(d, i ? 'D1' : 'D0', counts[i], flashes[i], 1); });

  // ---- qubit sphere (B5 to B6)
  const qVis = win(T, cueStart(5, 1) - 0.3, b6.end - 0.2, 0.8);
  qubit.visible = qVis > 0.001; qGlass.material.opacity = 0.18 * qVis; qRim.material.uniforms.o.value = 0.9 * qVis;
  const slowE = EV.find(e => e.slow); const measured = t >= slowE.detect; const sinceM = t - slowE.detect;
  const cloudAmt = qVis * (measured ? Math.max(0, 1 - sinceM / 0.35) : 1);
  const cc = cGeo.attributes.color.array;
  for (let i = 0; i < NC; i++) { const r = cBase[i * 4], th = cBase[i * 4 + 1] + t * (0.5 + cBase[i * 4 + 3]), ph = cBase[i * 4 + 2] + 0.3 * Math.sin(t * 0.7 + i); cPos.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)], i * 3); for (let j = 0; j < 3; j++) cc[i * 3 + j] = cColA[i * 3 + j] * cloudAmt * 0.9; }
  cGeo.attributes.position.needsUpdate = true; cGeo.attributes.color.needsUpdate = true;
  const solid = measured ? qVis * sstep(sinceM / 0.3) : 0;
  qCore.material.opacity = solid; qDigit.material.opacity = solid; qDigit.material.map = digitTex[slowE.outcome];
  qCore.material.emissive.setHex(slowE.outcome ? BLUE : ORANGE);
  qubit.rotation.y = t * 0.2; qubit.position.y = QP.y + 0.05 * Math.sin(t * 1.3);
  L.qb.d.style.opacity = win(T, cueStart(5, 1), cueStart(5, 3) + 1, 0.6);
  // measurement rings (D7): collapse onto the qubit and onto the detector that clicked
  const ringT = clamp(sinceM / 0.45);
  const ringO = measured && sinceM < 0.7 ? (1 - ringT) * 0.9 + 0.1 * (sinceM < 0.45 ? 1 : Math.max(0, 1 - (sinceM - 0.45) / 0.25)) : 0;
  rings[0].position.copy(qubit.position); rings[0].lookAt(cam.position); rings[0].scale.setScalar(lerp(1.4, 0.56, sstep(ringT))); rings[0].material.opacity = ringO * qVis;
  const dPos = slowE.outcome ? D1F : D0F; rings[1].position.copy(dPos); rings[1].lookAt(cam.position); rings[1].scale.setScalar(lerp(2.0, 0.36, sstep(ringT))); rings[1].material.opacity = ringO;

  // ---- shop window rays (B2)
  if (inShop) {
    const r0 = cueStart(2, 0) + 0.2, r1 = cueStart(2, 1) + 0.2, r2 = cueStart(2, 1) + 1.5;
    const u = clamp((T - r0) / 1.2); shopRayMat[0].opacity = 0.9 * sstep(u * 3);
    shopDot.material.opacity = 0; if (u > 0 && u < 1) { shopDot.position.copy(EYE.clone().lerp(HIT, u)); shopDot.material.opacity = 1; }
    const v = clamp((T - r1) / 1.4); shopRayMat[1].opacity = 0.55 * sstep(v * 3); shopRayMat[2].opacity = 0.55 * sstep(v * 3);
    if (v > 0 && v < 1) { shopDot.position.copy(HIT.clone().lerp(IN_EYE, v)); shopDot.material.opacity = 0.7; }
    L.refl.d.style.opacity = sstep((T - r1 - 0.6) / 0.5); L.trans.d.style.opacity = sstep((T - r1 - 0.9) / 0.5);
    const pulse = r2 < T ? 0.15 * Math.sin((T - r2) * 4) : 0; shopRayMat.forEach(m => m.opacity *= 1 + pulse);
  } else { shopDot.material.opacity = 0; shopRayMat.forEach(m => m.opacity = 0); L.refl.d.style.opacity = 0; L.trans.d.style.opacity = 0; }

  // ---- bench labels
  const benchLbl = (a, b) => inShop ? 0 : win(T, a, b, 0.6);
  L.src.d.style.opacity = benchLbl(b3.start + 0.4, b3.end);
  L.bs.d.style.opacity = Math.max(benchLbl(cueStart(2, 2), b2.end + 4), benchLbl(cueStart(5, 4), cueStart(5, 5) + 1.5));
  L.d0.d.style.opacity = benchLbl(cueStart(3, 1) + 1.2, b4.end - 1);
  L.d1.d.style.opacity = L.d0.d.style.opacity;

  // ---- overlays
  $('eyebrow').style.opacity = T > REW_END + 0.5 ? 1 : 0;
  $('tag').textContent = inShop ? 'ILLUSTRATION' : 'SIMULATION · OPTICAL ANALOGY';
  $('tag').style.borderColor = '#2a3140';
  $('tag').style.color = '#9aa4b2';
  $('rew').style.opacity = rewinding ? 0.6 + 0.4 * Math.sin(T * 20) : 0;
  renderer.domElement.style.filter = rewinding ? 'saturate(0.35) contrast(1.15) brightness(0.9)' : 'none';
  $('veil').style.opacity = Math.max(win(T, REW_END - 0.15, REW_END + 0.15, 0.15), win(T, cueStart(2, 2) - 0.85, cueStart(2, 2) - 0.35, 0.25) * 0.9, win(T, b2.start - 0.25, b2.start + 0.25, 0.25) * 0.9);
  $('title').style.opacity = win(T, b1.end - 5.2, b1.end + 0.3, 0.6);
  $('next').style.opacity = S.showNext ? 1 : 0;
  // bit tape
  const bitsVis = (T >= cueStart(3, 1) && T < b7.start + 1) ? 1 : 0;
  const bt = countsAt(t, 'single').bits.slice(-16);
  $('bits').style.opacity = bitsVis; $('bitstr').innerHTML = bt.map((b, i) => i === bt.length - 1 ? `<b>${b}</b>` : b).join('') || '&nbsp;';
  // story + both-at-once
  $('story').style.opacity = win(T, b4.start + 0.3, b4.end - 0.2, 0.5); $('both').style.opacity = win(T, cueStart(4, 1) - 0.3, b4.end - 0.2, 0.5);
  // equation + circuit
  $('eq').style.opacity = win(T, cueStart(5, 3), cueStart(5, 4) + 0.2, 0.5);
  $('circ').style.opacity = win(T, cueStart(5, 4), b6.end - 0.3, 0.5);
  $('cH').setAttribute('stroke', T < slowE.detect ? '#f0883e' : '#5b6476'); $('cM').setAttribute('stroke', T >= slowE.detect ? '#f0883e' : '#5b6476');
  $('cOut').textContent = T >= slowE.detect ? String(slowE.outcome) : (T > cueStart(5, 4) ? '?' : '');
  // run HUD
  $('ctrl').style.opacity = 0;
  const hudVis = LIVE.fired > 0 ? 1 : 0; $('hud').style.opacity = hudVis;
  if (hudVis > 0) {
    const { c } = countsAt(t, 'live'); const n = c[0] + c[1];
    $('h0').textContent = c[0]; $('h1').textContent = c[1]; $('hn').textContent = n.toLocaleString('en-US') + ' / ' + LIVE.fired.toLocaleString('en-US');
    $('b0').style.width = n ? (100 * c[0] / n) + '%' : '50%'; $('b1').style.width = n ? (100 * c[1] / n) + '%' : '50%';
    const Hs = n ? [c[0], c[1]].reduce((h, x) => x ? h - (x / n) * Math.log2(x / n) : h, 0) : 0;
    $('hH').textContent = n ? Hs.toFixed(3) + ' bits' : '–';
    const off = Math.abs(c[0] - c[1]);
    $('hnote').innerHTML = n >= 200 ? `Gap between D0 and D1: <b>${off}</b>. For ${n.toLocaleString('en-US')} photons, a typical gap is about <b>${Math.round(Math.sqrt(n))}</b>, and it is almost never exactly 0.` : (n ? 'Each photon: one click, one bit.' : '');
    if (n !== S.lastWob) { S.lastWob = n; drawWobble(t, n); }
  }
  $('dots').style.opacity = LIVE.fired > 10 ? 1 : 0; $('honest').style.opacity = S.showHonest ? 1 : 0;

  // subtitles
  const cur = TL.cues.find(c => T >= c.start - 0.05 && T <= c.end + 0.15);
  if (cur && S.subsOn) { const m = cur.text.match(/^FRIEND: (.*)$/); $('sub').innerHTML = m ? `<i>FRIEND</i>\n${wrap2(m[1])}` : wrap2(cur.text); $('sub').style.opacity = 1; } else $('sub').style.opacity = 0;

  placeLabels();
  // bubble
  const bO = bubbleOn ? 1 : 0; const bubbleFade = (() => { const e = EV.find(x => x.bubble); const a = e.fire + 1.2, b = e.fire + 2.2 + 1.4 * 0.8; return win(t, a, b, 0.35); })();
  const bubO = inShop ? 0 : bubbleFade * bO;
  bubble.material.opacity = bubO; if (bubO > 0.02) L.d0.d.style.opacity = 0; bubbleRing.material.opacity = bubO; bubbleLine.material.opacity = bubO * 0.8; $('bubbleLbl').style.opacity = bubO;
  if (bubO > 0) { proj.copy(BS).project(cam); const sx = (proj.x + 1) / 2 * W, sy = (proj.y + 1) / 2 * H; const dir = V(sx - BUB.x, sy - BUB.y, 0).normalize(); bubbleLineG.setFromPoints([V(BUB.x + dir.x * 155, BUB.y + dir.y * 155, 0), V(sx, sy, 0)]); $('bubbleLbl').style.left = BUB.x + 'px'; $('bubbleLbl').style.top = (H - BUB.y + 162) + 'px';
    renderer.setRenderTarget(bubbleRT); renderer.render(scene, bubbleCam); renderer.setRenderTarget(null); }
  composer.render();
  if (bubO > 0) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(over, ortho); renderer.autoClear = true; }
}

// wobble chart: running share of D0 vs photons fired, with the typical-wobble band ±1/(2√N)
function drawWobble(t, n) {
  const w = 290, h = 96, x0 = 30, x1 = w - 6, y = v => 8 + (1 - (v - 0.2) / 0.6) * (h - 26);
  const maxN = Math.max(1000, n); const xs = N => x0 + (x1 - x0) * Math.log10(Math.max(1, N)) / Math.log10(maxN);
  let band = '', lo = '', path = '';
  for (let N = 1; N <= maxN; N = Math.ceil(N * 1.15)) { const d = 1 / (2 * Math.sqrt(N)); lo += `${xs(N)},${y(Math.max(0.2, 0.5 - d))} `; band = `${xs(N)},${y(Math.min(0.8, 0.5 + d))} ` + band; }
  let c0 = 0, k = 0; const pts = [];
  const RUN_EV = EV.filter(e => e.epoch === 'live');
  for (let i = 0; i < RUN_EV.length; i++) { const e = RUN_EV[i]; if (e.detect > t) break; c0 += e.outcome === 0 ? 1 : 0; k++; if (k < 30 || k % 5 === 0) pts.push(`${xs(k).toFixed(1)},${y(clamp(c0 / k, 0.2, 0.8)).toFixed(1)}`); }
  $('wob').innerHTML = `<polygon points="${lo}${band}" fill="rgba(240,136,62,0.14)"/>
  <line x1="${x0}" x2="${x1}" y1="${y(0.5)}" y2="${y(0.5)}" stroke="#5b6476" stroke-dasharray="3 3"/>
  <polyline points="${pts.join(' ')}" fill="none" stroke="#f0883e" stroke-width="2"/>
  <text x="2" y="${y(0.5) + 4}" fill="#8b95a5" font-size="10" font-family="ui-monospace, Menlo, monospace">50%</text>
  <text x="${x0}" y="${h - 2}" fill="#8b95a5" font-size="10" font-family="ui-monospace, Menlo, monospace">1</text>
  <text x="${xs(10) - 4}" y="${h - 2}" fill="#8b95a5" font-size="10" font-family="ui-monospace, Menlo, monospace">10</text>
  <text x="${xs(100) - 8}" y="${h - 2}" fill="#8b95a5" font-size="10" font-family="ui-monospace, Menlo, monospace">100</text>
  <text x="${x1 - 30}" y="${h - 2}" fill="#8b95a5" font-size="10" font-family="ui-monospace, Menlo, monospace">${maxN.toLocaleString('en-US')}</text>
  <text x="${x1}" y="10" fill="#8b95a5" font-size="10" font-family="ui-monospace, Menlo, monospace" text-anchor="end">share in D0 · band = typical wobble</text>`;
}



// ---------------- interaction (camera only) ----------------
const controls = new OrbitControls(cam, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 1.2; controls.maxDistance = 30;
controls.maxPolarAngle = Math.PI * 0.495; controls.screenSpacePanning = true;
controls.addEventListener('start', () => { if (!S.free) { const d = new THREE.Vector3(); cam.getWorldDirection(d); controls.target.copy(cam.position).addScaledVector(d, Math.max(4, cam.position.length() * 0.8)); S.free = true; api.onFree && api.onFree(true); } });
function toDirector() { if (!S.free) return; S.fromPos.copy(cam.position); S.fromQuat.copy(cam.quaternion); S.free = false; S.blend = 0; api.onFree && api.onFree(false); }

// ---------------- audio: music envelope (shared track) ----------------
const b = {}; TL.blocks.forEach(x => b[x.id] = x);
const MKEYS = [[0, 0], [1.5, .5], [HOOK_END, .5], [HOOK_END + .2, .2], [REW_END + .3, .4], [b[3].start, .4], [b[3].start + 1.5, .34], [b[5].start, .34], [b[5].end, .38],
  [b[6].start + 0.4, .06], [SLOW_DET + 0.4, .06], [SLOW_DET + 2.5, .42], [b[7].start + 0.5, .5], [TL.end, .42], [TL.end + 4, .3]];
function musicGain(t) { if (t > TL.end + 4) return 0.3; for (let i = 0; i < MKEYS.length - 1; i++) { const [a, ga] = MKEYS[i], [c, gc] = MKEYS[i + 1]; if (t >= a && t <= c) return c > a ? lerp(ga, gc, (t - a) / (c - a)) : gc; } return 0; }

const api = {
  duration: TL.end, blocks: TL.blocks, cues: TL.cues,
  render(t, dt) { S.dt = dt; renderAt(t); },
  // Live-demo hooks (the photon-count UI comes later). Time passed to render() keeps running past duration.
  fire: (n, now) => liveFire(n, now),
  liveReset() { for (let i = EV.length - 1; i >= 0; i--) if (EV[i].epoch === 'live') EV.splice(i, 1); LIVE.fired = 0; LIVE.lastFire = 0; S.lastWob = -1; },
  liveBusyUntil: () => (LIVE.lastFire || 0) + 0.9,
  liveDetections: (t) => { let n = 0, s = 0; for (const e of EV) if (e.epoch === 'live' && e.detect <= t) { n++; if (!e.stream) s++; } return { n, singles: s }; },
  liveCounts: (t) => countsAt(t, 'live').c,
  showHonest(on) { S.showHonest = on; }, showNext(on) { S.showNext = on; },
  musicGain, toDirector, isFree: () => S.free,
  // timing data for the offline SFX generator (video/cp3/src/audio.py)
  meta: () => ({ end: TL.end, blocks: TL.blocks.map(({ cues, ...b }) => b), cues: TL.cues, events: EV.filter(e => e.epoch !== 'live').map(e => ({ fire: +e.fire.toFixed(3), detect: +e.detect.toFixed(3), o: e.outcome, ep: e.epoch, stream: e.stream, slow: e.slow })),
    HOOK_END, REW_END, RUN_START, RUN_DONE, SLOW_DET, laserOn: cueStart(2, 2) - 0.2, laserOff: b3.start + 3.8, shopEnd: cueStart(2, 2) - 0.6, shopRay: [cueStart(2, 0) + 0.2, cueStart(2, 1) + 0.2], qubitIn: cueStart(5, 1) - 0.3, fireBtn: -1, nextCard: -1 }),
  setSubtitles(on) { S.subsOn = on; },
  setPixelRatio(pr) { renderer.setPixelRatio(pr); composer.setPixelRatio(pr); renderer.setSize(W, H, false); composer.setSize(W, H); renderer.domElement.style.width = W + 'px'; renderer.domElement.style.height = H + 'px'; },
  dispose() { controls.dispose(); composer.dispose?.(); renderer.dispose(); renderer.domElement.remove(); root.querySelector('#labels').innerHTML = ''; },
  onFree: null as null | ((f: boolean) => void),
};
return api;
}
