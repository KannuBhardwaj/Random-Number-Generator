// @ts-nocheck
// Ported from video/cp6/src/scene.js (the MP4 renderer). Times inside are on the ORIGINAL long timeline;
// timeline.ts maps the short cut onto it.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PCG32 } from './pcg32.js';
import { materials, makeFloor, makeQuantumComputer, makePrngDevice, makeDie, makePhone } from './models.js';

const W = 1280, H = 720, ORANGE = 0xf0883e, BLUE = 0x7aa2ff, END = 197;
const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const ramp = (t, a, b) => sm((t - a) / (b - a));
const win = (t, a, b, f = 0.4) => ramp(t, a, a + f) * (1 - ramp(t, b - f, b));
const lerp = (a, b, s) => a + (b - a) * s;
const bitsOf = s => s.split('').map(Number);
const val = s => parseInt(s, 2);

// ---------- data: example runs (drawn once with a cryptographic RNG, shown as "example run") ----------
const A = '1000110', R1 = '1111011', R2 = '1010000', Q2 = '1111110', Q3 = '1110111';
const PRNG_VAL = (new PCG32(2026n).next() >>> 25); // seed 2026 -> 7-bit number (=4)

// ---------- timeline ----------
const B = { hook: [0, 18], seed: [18, 45], story: [45, 60], qubits: [60, 88], gate: [88, 110], measure: [110, 126], maths: [126, 142], range: [142, 162], rerun: [162, 176], end: [176, END] };
const HOOK_SNAP = i => 0.5 + 0.38 * i;
const GATE_T = i => 92.0 + 0.9 * i;
const MEAS_T = i => 114.2 + 0.75 * i;
const PRESS = 113.0;
const PLACE_T = k => 132.4 + 0.45 * k;       // k = 0 is the rightmost place (1)
const SUM_T = [136.2, 137.0, 137.8, 138.8];
const R1_T = i => 146.0 + 0.2 * i, R2_T = i => 157.0 + 0.2 * i, REJECT = 149.0, ACCEPT = 158.8;
const Q2_T = i => 164.4 + 0.12 * i, Q3_T = i => 169.4 + 0.12 * i;
const PRINTS = [31.6, 34.4, 36.0, 164.4, 169.4];
const CARD = 187.0;
export const HANDOFF_END = 196.0;   // old-timeline time when the camera reaches the sandbox home view
// Sandbox home view: framed so the qubit row sits left of the control panel on the right.
export const HOME = { pos: new THREE.Vector3(2.4, 2.7, 11.6), target: new THREE.Vector3(2.4, 1.0, 0.6) };

const F = 'FRIEND: ';
const SUBS = [
  [0.4, 3.6, "In a minute, you're going to make a number"],
  [3.6, 6.8, "that nobody in the universe\ncould have predicted."],
  [7.0, 11.2, "Not me. Not this computer.\nNot even the laws of physics."],
  [12.2, 15.0, "To see why that's such a big deal..."],
  [15.0, 17.8, "...we need to go back to the seed."],
  [18.4, 21.6, "I used to think my phone could flip a coin.\nIt can't."],
  [21.8, 24.6, "Remember the Galton board?"],
  [24.6, 28.6, "Every random number your phone\nhas ever given you started from a seed."],
  [29.0, 32.6, `Watch. Seed 2026. It says... ${PRNG_VAL}.`],
  [32.8, 36.8, `Same seed again... ${PRNG_VAL}. Again... ${PRNG_VAL}.`],
  [37.2, 39.4, F + "So it's broken?"],
  [39.6, 42.0, "Not broken. It's a recipe."],
  [42.0, 44.8, "Same recipe, same cake,\nevery single time."],
  [45.4, 49.4, "Back in 1951, the mathematician\nJohn von Neumann joked that anyone"],
  [49.4, 53.4, "who makes random digits with arithmetic\nis “in a state of sin”."],
  [53.6, 57.0, "He knew the secret: a recipe\ncan only look random."],
  [57.2, 59.8, "But what if there was no recipe at all?"],
  [60.4, 63.4, "Pick how many qubits you want."],
  [63.4, 67.4, "Think of each one as a single photon\nat the beam splitter you saw earlier."],
  [67.4, 70.4, "Each one will hand us one 0 or one 1."],
  [70.6, 74.6, "Try zero. With no qubits, there's only\none possible answer: zero."],
  [74.6, 76.4, "No qubits... no surprise."],
  [76.6, 80.2, "Now slide it up to seven. Every qubit\nyou add doubles the possible answers."],
  [80.2, 83.6, "Two, four, eight..."],
  [84.0, 87.6, "Seven qubits:\none hundred and twenty-eight."],
  [88.4, 91.6, "Each qubit starts as a definite zero."],
  [91.8, 94.4, "Then it goes through a Hadamard gate,"],
  [94.4, 97.8, "which does to the qubit what\nthe beam splitter did to the photon."],
  [98.4, 101.4, "Now it isn't zero. It isn't one."],
  [101.4, 104.4, "And it isn't secretly one of them."],
  [104.6, 107.0, "Remember peeking at the slits?"],
  [107.0, 109.8, "That's how we know there's\nno hidden answer inside."],
  [110.6, 112.8, "Press Measure."],
  [114.4, 117.2, "This is the moment the answer is made."],
  [117.2, 119.8, "Right now. One qubit at a time."],
  [120.2, 123.0, "Nobody knew these bits a second ago."],
  [123.0, 125.8, "The laws of physics only gave the odds.\nFifty-fifty."],
  [126.4, 128.8, "Now you do the adding."],
  [128.8, 132.2, "Each place is worth double\nthe one to its right."],
  [132.4, 135.8, "One, two, four, eight..."],
  [136.0, 139.0, "Add up the places that came out as 1..."],
  [139.0, 141.8, "...and that's your number."],
  [142.4, 145.4, "Say you ask for a number from 1 to 100."],
  [145.4, 148.0, "Seven qubits give anything from 0 to 127."],
  [148.2, 150.4, F + "What if it lands above 100?"],
  [150.6, 152.8, "We don't squash it to fit."],
  [152.8, 156.2, "That would quietly make\nsome numbers more likely."],
  [156.4, 159.2, "We throw it away and ask the qubits again."],
  [159.4, 161.6, "Fair stays fair."],
  [162.4, 164.6, "Run them both again."],
  [164.8, 167.6, `The seed gives ${PRNG_VAL}. Again, ${PRNG_VAL}.`],
  [169.6, 172.4, "The qubits give something new."],
  [172.6, 175.8, "There's no seed to find...\nbecause there is no seed."],
  [176.4, 179.6, "The ball on the Galton board\nknew where it would land."],
  [179.6, 182.6, "The perfume knew where it would drift."],
  [182.8, 186.8, "This number didn't exist\nuntil you pressed that button."],
  [187.4, 190.0, "It's yours."],
  [190.0, 192.6, "Take it home."],
];

// ---------- sound events (rendered by sfx.py) ----------
const SFX = [];
const ev = (t, type, p = 0) => SFX.push({ t: +t.toFixed(3), type, p });
bitsOf(A).forEach((b, i) => ev(HOOK_SNAP(i), 'snap', b));
ev(4.0, 'rewind'); ev(5.5, 'boom');
[31.6, 34.4, 36.0].forEach(t => { ev(t - 0.8, 'gear'); ev(t, 'thud'); });
ev(60.6, 'pop'); ev(71.0, 'unpop');
for (let n = 2; n <= 7; n++) ev(77.0 + 1.2 * (n - 2), 'pop', n);
for (let i = 0; i < 7; i++) ev(GATE_T(i) + 0.55, 'shimmer', i);
ev(PRESS, 'click');
bitsOf(A).forEach((b, i) => ev(MEAS_T(i), 'ping', b + (i === 0 ? 2 : 0)));
for (let k = 0; k < 7; k++) ev(PLACE_T(k), 'tick', k);
ev(SUM_T[0] - 0.05, 'riser', SUM_T[3]); ev(SUM_T[3], 'chime');
ev(142.4, 'shimmer', 3);
bitsOf(R1).forEach((b, i) => ev(R1_T(i), 'ping', b)); ev(REJECT, 'reject');
ev(153.0, 'shimmer', 4);
bitsOf(R2).forEach((b, i) => ev(R2_T(i), 'ping', b)); ev(ACCEPT, 'chime');
ev(162.6, 'shimmer', 5); ev(168.2, 'shimmer', 6);
[164.4, 169.4].forEach(t => { ev(t - 0.8, 'gear'); ev(t, 'thud'); });
bitsOf(Q2).forEach((b, i) => ev(Q2_T(i), 'ping', b)); bitsOf(Q3).forEach((b, i) => ev(Q3_T(i), 'ping', b));
ev(176.2, 'whoosh'); [18.35, 19.18, 20.06].forEach(t => ev(t, 'dice')); ev(21.0, 'tap'); ev(21.9, 'thud'); ev(CARD, 'chime', 1); ev(193.0, 'boom');
[18, 25, 45, 60, 88, 110, 162].forEach(t => ev(t, 'whoosh', 1));

/**
 * createStage: the one 3D scene for checkpoint 6. The cutscene drives it with renderAt(oldTime);
 * after the handoff the live sandbox keeps using the same renderer, camera and models.
 * opts: { canvas, overlayRoot, burnSubs?: boolean, preserveDrawingBuffer?: boolean }
 */
export function createStage(opts) {
const { canvas, overlayRoot } = opts;
let camMode = 'director';
let shaderT = 0;
// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!opts.preserveDrawingBuffer });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0d12);
scene.fog = new THREE.Fog(0x0b0d12, 16, 40);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.22;
const cam = new THREE.PerspectiveCamera(38, W / H, 0.1, 120);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
scene.environmentIntensity = 0.3;
scene.add(new THREE.HemisphereLight(0x8fa6c8, 0x0b0d12, 0.4));
const key = new THREE.DirectionalLight(0xfff4e8, 1.9); key.position.set(-6, 12, 9); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key);
const topSpot = new THREE.SpotLight(0xffe2c0, 22, 18, 0.55, 0.7, 1.6); topSpot.position.set(0, 9, 3.5); topSpot.target.position.set(0, 0, -0.4); scene.add(topSpot, topSpot.target);
const rim = new THREE.DirectionalLight(0x6f8cff, 1.0); rim.position.set(6, 3, -6); scene.add(rim);

const M = materials();
const floor = makeFloor(); scene.add(floor);
const QC = makeQuantumComputer(M); scene.add(QC.group);   // chip + dilution refrigerator: where the qubits live

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.6, 0.5, 0.86); composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- helpers ----------
function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return { c, g: c.getContext('2d'), tx }; }
function textSprite(h = 0.5, w = 256, ch = 128) {
  const { c, g, tx } = canvasTex(w, ch);
  const mat = new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false });
  const s = new THREE.Sprite(mat); s.scale.set(h * w / ch, h, 1);
  let last = null;
  s.set = (text, color = '#e6e9ef', font = '700 88px Inter, system-ui, sans-serif') => {
    const k = text + color + font; if (k === last) return; last = k;
    g.clearRect(0, 0, w, ch); g.font = font; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, ch / 2 + 4); tx.needsUpdate = true;
  };
  return s;
}
function glowTex() { const { c, g, tx } = canvasTex(128, 128); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,200,150,.5)'); gr.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); tx.needsUpdate = true; return tx; }
const GLOW = glowTex();

// ---------- qubit spheres ----------
const coreVS = `varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){ vP=position; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`;
const coreFS = `uniform float uT; uniform float uCloud; uniform vec3 uCol; uniform float uGlow; uniform float uSeed;
varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){
  vec3 p=vP*7.0+uSeed;
  float a=sin(p.x*1.7+uT*1.4+sin(p.y*2.3+uT*0.9)*1.6);
  float b=sin(p.y*1.9-uT*1.2+sin(p.z*2.1-uT*0.8)*1.7);
  float c=sin(p.z*2.2+uT*1.0+sin(p.x*1.6+uT*1.1)*1.5);
  float sw=smoothstep(-0.35,0.35,a*0.5+b*0.35+c*0.3);
  vec3 cloud=mix(vec3(0.42,0.58,1.25),vec3(1.45,0.66,0.26),sw);
  float fres=pow(1.0-max(dot(vN,vV),0.0),2.0);
  vec3 solid=uCol*(0.75+0.6*fres);
  vec3 col=mix(solid,cloud*(0.8+0.5*fres),uCloud)*uGlow;
  gl_FragColor=vec4(col,1.0);
}`;
const rimFS = `uniform float uO; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main(){ float f=pow(1.0-max(dot(vN,vV),0.0),2.5); gl_FragColor=vec4(vec3(0.75,0.82,1.0)*f*1.1*uO, f*uO); }`;
const COL0 = new THREE.Color(BLUE).multiplyScalar(1.0), COL1 = new THREE.Color(ORANGE).multiplyScalar(1.25);
const NQ = 12;
const qubits = [];
for (let i = 0; i < NQ; i++) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.29, 48, 32), new THREE.ShaderMaterial({ vertexShader: coreVS, fragmentShader: coreFS, uniforms: { uT: { value: 0 }, uCloud: { value: 0 }, uCol: { value: COL0.clone() }, uGlow: { value: 1 }, uSeed: { value: i * 3.7 } } }));
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.45, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0xdfe6ff, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.16, clearcoat: 1, clearcoatRoughness: 0.04, depthWrite: false }));
  const rimM = new THREE.Mesh(new THREE.SphereGeometry(0.455, 48, 32), new THREE.ShaderMaterial({ vertexShader: coreVS, fragmentShader: rimFS, uniforms: { uO: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 8, 80), new THREE.MeshBasicMaterial({ color: 0xffc796, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  const label = textSprite(0.42); label.position.y = 0.8;
  const place = textSprite(0.34); place.position.y = 1.32;
  core.castShadow = true; g.add(core, shell, rimM, ring, flash, label, place); scene.add(g);
  qubits.push({ g, core, shell, rimM, ring, flash, label, place });
}
const shadowDisc = [];
for (let i = 0; i < NQ; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.5, 40), new THREE.MeshBasicMaterial({ map: GLOW, color: 0x000000, transparent: true, opacity: 0, depthWrite: false })); d.rotation.x = -Math.PI / 2; scene.add(d); shadowDisc.push(d); }

// ---------- Hadamard gate (glass slab) ----------
const gate = new THREE.Group();
const slab = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1.7, 0.16), new THREE.MeshPhysicalMaterial({ color: 0xffd2ad, roughness: 0.05, transparent: true, opacity: 0.18, clearcoat: 1, depthWrite: false, emissive: 0xf0883e, emissiveIntensity: 0.15, side: THREE.DoubleSide }));
slab.position.y = 0.95; gate.add(slab);
const edgeMat = new THREE.LineBasicMaterial({ color: 0xffb27a, transparent: true, opacity: 0.5 });
const edges = new THREE.LineSegments(new THREE.EdgesGeometry(slab.geometry), edgeMat); edges.position.copy(slab.position); gate.add(edges);
const gateH = textSprite(0.9); gateH.set('H', '#ffd7b5', '700 100px Inter, system-ui, sans-serif'); gateH.position.set(-5.3, 0.95, 0); gate.add(gateH);
const gateName = textSprite(0.32, 512, 96); gateName.set('Hadamard gate', '#f0b27a', '500 52px ui-monospace, DejaVu Sans Mono, Menlo, monospace'); gateName.position.set(0, 2.15, 0); gate.add(gateName);
gate.position.z = -0.6; scene.add(gate);

// ---------- PRNG machine ----------
const machine = new THREE.Group();
const disp = canvasTex(512, 320);
const dev = makePrngDevice(M, disp.tx); machine.add(dev.group);
const gear = dev.wheel;
const mLabel = textSprite(0.3, 512, 96); mLabel.set('PRNG · a recipe', '#9aa4b2', '500 50px ui-monospace, DejaVu Sans Mono, Menlo, monospace'); mLabel.position.set(0, 2.85, 0); machine.add(mLabel);
scene.add(machine);
let dispKey = '';
function drawDisplay(num, flashA, running, seed = 2026) {
  const k = `${num}|${flashA.toFixed(2)}|${running}|${seed}`; if (k === dispKey) return; dispKey = k;
  const g = disp.g; g.fillStyle = '#07090d'; g.fillRect(0, 0, 512, 320);
  g.strokeStyle = '#2a3140'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 314);
  g.font = '500 30px ui-monospace, DejaVu Sans Mono, Menlo, monospace'; g.fillStyle = '#f0883e'; g.textAlign = 'left'; g.fillText(`SEED ${seed}`, 28, 52);
  g.fillStyle = '#5b6476'; g.textAlign = 'right'; g.fillText(running ? 'RUNNING' : 'READY', 484, 52);
  if (num !== null) { g.textAlign = 'center'; g.font = '700 170px Inter, system-ui, sans-serif'; const c = Math.round(lerp(230, 255, flashA)); g.fillStyle = `rgb(${c},${Math.round(lerp(233, 200, flashA))},${Math.round(lerp(239, 150, flashA))})`; g.fillText(String(num), 256, 250); }
  disp.tx.needsUpdate = true;
}

// ---------- block 2: a 3D die and a phone (replaces filmed clip) ----------
const pipTex = n => { const { g, tx } = canvasTex(256, 256); g.fillStyle = '#e9edf3'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#141820';
  const P = { 1: [[128, 128]], 2: [[70, 70], [186, 186]], 3: [[64, 64], [128, 128], [192, 192]], 4: [[70, 70], [186, 70], [70, 186], [186, 186]], 5: [[64, 64], [192, 64], [128, 128], [64, 192], [192, 192]], 6: [[70, 60], [186, 60], [70, 128], [186, 128], [70, 196], [186, 196]] }[n];
  P.forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill(); }); tx.needsUpdate = true; return tx; };
const die = makeDie(pipTex);
scene.add(die);
const pScr = canvasTex(300, 600);
const ph = makePhone(M, pScr.tx); const phone = ph.group;
scene.add(phone);
let pKey = '';
function drawPhone(num, rolling) {
  const k = num + '|' + rolling; if (k === pKey) return; pKey = k; const g = pScr.g;
  g.fillStyle = '#0b0d12'; g.fillRect(0, 0, 300, 600); g.textAlign = 'center';
  g.fillStyle = '#8b95a5'; g.font = '500 20px ui-monospace, DejaVu Sans Mono, Menlo, monospace'; g.fillText('RANDOM NUMBER', 150, 150);
  g.fillStyle = rolling ? '#5b6476' : '#ffffff'; g.font = '700 150px Inter, system-ui, sans-serif'; g.fillText(String(num), 150, 330);
  g.fillStyle = '#f0883e'; g.beginPath(); g.roundRect(60, 430, 180, 60, 14); g.fill();
  g.fillStyle = '#0b0d12'; g.font = '600 26px Inter, system-ui, sans-serif'; g.fillText('ROLL', 150, 470);
  g.fillStyle = '#5b6476'; g.font = '400 16px ui-monospace, DejaVu Sans Mono, Menlo, monospace'; g.fillText('seed inside: 2026', 150, 560);
  pScr.tx.needsUpdate = true;
}
const seedTag = textSprite(0.34, 512, 96); seedTag.set('a hidden seed decides both', '#f0b27a', '500 40px ui-monospace, DejaVu Sans Mono, Menlo, monospace'); seedTag.position.set(-28, 3.9, 0); scene.add(seedTag);
function clipScene(t) {
  const on = t >= 18 && t < 25; die.visible = phone.visible = seedTag.visible = on; if (!on) return;
  // die: thrown in from the left, bounces twice, settles showing 4
  const u = Math.min(1, (t - 18.3) / 2.2);
  const x = -30.6 + 1.6 * sm(u), y = 0.45 + Math.abs(Math.sin(u * Math.PI * 2.5)) * 1.4 * (1 - u) * (1 - u);
  die.position.set(x, Math.max(0.45, y), 0.6);
  const spin = (1 - sm(u)) * 14;
  die.rotation.set(spin * 1.1, spin * 0.7 + 0.5, Math.PI / 2 * sm(u) * 0 + spin * 0.4);
  if (u >= 1) die.rotation.set(0, 0.5, 0);
  phone.position.set(-26.6, 1.9 + 0.05 * Math.sin(t * 1.4), 0.2); phone.rotation.set(-0.05, -0.32, 0.03);
  const rolling = t >= 21.0 && t < 21.9;
  drawPhone(rolling ? (Math.floor(t * 20) % 90 + 10) : PRNG_VAL, rolling);
  seedTag.material.opacity = ramp(t, 22.0, 22.6);
}

// ---------- block 3: the 1951 quote on a floating card (replaces archive photo) ----------
const qc = canvasTex(1600, 900);
const quoteCard = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.6), new THREE.MeshBasicMaterial({ map: qc.tx, transparent: true, color: 0xb8bcc4 }));
quoteCard.position.set(-28, 2.2, 0); scene.add(quoteCard);
function wrap(g, text, x, y, maxW, lh) { const words = text.split(' '); let line = ''; for (const w of words) { const tt = line ? line + ' ' + w : w; if (g.measureText(tt).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = tt; } g.fillText(line, x, y); return y; }
let qcKey = '';
function drawQuote(reveal) {
  const k = reveal.toFixed(2); if (k === qcKey) return; qcKey = k; const g = qc.g;
  g.clearRect(0, 0, 1600, 900); g.fillStyle = 'rgba(16,20,28,0.92)'; g.beginPath(); g.roundRect(20, 20, 1560, 860, 30); g.fill();
  g.strokeStyle = '#f0883e55'; g.lineWidth = 4; g.stroke();
  g.textAlign = 'left'; g.fillStyle = '#f0883e'; g.font = '500 36px ui-monospace, DejaVu Sans Mono, Menlo, monospace'; g.fillText('1951 · JOHN VON NEUMANN', 120, 150);
  const q = '“Anyone who considers arithmetical methods of producing random digits is, of course, in a state of sin.”';
  const words = q.split(' '); const shown = words.slice(0, Math.ceil(words.length * reveal)).join(' ');
  g.fillStyle = '#e6e9ef'; g.font = 'italic 500 72px Inter, system-ui, sans-serif'; wrap(g, shown, 120, 300, 1360, 100);
  g.fillStyle = '#8b95a5'; g.font = '400 30px ui-monospace, DejaVu Sans Mono, Menlo, monospace'; g.fillText('“Various techniques used in connection with random digits”', 120, 800);
  qc.tx.needsUpdate = true;
}
function quoteScene(t) { const on = t >= 45 && t < 60; quoteCard.visible = on; if (!on) return; drawQuote(ramp(t, 46.0, 52.5)); quoteCard.rotation.y = 0.08 * Math.sin((t - 45) * 0.25); }

// ---------- zoom-out stations (the earlier checkpoints) ----------
const stations = new THREE.Group(); scene.add(stations);
const metal = new THREE.MeshStandardMaterial({ color: 0xaab3c0, metalness: 0.85, roughness: 0.4 });
const dark = new THREE.MeshStandardMaterial({ color: 0x1a1f2a, metalness: 0.6, roughness: 0.4 });
const emis = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
function station(x, z, name) {
  const s = new THREE.Group(); s.position.set(x, 0, z);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.3, 64), M.darkAlu); ped.castShadow = ped.receiveShadow = true; ped.position.y = 0.15; s.add(ped);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.025, 6, 80), emis(ORANGE)); lip.rotation.x = Math.PI / 2; lip.position.y = 0.31; s.add(lip);
  const lab = textSprite(0.6, 512, 96); lab.set(name, '#f0b27a', '600 46px ui-monospace, DejaVu Sans Mono, Menlo, monospace'); lab.position.y = 3.4; s.add(lab);
  stations.add(s); return s;
}
{ // 01 Galton board
  const s = station(-14, -9, '01 · SEED');
  const pan = new THREE.Mesh(new THREE.BoxGeometry(2, 2.6, 0.1), dark); pan.position.y = 1.65; s.add(pan);
  for (let r = 0; r < 7; r++) for (let k = 0; k <= r; k++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), metal); p.position.set((k - r / 2) * 0.24, 2.6 - r * 0.24, 0.08); s.add(p); }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), emis(0xffc796)); ball.position.set(0.12, 0.75, 0.1); s.add(ball);
}
{ // 02 perfume cloud
  const s = station(-9.5, -11, '02 · ENTROPY');
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.8, 32), new THREE.MeshPhysicalMaterial({ color: 0xffd2ad, transparent: true, opacity: 0.5, roughness: 0.1 })); bottle.position.set(-0.7, 0.7, 0); s.add(bottle);
  const pts = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 500; i++) { const r = Math.pow(rnd(), 0.6) * 1.1; const a = rnd() * 6.28, b = rnd() * 3.14; pts.push(0.3 + r * Math.sin(b) * Math.cos(a), 1.6 + r * Math.cos(b) * 0.8, r * Math.sin(b) * Math.sin(a)); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  s.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffb27a, size: 0.05, transparent: true, opacity: 0.85, toneMapped: false })));
}
{ // 03 beam splitter
  const s = station(-5, -12.5, '03 · BEAM SPLITTER');
  const cube = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), new THREE.MeshPhysicalMaterial({ color: 0xbfd4ff, transparent: true, opacity: 0.35, roughness: 0.05, clearcoat: 1 })); cube.position.y = 1.0; cube.rotation.y = Math.PI / 4; s.add(cube);
  const beam = (len, x, z, ry) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 8), emis(0xffa060)); b.rotation.z = Math.PI / 2; const g = new THREE.Group(); g.add(b); g.position.set(x, 1.0, z); g.rotation.y = ry; s.add(g); };
  beam(1.2, -0.95, 0, 0); beam(1.1, 0.9, 0, 0); beam(1.1, 0, -0.9, Math.PI / 2);
  for (const [x, z] of [[1.5, 0], [0, -1.45]]) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), dark); d.position.set(x, 1.0, z); s.add(d); }
}
{ // 04 double slit
  const s = station(5, -12.5, '04 · PEEK OR NOT');
  const wall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 0.1), dark); wall.position.set(0, 1.3, 0.4); s.add(wall);
  for (const x of [-0.25, 0.25]) { const sl = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.9), emis(0xffc796)); sl.position.set(x, 1.3, 0.46); s.add(sl); }
  const st = canvasTex(256, 64); for (let x = 0; x < 256; x++) { const v = Math.pow(Math.cos((x - 128) / 9), 2) * Math.exp(-Math.pow((x - 128) / 80, 2)); st.g.fillStyle = `rgba(255,170,100,${v})`; st.g.fillRect(x, 0, 1, 64); } st.tx.needsUpdate = true;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), new THREE.MeshBasicMaterial({ map: st.tx, transparent: true, toneMapped: false })); scr.position.set(0, 1.3, -0.6); s.add(scr);
}
{ // 05 histogram + heatmap
  const s = station(9.5, -11, '05 · LOOKS RANDOM?');
  for (const [x, h] of [[-0.45, 1.3], [0.05, 1.32]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, h, 0.4), emis(x < 0 ? 0x7aa2ff : ORANGE)); b.position.set(x, 0.3 + h / 2, 0); s.add(b); }
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.05), emis(i === 1 || i === 2 ? 0xffa060 : 0x222833)); c.position.set(0.75 + (i % 2) * 0.34, 1.1 + Math.floor(i / 2) * 0.34, 0); s.add(c); }
}
const st6 = station(14, -9, '06 · YOUR NUMBER');
{ for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 16), emis(i === 1 ? 0x7aa2ff : ORANGE)); q.position.set((i - 1) * 0.6, 1.0, 0); st6.add(q); } }

// ---------- camera shots ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SHOTS = [
  [0, 4, V(0.6, 2.4, 9.6), V(0, 2.1, 8.6), V(0, 0.6, 0.6), V(0, 0.6, 0.6)],
  [4, 5.2, V(0, 2.1, 8.6), V(0.6, 2.4, 9.6), V(0, 0.6, 0.6), V(0, 0.6, 0.6)],
  [5.2, 18, V(-2, 4.0, 12), V(0, 3.0, 9), V(0, 0.4, 0), V(0, 0.5, 0)],
  [18, 25, V(-30.0, 2.4, 6.6), V(-27.4, 2.3, 6.2), V(-28.6, 1.4, 0), V(-27.6, 1.7, 0)],
  [25, 45, V(-11.2, 2.6, 6.4), V(-15.6, 2.2, 5.4), V(-14, 1.3, 0), V(-14, 1.3, 0)],
  [45, 60, V(-28.4, 2.3, 7.8), V(-27.6, 2.2, 7.1), V(-28, 2.2, 0), V(-28, 2.2, 0)],
  [60, 88, V(0, 2.6, 9.0), V(0, 2.4, 8.2), V(0, 0.7, -1.8), V(0, 0.7, -1.8)],
  [88, 110, V(6.0, 3.4, 5.2), V(4.2, 2.6, 6.8), V(0, 0.7, -0.6), V(0, 0.7, -0.4)],
  [110, 126, V(0, 2.0, 9.2), V(0, 1.8, 8.4), V(0, 0.65, 0.6), V(0, 0.65, 0.6)],
  [126, 142, V(0, 2.3, 9.4), V(0, 2.1, 8.8), V(0, 1.2, 0.6), V(0, 1.2, 0.6)],
  [142, 162, V(0, 2.3, 9.4), V(-0.5, 2.1, 9.0), V(0, 1.0, 0.6), V(0, 1.0, 0.6)],
  [162, 176, V(-0.6, 3.0, 12.4), V(-0.6, 2.7, 11.6), V(-0.6, 1.2, 0.3), V(-0.6, 1.2, 0.3)],
  [176, 187, V(0, 2.0, 8.6), V(0, 6.2, 15), V(0, 0.8, 0.6), V(0, 1.0, -7)],
  [187, 193.2, V(0, 6.2, 15), V(0, 6.4, 15.5), V(0, 1.0, -7), V(0, 1.0, -7)],
  [193.2, HANDOFF_END, V(0, 6.4, 15.5), HOME.pos, V(0, 1.0, -7), HOME.target],   // handoff glide into the sandbox's home view
  [HANDOFF_END, 1e9, HOME.pos, HOME.pos, HOME.target, HOME.target],
];
const dirPos = new THREE.Vector3(), dirTarget = new THREE.Vector3();
function directorPose(t) {
  const s = SHOTS.find(s => t >= s[0] && t < s[1]) || SHOTS[SHOTS.length - 1];
  const u = s[1] > 1e8 ? 0 : sm((t - s[0]) / (s[1] - s[0]));
  const e = (s[0] === 176) ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : u;
  dirPos.lerpVectors(s[2], s[3], e); dirTarget.lerpVectors(s[4], s[5], e);
  return { pos: dirPos, target: dirTarget };
}
function shotIndex(t) { const i = SHOTS.findIndex(s => t >= s[0] && t < s[1]); return i < 0 ? SHOTS.length - 1 : i; }
function setCam(t) { directorPose(t); if (camMode === 'director') { cam.position.copy(dirPos); cam.lookAt(dirTarget); } cam.updateMatrixWorld(); }

// ---------- qubit state per time ----------
function snapState(t, bits, tf) { return bits.map((b, i) => { const ts = tf(i); return { cloud: t < ts ? 1 : 0, bit: t < ts ? -1 : b, ring: t >= ts ? (t - ts) / 0.55 : -1 }; }); }
function stage(t) {
  const out = { n: 0, nf: 0, spacing: 1.15, xoff: 0, z: 0.6, scale: 1, q: [], show: false, places: 0 };
  const fill = (states) => { out.q = states; };
  if (t < 5.2) {
    let tt = t; if (t >= 4) tt = Math.max(0, 4 - (t - 4) * 4.2);
    out.show = true; out.n = out.nf = 7; fill(snapState(tt, bitsOf(A), HOOK_SNAP));
    if (t >= 4) out.q.forEach(q => q.ring = -1);
    out.fade = 1 - ramp(t, 4.9, 5.2);
  } else if (t >= 60 && t < 88) {
    out.show = true; out.z = -1.8;
    let n, nf;
    if (t < 71.0) { n = 1; nf = 1; out.popT = [60.6]; }
    else if (t < 77.0) { n = 1; nf = 1; out.unpop = ramp(t, 71.0, 71.35); }
    else { const k = Math.min(5, Math.floor((t - 77.0) / 1.2)); n = 2 + k; nf = n - 1 + ramp(t, 77.0 + 1.2 * k, 77.0 + 1.2 * k + 0.35); }
    out.n = n; out.nf = nf;
    out.appear = i => i === 0 ? (t < 71 ? ramp(t, 60.6, 60.95) : (t < 77 ? 1 - out.unpop : ramp(t, 77.0 - 0.35, 77.0))) : ramp(t, 77.0 + 1.2 * (i - 1), 77.0 + 1.2 * (i - 1) + 0.35);
    fill([...Array(7)].map(() => ({ cloud: 0, bit: 0, ring: -1, ground: true })));
  } else if (t >= 88 && t < 110) {
    out.show = true; out.n = out.nf = 7;
    out.zf = i => lerp(-1.8, 0.6, sm((t - GATE_T(i)) / 1.2));
    fill([...Array(7)].map((_, i) => { const c = ramp(t, GATE_T(i) + 0.45, GATE_T(i) + 0.8); return { cloud: c, bit: 0, ring: -1, ground: c < 0.5 }; }));
  } else if (t >= 110 && t < 126) {
    out.show = true; out.n = out.nf = 7; fill(snapState(t, bitsOf(A), MEAS_T));
  } else if (t >= 126 && t < 142) {
    out.show = true; out.n = out.nf = 7; fill(snapState(t, bitsOf(A), () => 0)); out.q.forEach(q => q.ring = -1); out.places = 1;
  } else if (t >= 142 && t < 162) {
    out.show = true; out.n = out.nf = 7;
    if (t < 153.0) { fill(snapState(t, bitsOf(R1), R1_T)); if (t < 143.2) out.q.forEach((q, i) => { q.cloud = ramp(t, 142.4, 143.2); q.bit = q.cloud < 0.5 ? bitsOf(A)[i] : -1; }); if (t > REJECT) out.reject = ramp(t, REJECT, REJECT + 0.3) * (1 - ramp(t, 152.6, 153.0)); }
    else { fill(snapState(t, bitsOf(R2), R2_T)); if (t < 153.8) out.q.forEach((q, i) => { q.cloud = ramp(t, 153.0, 153.8); q.bit = q.cloud < 0.5 ? bitsOf(R1)[i] : -1; }); }
  } else if (t >= 162 && t < 176) {
    out.show = true; out.n = out.nf = 7; out.spacing = 0.95; out.scale = 0.8; out.xoff = 1.8;
    if (t < 168.2) { fill(snapState(t, bitsOf(Q2), Q2_T)); if (t < 163.4) out.q.forEach((q, i) => { q.cloud = ramp(t, 162.6, 163.4); q.bit = q.cloud < 0.5 ? bitsOf(R2)[i] : -1; }); }
    else { fill(snapState(t, bitsOf(Q3), Q3_T)); if (t < 169.0) out.q.forEach((q, i) => { q.cloud = ramp(t, 168.2, 169.0); q.bit = q.cloud < 0.5 ? bitsOf(Q2)[i] : -1; }); }
  } else if (t >= 176) {
    out.show = true; out.n = out.nf = 7; fill(snapState(t, bitsOf(Q3), () => 0)); out.q.forEach(q => q.ring = -1);
  }
  return out;
}

function applyQubits(t, live) {
  const s = live || stage(t);
  QC.pads.forEach(p => p.visible = false);
  qubits.forEach((q, i) => {
    const st = s.q[i]; const vis = s.show && i < s.n && st;
    let app = vis ? (s.appear ? s.appear(i) : 1) : 0; if (s.fade !== undefined) app *= s.fade;
    q.g.visible = app > 0.001; shadowDisc[i].visible = q.g.visible;
    if (!q.g.visible) return;
    const pad = QC.pads[i];
    const x = s.xoff + (i - (s.nf - 1) / 2) * s.spacing;
    const z = s.zf ? s.zf(i) : s.z;
    const bob = 0.04 * Math.sin(t * 1.3 + i * 0.9);
    q.g.position.set(x, 0.62 * s.scale + bob, z);
    const sc = s.scale * (app < 1 ? (0.2 + 0.8 * app) * (1 + 0.15 * Math.sin(app * Math.PI)) : 1);
    q.g.scale.setScalar(sc);
    q.g.quaternion.copy(cam.quaternion);
    pad.visible = true; pad.position.x = x; pad.position.z = z; pad.scale.setScalar(Math.max(0.01, sc));
    shadowDisc[i].position.set(x, 0.33, z); shadowDisc[i].material.opacity = 0.5 * app; shadowDisc[i].scale.setScalar(sc * 1.4);
    const u = q.core.material.uniforms; u.uT.value = shaderT; u.uCloud.value = st.cloud;
    u.uCol.value.copy(st.bit === 1 ? COL1 : COL0);
    let glow = 1; if (st.ring >= 0 && st.ring < 1) glow = 1 + 1.6 * (1 - st.ring);
    if (s.reject) glow *= 1 - 0.55 * s.reject;
    u.uGlow.value = glow * app;
    q.rimM.material.uniforms.uO.value = app; q.shell.material.opacity = 0.16 * app;
    if (st.ring >= 0 && st.ring < 1) { const r = st.ring; q.ring.scale.setScalar(lerp(1.8, 0.95, sm(r))); q.ring.material.opacity = (1 - r) * 0.7; q.flash.material.opacity = (1 - r) * 0.55; q.flash.scale.setScalar(1.0 + 1.6 * (1 - r)); }
    else { q.ring.material.opacity = 0; q.flash.material.opacity = 0; }
    const lab = st.cloud > 0.5 ? '?' : String(st.bit === -1 ? 0 : st.bit);
    q.label.set(lab, st.cloud > 0.5 ? '#9aa4b2' : (st.bit === 1 ? '#ffb27a' : '#a9c1ff'));
    q.label.material.opacity = app * (s.reject ? 1 - 0.5 * s.reject : 1);
    // place values (binary -> decimal)
    if (s.places === 'live') {
      const k = s.n - 1 - i, pv = 2 ** k;
      q.place.set(String(pv), s.placeHot?.[i] ? '#ffb27a' : '#e6e9ef', '700 72px ui-monospace, DejaVu Sans Mono, Menlo, monospace');
      q.place.material.opacity = (s.placeOpacity ?? 1) * (s.placeDim?.[i] ? 0.35 : 1); q.place.visible = true;
    } else if (s.places) {
      const k = 6 - i, pv = 1 << k, lit = ramp(t, PLACE_T(k), PLACE_T(k) + 0.25);
      const one = bitsOf(A)[i] === 1;
      const sumIdx = [0, 4, 5].indexOf(i); // places 64, 4, 2 of A = 1000110
      const hot = one && sumIdx >= 0 && t >= SUM_T[sumIdx];
      q.place.set(String(pv), hot ? '#ffb27a' : (lit > 0.5 ? '#e6e9ef' : '#5b6476'), '700 72px ui-monospace, DejaVu Sans Mono, Menlo, monospace');
      q.place.material.opacity = ramp(t, 126.5, 127.2) * (one || t < SUM_T[0] ? 1 : 0.35);
      q.place.visible = true;
    } else q.place.visible = false;
  });
  return s;
}

// ---------- overlays ----------
const ov = {};
['eyebrow', 'tag', 'info', 'slider', 'big', 'sum', 'btn', 'rew', 'card', 'sub', 'title', 'hint'].forEach(k => ov[k] = overlayRoot.querySelector(`[data-ov=${k}]`));
const html = (el, h) => { if (el._h !== h) { el.innerHTML = h; el._h = h; } };
const op = (el, o) => { el.style.opacity = o.toFixed(3); };
function overlays(t) {
  op(ov.eyebrow, t > 18 && t < 186.5 ? 1 : 0);
  if (t >= 193.2) { op(ov.tag, 1 - ramp(t, 193.2, HANDOFF_END)); }
  op(ov.title, Math.max(win(t, 5.5, 11.6, 0.6), opts.burnSubs ? win(t, 193.0, END + 1, 0.8) : 0));
  html(ov.title, t < 100 ? '<b>Before the Bit</b><i>CHECKPOINT 06 · A NUMBER NOBODY DECIDED</i>' : '<b>Before the Bit</b><i>YOUR NUMBER · MADE BY NOBODY</i>');
  // corner tag
  let tag = 'SIMULATION · EXAMPLE RUN';
  if (t >= 18 && t < 25) tag = 'SIMULATION · PRNG';
  else if (t >= 45 && t < 60) tag = 'QUOTE · 1951';
  else if (t >= 25 && t < 45) tag = 'SIMULATION · PRNG';
  else if (t >= 60 && t < 110) tag = 'SIMULATION';
  else if (t >= 142 && t < 162) tag = 'SIMULATION · EXAMPLE RUN · RANGE 1–100';
  html(ov.tag, tag);
  // subtitles (burned in)
  const s = opts.burnSubs && SUBS.find(s => t >= s[0] && t < s[1]);
  if (s) { const tx = s[2].startsWith(F) ? `<i>Friend: ${s[2].slice(F.length)}</i>` : s[2].replace(/\n/g, '<br>'); html(ov.sub, tx); op(ov.sub, Math.min(1, (t - s[0]) / 0.12, (s[1] - t) / 0.12)); } else op(ov.sub, 0);
  // hook number
  if (t < 5.2) { const tt = t < 4 ? t : Math.max(0, 4 - (t - 4) * 4.2); html(ov.big, `<small>EXAMPLE RUN</small><b>${val(A)}</b>`); op(ov.big, ramp(tt, 3.25, 3.55)); }
  else op(ov.big, 0);
  op(ov.rew, t >= 4.0 && t < 5.2 ? (0.6 + 0.4 * Math.sin(t * 30)) * win(t, 4.0, 5.2, 0.1) : 0);
  // info panel
  let info = null, io = 0;
  if (t >= 25 && t < 45) { info = `<b>Seed: 2026</b><small>PRNG · PCG32 · a recipe for numbers<br>same seed <em>→</em> same number, every time</small>`; io = win(t, 25.4, 45); }
  else if (t >= 92 && t < 110) { info = `<b>Hadamard gate</b><small>a definite <em>0</em> goes in<br>an even mix of <em>0</em> and <em>1</em> comes out<br>(no hidden answer inside)</small>`; io = win(t, 92.0, 110); }
  else if (t >= 119.4 && t < 126) { info = `<b>Measurement</b><small>each qubit gives one 0 or one 1<br>the odds: <em>50% / 50%</em><br>(this video: a simulated example)</small>`; io = win(t, 119.4, 126); }
  else if (t >= 142 && t < 162) { info = `<b>Range: 1 to 100</b><small>7 qubits give 0 to 127<br>keep 0–99, then add 1 <em>→</em> 1–100<br>anything else: throw it away,<br>measure again</small>`; io = win(t, 142.4, 162); }
  if (info) html(ov.info, info); op(ov.info, io);
  // qubit slider
  if (t >= 60 && t < 88) {
    let n = 1; if (t >= 71.0 && t < 77.0) n = 0; else if (t >= 77.0) n = 2 + Math.min(5, Math.floor((t - 77.0) / 1.2));
    const fr = n / 12;
    ov.slider.querySelector('.fill').style.width = (fr * 100) + '%'; ov.slider.querySelector('.knob').style.left = (fr * 100) + '%';
    html(ov.slider.querySelector('.val'), `${n} qubit${n === 1 ? '' : 's'}`);
    html(ov.slider.querySelector('.out'), n === 0 ? `possible answers: <em>1</em> (always 0)<br>randomness: <em>0 bits</em>` : `possible answers: 2<sup>${n}</sup> = <em>${2 ** n}</em><br>randomness: <em>${n} bit${n === 1 ? '' : 's'}</em>`);
    op(ov.slider, win(t, 60.4, 88));
  } else op(ov.slider, 0);
  // measure button
  if (t >= 110.4 && t < 114.2) { op(ov.btn, win(t, 110.4, 114.2, 0.3)); const p = t >= PRESS && t < PRESS + 0.25; ov.btn.style.transform = `translateX(-50%) scale(${p ? 0.93 : 1})`; ov.btn.style.boxShadow = p ? '0 0 60px rgba(255,190,130,.95)' : '0 0 30px rgba(240,136,62,.6)'; }
  else op(ov.btn, 0);
  // sums
  let sum = null, so = 0;
  if (t >= SUM_T[0] && t < 142) { const parts = ['64', '4', '2'].slice(0, t >= SUM_T[2] ? 3 : t >= SUM_T[1] ? 2 : 1); sum = parts.join(' + ') + (t >= SUM_T[3] ? ` = <span>${val(A)}</span>` : ''); so = win(t, SUM_T[0], 142); }
  else if (t >= R1_T(6) + 0.2 && t < 153) { sum = `${R1} → <span>${val(R1)}</span>` + (t >= REJECT ? ' <b style="color:#ff6b6b">✗ outside 1–100</b>' : ''); so = win(t, R1_T(6) + 0.2, 153, 0.3); }
  else if (t >= R2_T(6) + 0.2 && t < 162) { sum = `${R2} → ${val(R2)}` + (t >= ACCEPT ? ` <b style="color:#7ee2a8">✓</b> → ${val(R2)} + 1 = <span>${val(R2) + 1}</span>` : ''); so = win(t, R2_T(6) + 0.2, 162, 0.3); }
  if (sum) html(ov.sum, sum); op(ov.sum, so);
  // result card
  if (t >= CARD) { html(ov.card.querySelector('.n'), String(val(Q3))); html(ov.card.querySelector('.bits'), Q3); html(ov.card.querySelector('.m'), '7 qubits · 128 possible answers · 7 bits of randomness<br>EXAMPLE RUN · SIMULATION (in the app: your own run)'); op(ov.card, win(t, CARD, 193.2, 0.6)); ov.card.style.transform = `translate(-50%,-50%) scale(${lerp(0.92, 1, ramp(t, CARD, CARD + 0.6))})`; }
  else op(ov.card, 0);
  op(ov.hint, 0);
}

// ---------- 3D labels for the rerun split ----------
const qNum = textSprite(0.9, 512, 160); qNum.position.set(1.8, 2.3, 0.6); scene.add(qNum);
const qCap = textSprite(0.3, 512, 96); qCap.set('QUBITS · no seed', '#9aa4b2', '500 48px ui-monospace, DejaVu Sans Mono, Menlo, monospace'); qCap.position.set(1.8, 3.0, 0.6); scene.add(qCap);
const rejectX = textSprite(2.6, 256, 256); rejectX.set('✗', '#ff6b6b', '700 220px Inter, system-ui, sans-serif'); rejectX.position.set(0, 0.7, 1.2); scene.add(rejectX);

let live = null;   // set by the sandbox after the handoff: () => liveState
function renderAt(t, clock = t) {
  shaderT = clock;
  setCam(t);
  const L = live && t >= HANDOFF_END ? live(clock) : null;
  const qs = applyQubits(t, L && L.qubits);
  // microwave pulses down the coax lines = the Hadamard gate on real hardware
  for (let c = 0; c < 12; c++) QC.pulse(c, -1);
  if (L && L.pulses) L.pulses.forEach((u, c) => QC.pulse(c, u));
  else if (t >= 88 && t < 110) for (let i = 0; i < 7; i++) QC.pulse(Math.round(i * 11 / 6), (t - (GATE_T(i) - 0.7)) / 1.2);
  QC.group.visible = t < 5.2 || t >= 60;
  gate.visible = t >= 88 && t < 110; slab.material.opacity = 0.18 * ramp(t, 88.3, 89.2); edgeMat.opacity = 0.9 * ramp(t, 88.3, 89.2);
  gateH.material.opacity = ramp(t, 88.6, 89.4); gateName.material.opacity = ramp(t, 92.0, 92.6);
  slab.material.emissiveIntensity = 0.15 + 0.6 * Math.max(0, ...[...Array(7)].map((_, i) => Math.max(0, 1 - Math.abs(t - GATE_T(i) - 0.6) / 0.3)));
  machine.visible = (t >= 25 && t < 45) || (t >= 162 && t < 176) || !!(L && L.prng);
  if (L && L.prng) machine.position.set(-7.4, 0, 0.6); else if (t < 100) machine.position.set(-14, 0, 0); else machine.position.set(-5.6, 0, 0.3);
  const prints = t < 100 ? PRINTS.slice(0, 3) : PRINTS.slice(3);
  const last = prints.filter(p => t >= p).pop();
  const running = prints.some(p => t >= p - 0.8 && t < p);
  gear.rotation.z = prints.reduce((a, p) => a + Math.max(0, Math.min(t, p) - (p - 0.8)), 0) * 9;
  if (L && L.prng) { drawDisplay(L.prng.value, L.prng.flash || 0, !!L.prng.running, L.prng.seed); gear.rotation.z = (L.prng.spin || 0); }
  else drawDisplay(last !== undefined ? PRNG_VAL : null, last !== undefined ? Math.max(0, 1 - (t - last) / 0.5) : 0, running);
  mLabel.material.opacity = 1;
  clipScene(t); quoteScene(t);
  stations.visible = t >= 176; stations.children.forEach((s, i) => { s.scale.setScalar(ramp(t, 178 + i * 0.7, 179 + i * 0.7)); });
  // rerun quantum number sprite
  qNum.visible = qCap.visible = t >= 162 && t < 176;
  if (qNum.visible) { const done2 = t >= Q2_T(6) && t < 168.2, done3 = t >= Q3_T(6); qNum.set(done3 ? String(val(Q3)) : done2 ? String(val(Q2)) : '?', done2 || done3 ? '#ffffff' : '#5b6476', '700 130px Inter, system-ui, sans-serif'); qCap.material.opacity = 1; }
  rejectX.visible = !!qs.reject; if (qs.reject) rejectX.material.opacity = qs.reject;
  if (L) { qNum.visible = qCap.visible = rejectX.visible = false; stations.visible = true; }
  overlays(t);
  composer.render();
}

function resize(w, h) {
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(w, h, false); composer.setPixelRatio?.(renderer.getPixelRatio()); composer.setSize(w, h);
  cam.aspect = w / h; cam.updateProjectionMatrix();
}
function dispose() { renderer.dispose(); scene.traverse(o => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => { x.map?.dispose?.(); x.dispose?.(); }); }); }
renderAt(100); renderAt(0);
return {
  renderAt, resize, dispose, directorPose, shotIndex,
  setCameraMode(m) { camMode = m; },
  setLive(fn) { live = fn; },
  quantumComputer: QC, NQ,
  camera: cam, scene, renderer,
  qubits, gate, machine, stations,   // shared models: the live sandbox reuses these exact objects
  meta: { end: END, prng: PRNG_VAL, runs: { A, R1, R2, Q2, Q3 }, home: HOME, handoffEnd: HANDOFF_END },
};
}
