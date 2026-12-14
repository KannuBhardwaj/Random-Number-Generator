import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { build, subtitleCues } from './timeline.js';
import { stats } from './stats.js';
import { DATA } from './data.js';

const OV_CSS = '\n.bb5-ov [data-k="eyebrow"]{position:absolute;left:48px;top:46px;font:500 15px \'DejaVu Sans Mono\',Menlo,Consolas,monospace;letter-spacing:.18em;color:#f0883e;opacity:0}\n.bb5-ov [data-k="tag"]{position:absolute;right:40px;top:38px;font:500 13px \'DejaVu Sans Mono\',Menlo,Consolas,monospace;letter-spacing:.12em;color:#9aa4b2;border:1px solid #2a3140;padding:6px 10px;border-radius:6px;background:rgba(11,13,18,.6);opacity:0}\n.bb5-ov [data-k="sub"]{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);max-width:820px;text-align:center;font:500 27px/1.35 Inter,system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.74);padding:8px 18px;border-radius:8px;opacity:0;white-space:pre-line}\n.bb5-ov [data-k="ask"]{position:absolute;left:50%;top:92px;transform:translateX(-50%);min-width:520px;text-align:center;background:rgba(14,17,25,.88);border:1px solid #2a3140;border-radius:14px;padding:16px 26px 18px;opacity:0}\n.bb5-ov [data-k="ask"] .eb{font:600 12px \'DejaVu Sans Mono\',Menlo,Consolas,monospace;letter-spacing:.22em;color:#f0883e}\n.bb5-ov [data-k="ask"] .q{font:600 26px Inter,system-ui,sans-serif;color:#e6e9ef;margin:8px 0 14px}\n.bb5-ov [data-k="ask"] .opts{display:flex;gap:12px;justify-content:center}\n.bb5-ov [data-k="ask"] .opt{font:600 20px \'DejaVu Sans Mono\',Menlo,Consolas,monospace;color:#cfd6e2;border:1px solid #3a4356;border-radius:9px;padding:8px 18px;min-width:44px;background:#121620}\n.bb5-ov [data-k="ask"] .opt.hot{border-color:#f0883e;color:#fff;background:#3a2413;box-shadow:0 0 18px rgba(240,136,62,.55)}\n.bb5-ov [data-k="ask"] .bar{height:3px;background:#2a3140;border-radius:2px;margin-top:16px;overflow:hidden}\n.bb5-ov [data-k="ask"] .bar i{display:block;height:100%;background:#f0883e;width:0}\n.bb5-ov [data-k="ask"] .hint{font:500 12px \'DejaVu Sans Mono\',Menlo,Consolas,monospace;letter-spacing:.14em;color:#7c8698;margin-top:8px}\n.bb5-ov [data-k="sizes"]{position:absolute;left:48px;top:76px;font:600 15px \'DejaVu Sans Mono\',Menlo,Consolas,monospace;color:#5b6476;opacity:0;letter-spacing:.06em}\n.bb5-ov [data-k="sizes"] span{display:inline-block;border:1px solid #2a3140;border-radius:7px;padding:5px 11px;margin-right:8px}\n.bb5-ov [data-k="sizes"] span.on{color:#fff;border-color:#f0883e;background:#3a2413}\n.bb5-ov [data-k="sizes"] b{font-weight:500;color:#7c8698;margin-right:10px;letter-spacing:.18em;font-size:12px}\n.bb5-ov [data-k="big"]{position:absolute;left:0;right:0;top:96px;text-align:center;opacity:0;padding:22px 0 26px;background:linear-gradient(90deg,rgba(11,13,18,0),rgba(11,13,18,.82) 18%,rgba(11,13,18,.82) 82%,rgba(11,13,18,0))}\n.bb5-ov [data-k="big"] .l1{font:700 44px/1.2 Inter,system-ui,sans-serif;color:#e6e9ef;letter-spacing:-.01em}\n.bb5-ov [data-k="big"] .l2{font:600 44px/1.2 Inter,system-ui,sans-serif;color:#f0883e;margin-top:10px;letter-spacing:-.01em}\n.bb5-ov [data-k="title"]{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;background:#0b0d12}\n.bb5-ov [data-k="title"] b{font:700 64px Inter,system-ui,sans-serif;color:#e6e9ef;letter-spacing:-.01em}\n.bb5-ov [data-k="title"] i{font:500 16px \'DejaVu Sans Mono\',Menlo,Consolas,monospace;color:#f0883e;letter-spacing:.2em;margin-top:14px;font-style:normal}\n.bb5-ov [data-k="title"] small{font:400 15px Inter,system-ui,sans-serif;color:#7c8698;margin-top:28px}\n.bb5-ov [data-k="flash"]{position:absolute;inset:0;background:#fff;opacity:0;mix-blend-mode:screen}\n.bb5-ov{position:absolute;left:0;top:0;width:1280px;height:720px;transform-origin:0 0;pointer-events:none;font-family:Inter,system-ui,sans-serif;overflow:hidden}\n';
const OV_HTML = '\n<div data-k="eyebrow">CHECKPOINT 05 · THE PERFECT FAKE</div>\n<div data-k="tag"></div>\n<div data-k="sizes"><b>SAMPLE</b><span>16</span><span>256</span><span>4,096</span></div>\n<div data-k="ask"><div class="eb">PREDICT FIRST</div><div class="q"></div><div class="opts"></div><div class="bar"><i></i></div><div class="hint">PAUSE AND GUESS</div></div>\n<div data-k="big"><div class="l1"></div><div class="l2"></div></div>\n<div data-k="sub"></div>\n<div data-k="flash"></div>\n<div data-k="title"><b>Before the Bit</b><i>CHECKPOINT 05 · THE PERFECT FAKE</i><small>Next: a bit with no seed at all</small></div>\n';

/** Build the checkpoint 5 cutscene inside `root`. opts: {width,height,pixelRatio,interactive,subtitles,onFreeChange} */
export async function createCutscene(opts = {}) {
const root = opts.root;
await Promise.all(['600 20px Inter, system-ui, sans-serif', '700 20px Inter, system-ui, sans-serif', '500 20px "DejaVu Sans Mono", Menlo, Consolas, monospace', '700 20px "DejaVu Sans Mono", Menlo, Consolas, monospace'].map(f => document.fonts.load(f).catch(() => null)));

if (!document.getElementById('bb5-css')) { const st = document.createElement('style'); st.id = 'bb5-css'; st.textContent = OV_CSS; document.head.appendChild(st); }
const ovEl = document.createElement('div'); ovEl.className = 'bb5-ov'; ovEl.innerHTML = OV_HTML; root.appendChild(ovEl); if (getComputedStyle(root).position === 'static') root.style.position = 'relative';
const W = 1280, H = 720, VW = opts.width || root.clientWidth || 1280, VH = opts.height || root.clientHeight || 720, ORANGE = 0xf0883e, OR = '#f0883e', INK = '#e6e9ef', DIM = '#7c8698', COOL = '#9fb3d1';
const TL = build(), C = TL.cues, B = Object.fromEntries(TL.blocks.map(b => [b.id, b]));
const SUBS = subtitleCues(TL.says);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const win = (t, a, b, f = 0.4) => clamp((t - a) / f) * clamp((b - t) / f);   // fade in at a, out at b
const backOut = x => { x = clamp(x); const c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

// ---------------- renderer / scene
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(opts.pixelRatio || 1); renderer.setSize(VW, VH);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
root.prepend(renderer.domElement); renderer.domElement.style.touchAction = 'none';
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0d12); scene.fog = new THREE.Fog(0x0b0d12, 14, 30);
const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
const cam = new THREE.PerspectiveCamera(38, VW / VH, 0.1, 100);
let free = false, blend = null, freeK = 0, subsOn = opts.subtitles !== false; const endCard = opts.endCard !== false; const demo = { active: false };
const controls = opts.interactive ? new OrbitControls(cam, renderer.domElement) : null;
if (controls) { controls.enableDamping = true; controls.dampingFactor = 0.08; controls.screenSpacePanning = true; controls.minDistance = 1.5; controls.maxDistance = 32; controls.zoomToCursor = true;
  controls.addEventListener('start', () => { free = true; blend = null; opts.onFreeChange?.(true); }); }
const yawTo = o => { const p = new THREE.Vector3(); o.getWorldPosition(p); return Math.atan2(cam.position.x - p.x, cam.position.z - p.z); };
const faceCam = (g, base) => { g.rotation.y = lerp(base, yawTo(g), freeK); };
scene.add(new THREE.HemisphereLight(0x8fa6c8, 0x0b0d12, 0.6));
const key = new THREE.DirectionalLight(0xfff4e8, 2.1); key.position.set(-5, 9, 7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 40 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4; scene.add(key);
const fill = new THREE.SpotLight(0xffb27a, 18, 26, 0.6, 0.7, 1.6); fill.position.set(6, 6, 6); fill.target.position.set(0, -1, 0); scene.add(fill, fill.target);
const rim = new THREE.DirectionalLight(0x6f8cff, 0.9); rim.position.set(6, 2, -6); scene.add(rim);
// faint floor grid for depth
const floorTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d'); c.fillStyle = '#8a8a8a'; c.fillRect(0, 0, 512, 512);
  let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 9000; i++) { const v = 110 + rnd() * 60; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(rnd() * 512, rnd() * 512, 2, 2); }
  c.strokeStyle = 'rgba(40,40,40,.9)'; c.lineWidth = 3; for (let i = 0; i <= 512; i += 128) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 512); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(512, i); c.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 20); return t; })();
const floorM = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshPhysicalMaterial({ color: 0x0c0f15, roughness: 0.42, roughnessMap: floorTex, metalness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.25 }));
floorM.rotation.x = -Math.PI / 2; floorM.position.y = -2.6; floorM.receiveShadow = true; scene.add(floorM);
// dust particles for depth
{ const n = 600, pos = new Float32Array(n * 3); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { pos[i * 3] = (r() - .5) * 40; pos[i * 3 + 1] = (r() - .3) * 14; pos[i * 3 + 2] = (r() - .7) * 40; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0x3a4660, size: 0.04, transparent: true, opacity: 0.7 }))); }

// ---------------- helpers
function track(group) { const mats = []; group.traverse(o => { if (o.material) for (const m of [].concat(o.material)) { m.transparent = true; m.userData.base ??= m.opacity; mats.push(m); } }); group.userData.mats = [...new Set(mats)]; return group; }
function alpha(group, a) { group.visible = a > 0.005; for (const m of group.userData.mats) m.opacity = m.userData.base * a; }
function canvasPlane(w, h, ppu = 170) {
  const cv = document.createElement('canvas'); cv.width = Math.round(w * ppu); cv.height = Math.round(h * ppu);
  const ctx = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, alphaTest: 0.02 }));
  let last = null;
  return { mesh, ctx, cv, ppu, draw(keyStr, fn) { if (keyStr === last) return; last = keyStr; ctx.clearRect(0, 0, cv.width, cv.height); fn(ctx, cv.width, cv.height); tex.needsUpdate = true; } };
}
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
// glass display slab with a thin brushed-metal bezel behind a canvas panel
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0b0f17, metalness: 0.15, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: 0.78, envMapIntensity: 1.6, ior: 1.5, specularIntensity: 1 });
const bezelMat = new THREE.MeshPhysicalMaterial({ color: 0x6d7686, metalness: 1, roughness: 0.32, clearcoat: 0.4 });
function glassify(mesh, w, h, d = 0.07) {
  const slab = new THREE.Mesh(new RoundedBoxGeometry(w + 0.06, h + 0.06, d, 4, 0.03), glassMat.clone()); slab.position.z = -d / 2 - 0.006; slab.castShadow = true; mesh.add(slab);
  const bz = new THREE.Mesh(new RoundedBoxGeometry(w + 0.12, h + 0.12, d * 0.6, 4, 0.04), bezelMat.clone()); bz.position.z = -d - 0.02; bz.castShadow = true; mesh.add(bz);
  return mesh;
}
function panelBg(ctx, w, h, a = 0.42) { rrect(ctx, 3, 3, w - 6, h - 6, 26); ctx.fillStyle = `rgba(16,20,29,${a})`; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(90,104,130,.55)'; ctx.stroke(); }
const heat = s => { const k = clamp(s / 0.5); const a = [20, 25, 37], b = [240, 136, 62]; return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`; };
const fmt = n => n.toLocaleString('en-US');

// ---------------- stream of bit tiles
const faceTex = {};
for (const sym of ['?', '0', '1']) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  const bg = sym === '?' ? '#161b26' : sym === '0' ? '#16202e' : '#2b190c', fg = sym === '?' ? '#5b6476' : sym === '0' ? COOL : OR;
  c.fillStyle = bg; c.fillRect(0, 0, 128, 128); c.strokeStyle = sym === '1' ? 'rgba(240,136,62,.7)' : 'rgba(120,135,160,.45)'; c.lineWidth = 6; rrect(c, 6, 6, 116, 116, 18); c.stroke();
  c.fillStyle = fg; c.font = '700 76px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sym, 64, 70);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; faceTex[sym] = t;
}
const faceMat = Object.fromEntries(Object.entries(faceTex).map(([k, t]) => [k, new THREE.MeshBasicMaterial({ map: t, toneMapped: k !== '1' ? true : false, color: k === '1' ? new THREE.Color(1.25, 1.25, 1.25) : 0xffffff })]));
const sideMat = new THREE.MeshPhysicalMaterial({ color: 0x39414f, metalness: 0.9, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 });
const tileGeo = new RoundedBoxGeometry(0.5, 0.5, 0.14, 3, 0.035);
const NT = 48, tiles = [];
const stream = new THREE.Group(); scene.add(stream);
for (let i = 0; i < NT; i++) { const mats = [sideMat, sideMat, sideMat, sideMat, faceMat['?'], sideMat]; const m = new THREE.Mesh(tileGeo, mats.map(x => x.clone())); m.userData.faces = Object.fromEntries(Object.entries(faceMat).map(([k, v]) => [k, v.clone()])); stream.add(m); tiles.push(m); }
track(stream); tiles.forEach(m => Object.values(m.userData.faces).forEach(f => { f.transparent = true; }));
const ghostMat = new THREE.MeshBasicMaterial({ map: faceTex['1'], transparent: true, opacity: 0.0, toneMapped: false, color: new THREE.Color(1.3, 1.3, 1.3) });
const ghost = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), ghostMat); scene.add(ghost);
const ghostRing = new THREE.Mesh(new THREE.RingGeometry(0.33, 0.36, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(ORANGE).multiplyScalar(2), transparent: true, opacity: 0, toneMapped: false })); scene.add(ghostRing);
const HEAD = new THREE.Vector3(1.6, -1.55, 1.6);
const pathAt = u => new THREE.Vector3(HEAD.x - u * 0.64, HEAD.y + 0.22 * Math.sin(u * 0.2) + u * 0.02, HEAD.z - u * 0.2);

// head count h(t) for the mystery stream
const b3 = C.sizes, sz16 = b3 + 0.0, sz256 = b3 + 0.9, sz4096 = b3 + 2.6;
const calls = [0, 1, 2].map(i => C.calls + 1.3 + i * 0.85);
const HK = [[0, 0], [C.streamIn, 0], [C.halfCount, 16], [sz256 - 0.1, 16 + 2 * (sz256 - 0.1 - C.halfCount)], [sz256 + 0.6, 262], [sz4096 - 0.1, 262 + 2 * (sz4096 - 0.7 - sz256)], [sz4096 + 1.0, 4100], [C.flipAll, 4100 + 2 * (C.flipAll - sz4096 - 1)]];
function headAt(t) {
  let h = HK[HK.length - 1][1];
  for (let i = 1; i < HK.length; i++) if (t < HK[i][0]) { const [t0, h0] = HK[i - 1], [t1, h1] = HK[i]; h = h0 + (h1 - h0) * clamp((t - t0) / Math.max(1e-6, t1 - t0)); break; }
  if (t >= C.flipAll) { h = Math.floor(HK[HK.length - 1][1]); for (const c of calls) h += ease((t - c) / 0.45); }
  return h;
}
const H0 = Math.floor(HK[HK.length - 1][1]); // even/odd check for the call sequence
const sampleSize = t => t < sz256 ? 16 : t < sz4096 ? 256 : 4096;
const histN = t => Math.min(Math.floor(headAt(t)), sampleSize(t));

// ---------------- histogram panel (3D bars on a floating panel)
const hist = new THREE.Group(); hist.position.set(-2.7, 0.75, -0.6); hist.rotation.y = 0.3; scene.add(hist);
const HP = canvasPlane(3.4, 3.0); hist.add(HP.mesh);
const BASE = -0.3, H50 = 0.85;
const barMat = [new THREE.MeshPhysicalMaterial({ color: 0x5f7aa3, emissive: 0x1a2638, metalness: 0.2, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.3 }),
                new THREE.MeshPhysicalMaterial({ color: ORANGE, emissive: 0x2a1204, metalness: 0.2, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 })];
const bars = [0, 1].map(i => { const m = new THREE.Mesh(new RoundedBoxGeometry(0.72, 1, 0.42, 3, 0.05), barMat[i]); m.position.set(i ? 0.72 : -0.72, BASE, 0.26); hist.add(m); return m; });
glassify(HP.mesh, 3.4, 3.0); track(hist);
function drawHist(n, s, entA, note) {
  HP.draw(`${n}|${s.zeros}|${entA.toFixed(2)}|${note}`, (c, w, h) => {
    panelBg(c, w, h); const P = HP.ppu, Y = y => h / 2 - y * P, X = x => w / 2 + x * P;
    c.font = '600 20px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = OR; c.textAlign = 'left'; c.fillText('HISTOGRAM', 34, 50);
    c.font = '500 17px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = DIM; c.fillText('how many of each', 34, 76);
    c.textAlign = 'right'; c.font = '600 20px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = INK; c.fillText(`n = ${fmt(n)} bits`, w - 34, 50);
    // 50% line
    c.setLineDash([10, 8]); c.strokeStyle = 'rgba(230,233,239,.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(-1.5), Y(BASE + H50)); c.lineTo(X(1.5), Y(BASE + H50)); c.stroke(); c.setLineDash([]);
    c.textAlign = 'left'; c.font = '500 15px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = DIM; c.fillText('50%', X(1.18), Y(BASE + H50) - 8);
    c.strokeStyle = 'rgba(140,152,175,.6)'; c.beginPath(); c.moveTo(X(-1.5), Y(BASE)); c.lineTo(X(1.5), Y(BASE)); c.stroke();
    c.textAlign = 'center';
    [[-0.72, '0', s.zeros, COOL], [0.72, '1', s.ones, OR]].forEach(([x, lab, cnt, col]) => {
      c.font = '700 40px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = col; c.fillText(lab, X(x), Y(BASE - 0.24));
      c.font = '500 19px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = INK; c.fillText(`${fmt(cnt)}  ·  ${n ? (100 * cnt / n).toFixed(1) : '0.0'}%`, X(x), Y(BASE - 0.44));
    });
    if (entA > 0) {
      c.globalAlpha = entA; const y0 = Y(-1.22);
      c.textAlign = 'left'; c.font = '600 16px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = DIM; c.fillText('ENTROPY · surprise per bit', 34, y0 - 12);
      rrect(c, 34, y0, w - 68 - 150, 18, 9); c.fillStyle = '#1b2130'; c.fill();
      rrect(c, 34, y0, (w - 68 - 150) * clamp(note === 'fill' ? s.H : 0), 18, 9); c.fillStyle = OR; c.fill();
      c.textAlign = 'right'; c.font = '700 22px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = INK; c.fillText(note === 'fill' ? `${s.H.toFixed(3)} bit` : '— bit', w - 34, y0 + 17);
      c.globalAlpha = 1;
    }
  });
}

function brushed() { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = '#777'; c.fillRect(0, 0, 512, 64);
  let r = 3; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 1400; i++) { const v = 90 + rnd() * 90; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(rnd() * 512, rnd() * 64, 40 + rnd() * 160, 1); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 8); return t; }
// ---------------- pair grid (2x2 columns, 3D)
const grid = new THREE.Group(); grid.position.set(2.85, -0.75, -0.6); grid.rotation.y = -0.32; scene.add(grid);
const plate = new THREE.Mesh(new RoundedBoxGeometry(2.9, 0.12, 2.9, 3, 0.04), new THREE.MeshPhysicalMaterial({ color: 0x1b2130, metalness: 0.95, roughness: 0.38, roughnessMap: brushed(), clearcoat: 0.5 })); plate.position.y = -0.06; grid.add(plate);
const GP = canvasPlane(2.9, 2.9, 150); GP.mesh.rotation.x = -Math.PI / 2; GP.mesh.position.y = 0.005; grid.add(GP.mesh);
const CELL = [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]]; // 00,01,10,11 : x = next bit, z = first bit
const HMAX = 1.9; // height for 50%
const colMats = CELL.map(() => new THREE.MeshPhysicalMaterial({ color: 0x3a4356, emissive: 0x000000, metalness: 0.25, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 }));
const cols = CELL.map(([x, z], i) => { const m = new THREE.Mesh(new RoundedBoxGeometry(0.92, 1, 0.92, 3, 0.05), colMats[i]); m.position.set(x, 0, z); grid.add(m); return m; });
const ghostCols = CELL.map(([x, z]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.92, HMAX / 2, 0.92), new THREE.MeshBasicMaterial({ color: 0x8fa6c8, transparent: true, opacity: 0.22, depthWrite: false })); m.position.set(x, HMAX / 4, z); grid.add(m); return m; });
const markMat = new THREE.LineDashedMaterial({ color: 0xc9d2e0, dashSize: 0.08, gapSize: 0.06, transparent: true, opacity: 0.8 });
CELL.forEach(([x, z]) => { const g = new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.02, 1.02)); g.rotateX(-Math.PI / 2); const l = new THREE.LineSegments(g, markMat); l.computeLineDistances(); l.position.set(x, HMAX / 2, z); grid.add(l); });
const GT = canvasPlane(3.2, 0.9); GT.mesh.position.set(0, 2.55, -1.3); grid.add(GT.mesh);
const pctLabels = CELL.map(() => { const p = canvasPlane(0.9, 0.42, 200); p.mesh.material.depthTest = false; p.mesh.renderOrder = 10; grid.add(p.mesh); return p; });
track(grid);
GP.draw('plate', (c, w, h) => {
  const P = GP.ppu, X = x => w / 2 + x * P, Z = z => h / 2 + z * P;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  ['00', '01', '10', '11'].forEach((lab, i) => { const [x, z] = CELL[i]; c.font = '700 34px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = i === 1 || i === 2 ? OR : '#8b95a5'; c.fillText(lab, X(x), Z(z + 0.6) + 2); });
  c.font = '600 19px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = DIM; c.fillText('next bit →', X(0), Z(-1.33));
  c.save(); c.translate(X(-1.33), Z(0)); c.rotate(-Math.PI / 2); c.fillText('first bit →', 0, 0); c.restore();
});
GT.draw('title', (c, w, h) => { c.textAlign = 'center'; c.font = '600 26px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = OR; c.fillText('PAIR GRID', w / 2, 52); c.font = '500 20px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = DIM; c.fillText('which bit comes after which · fair ≈ 25% each', w / 2, 92); });

// ---------------- coin (block 2, fully animated, no footage)
const coinG = new THREE.Group(); coinG.position.set(-0.6, 0.2, 0); scene.add(coinG);
function coinMaps(letter) {
  const S = 512, mk = () => { const cv = document.createElement('canvas'); cv.width = cv.height = S; return [cv, cv.getContext('2d')]; };
  const [cb, b] = mk(); // bump: rim, ring of dots, big letter, year
  b.fillStyle = '#000'; b.fillRect(0, 0, S, S); b.fillStyle = '#fff'; b.beginPath(); b.arc(S / 2, S / 2, S * 0.49, 0, 7); b.fill(); b.fillStyle = '#303030'; b.beginPath(); b.arc(S / 2, S / 2, S * 0.43, 0, 7); b.fill();
  b.fillStyle = '#d0d0d0'; for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; b.beginPath(); b.arc(S / 2 + Math.cos(a) * S * 0.39, S / 2 + Math.sin(a) * S * 0.39, 5, 0, 7); b.fill(); }
  b.font = `700 ${S * 0.42}px Inter, system-ui, sans-serif`; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillStyle = '#f0f0f0'; b.fillText(letter, S / 2, S * 0.5);
  b.font = `600 ${S * 0.06}px Inter, system-ui, sans-serif`; b.fillText(letter === 'H' ? 'HEADS' : 'TAILS', S / 2, S * 0.75); b.fillText('2026', S / 2, S * 0.25);
  const [cc, c] = mk(); const g = c.createRadialGradient(S * 0.4, S * 0.35, 10, S / 2, S / 2, S / 2); g.addColorStop(0, '#f3d18a'); g.addColorStop(1, '#b8862b'); c.fillStyle = g; c.fillRect(0, 0, S, S);
  const tb = new THREE.CanvasTexture(cb), tc = new THREE.CanvasTexture(cc); tc.colorSpace = THREE.SRGBColorSpace; return { map: tc, bumpMap: tb };
}
const reed = (() => { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 8; const c = cv.getContext('2d'); for (let x = 0; x < 1024; x += 8) { c.fillStyle = '#fff'; c.fillRect(x, 0, 4, 8); c.fillStyle = '#222'; c.fillRect(x + 4, 0, 4, 8); } return new THREE.CanvasTexture(cv); })();
const coinSide = new THREE.MeshPhysicalMaterial({ color: 0xd8a64a, metalness: 1, roughness: 0.3, bumpMap: reed, bumpScale: 2, clearcoat: 0.6 });
const faceM = l => { const m = coinMaps(l); return new THREE.MeshPhysicalMaterial({ ...m, color: 0xffffff, metalness: 1, roughness: 0.26, bumpScale: 3.5, clearcoat: 0.8, clearcoatRoughness: 0.1 }); };
const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.07, 128), [coinSide, faceM('H'), faceM('T')]); coin.castShadow = true;
coinG.add(coin);
const TP = canvasPlane(2.6, 1.5); TP.mesh.position.set(2.1, 0.55, -0.3); TP.mesh.rotation.y = -0.25; coinG.add(TP.mesh);
glassify(TP.mesh, 2.6, 1.5); track(coinG);
const tallyTot = t => Math.round(100 * ease((t - C.coin - 0.3) / 3.0));
function drawTally(n) {
  const heads = Math.round(n * 0.52 - (n % 3 === 1 ? 0.6 : 0)), tails = n - heads;
  TP.draw('' + n, (c, w, h) => { panelBg(c, w, h); c.font = '600 18px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = OR; c.textAlign = 'left'; c.fillText(`${n} FLIPS`, 30, 44);
    [[heads, 'Heads', 95], [tails, 'Tails', 175]].forEach(([k, lab, y]) => { c.font = '600 22px Inter, system-ui, sans-serif'; c.fillStyle = INK; c.fillText(lab, 30, y + 8);
      const bw = (w - 220) * k / 60; rrect(c, 120, y - 12, Math.max(4, bw), 26, 8); c.fillStyle = lab === 'Heads' ? OR : '#5f7aa3'; c.fill();
      c.font = '700 22px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = INK; c.textAlign = 'right'; c.fillText(String(k), w - 24, y + 8); c.textAlign = 'left'; });
    c.font = '500 15px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = DIM; c.fillText('about 50 / 50, never exactly', 30, h - 22); });
}

// ---------------- story (block 4): terminal, padlock, key space
const story = new THREE.Group(); story.position.set(0, 0.9, -14); scene.add(story);
const TERM = canvasPlane(4.2, 2.7); TERM.mesh.position.set(-1.9, 0, 0); TERM.mesh.rotation.y = 0.18; story.add(TERM.mesh);
const lockG = new THREE.Group(); lockG.position.set(2.3, -0.2, 0.2); story.add(lockG);
const lockMat = new THREE.MeshPhysicalMaterial({ color: 0xd3d9e2, metalness: 1, roughness: 0.18, clearcoat: 0.6 });
const lockBody = new THREE.Mesh(new RoundedBoxGeometry(1.3, 1.05, 0.45, 6, 0.12), new THREE.MeshPhysicalMaterial({ color: 0xc8963a, metalness: 1, roughness: 0.28, roughnessMap: brushed(), clearcoat: 0.7, clearcoatRoughness: 0.12 })); lockBody.castShadow = true; lockG.add(lockBody);
const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 20, 48, Math.PI), lockMat); shackle.position.y = 0.52; lockG.add(shackle);
const legs = [-0.42, 0.42].map(x => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.35, 20), lockMat); m.position.set(x, 0.52 - 0.17, 0); shackle.add(m); m.position.y = -0.17; return m; });
const khShape = new THREE.Shape(); khShape.absarc(0, 0.04, 0.085, 0, Math.PI * 2); const khSlot = new THREE.Shape(); khSlot.moveTo(-0.04, 0.02); khSlot.lineTo(0.04, 0.02); khSlot.lineTo(0.06, -0.2); khSlot.lineTo(-0.06, -0.2);
const keyhole = new THREE.Group(); [khShape, khSlot].forEach(sh => { const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 32), new THREE.MeshBasicMaterial({ color: 0x050608 })); m.position.z = 0.236; keyhole.add(m); }); keyhole.position.y = 0.02; lockG.add(keyhole);
const plateRing = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 16, 48), lockMat); plateRing.position.set(0, 0.06, 0.232); lockG.add(plateRing);
// key space: 32x32 cells (each = 32 keys) -> 32,768
const KG = 32, keyCells = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 0.03), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), KG * KG);
keyCells.position.set(2.3, -0.1, 0.1); story.add(keyCells);
{ const m = new THREE.Matrix4(); for (let i = 0; i < KG * KG; i++) { m.setPosition(((i % KG) - KG / 2 + 0.5) * 0.075, (KG / 2 - Math.floor(i / KG) - 0.5) * 0.075, 0); keyCells.setMatrixAt(i, m); keyCells.setColorAt(i, new THREE.Color(0x2a3140)); } }
glassify(TERM.mesh, 4.2, 2.7); track(story);
const hexKey = (() => { let s = ''; for (let i = 0; i < 40; i++) s += '0123456789abcdef'[(DATA.prng[i * 4] * 8 + DATA.prng[i * 4 + 1] * 4 + DATA.prng[i * 4 + 2] * 2 + DATA.prng[i * 4 + 3])]; return s.match(/.{4}/g).join(' '); })();
function drawTerm(t) {
  const st = C.story, kl = C.keysLook, kt = C.keysTry, se = C.storyEnd;
  const lines = [];
  lines.push([st + 0.2, '$ make-keys        # a crypto library, 2006', INK]);
  lines.push([st + 1.6, '-   mix in random input #1     (line removed)', '#ff6b6b', true]);
  lines.push([st + 2.3, '-   mix in random input #2     (line removed)', '#ff6b6b', true]);
  lines.push([st + 3.4, '✓ warning silenced', '#7ee2a8']);
  lines.push([kl + 0.3, '2006 → 2008  new key:', DIM]);
  lines.push([kl + 0.3, '  ' + hexKey.slice(0, 29), OR]);
  lines.push([kl + 1.2, '  looks random ✓', '#7ee2a8']);
  const tried = Math.round(32768 * ease((t - kt - 1.2) / 3.0));
  lines.push([kt + 0.3, 'possible keys:  32,768', INK]);
  lines.push([kt + 1.2, `tried:          ${fmt(tried)}`, tried >= 32768 ? '#ff6b6b' : INK]);
  lines.push([kt + 4.4, '→ every key found', '#ff6b6b']);
  const shown = lines.filter(l => t >= l[0]);
  TERM.draw(shown.length + '|' + tried, (c, w, h) => {
    panelBg(c, w, h, 0.9); c.fillStyle = '#ff5f57'; [0, 1, 2].forEach(i => { c.fillStyle = ['#ff5f57', '#febc2e', '#28c840'][i]; c.beginPath(); c.arc(36 + i * 26, 34, 8, 0, 7); c.fill(); });
    c.font = '500 15px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = DIM; c.textAlign = 'right'; c.fillText('ILLUSTRATION · Debian OpenSSL bug, CVE-2008-0166', w - 30, 40); c.textAlign = 'left';
    shown.forEach(([, txt, col, strike], i) => { const y = 92 + i * 38; c.font = '500 23px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = col; c.fillText(txt, 32, y);
      if (strike) { const tw = c.measureText(txt.split('(')[0].trimEnd()).width; c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); c.moveTo(32, y - 8); c.lineTo(32 + tw, y - 8); c.stroke(); } });
  });
}

// ---------------- source cards (block 7)
const cardsG = new THREE.Group(); scene.add(cardsG);
const SRC = [
  { key: 'mystery', title: 'MYSTERY', sub: '0101… (example)', bits: DATA.mystery },
  { key: 'prng', title: 'PRNG', sub: 'PCG32 · seed 2026', bits: DATA.prng },
  { key: 'quantum', title: 'QUANTUM', sub: 'simulation', bits: DATA.quantum },
];
const cards = SRC.map((s, i) => { const p = canvasPlane(3.7, 4.1, 165); p.mesh.position.set((i - 1) * 4.3, 0.8, -Math.abs(i - 1) * 0.5); p.mesh.rotation.y = -(i - 1) * 0.16; cardsG.add(p.mesh); s.st = stats(s.bits, 4096); return p; });
cards.forEach(p => glassify(p.mesh, 3.7, 4.1)); track(cardsG);
function drawCard(i, t) {
  const s = SRC[i], p = cards[i], st = s.st;
  const predN = i === 1 ? Math.floor(clamp((t - C.seed - 1.4) / 3.2) * 16) : 0;
  const seedTyped = i === 1 ? Math.floor(clamp((t - C.seed - 0.3) / 0.9) * 4) : 0;
  const noSeed = i === 2 ? clamp((t - C.noSeed) / 0.4) : 0;
  const badgeA = clamp((t - C.three - 2.2) / 0.5);
  p.draw([predN, seedTyped, noSeed.toFixed(2), badgeA.toFixed(2)].join('|'), (c, w, h) => {
    panelBg(c, w, h, 0.9);
    c.textAlign = 'left'; c.font = '700 38px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = i === 0 ? INK : i === 1 ? COOL : OR; c.fillText(s.title, 30, 52);
    c.font = '500 20px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = DIM; c.fillText(s.sub + ' · 4,096 bits', 30, 80);
    // histogram
    const hx = 30, hy = 118, hw = 250, hh = 150;
    c.font = '600 18px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = DIM; c.fillText('HISTOGRAM', hx, hy - 8);
    [[st.zeros, '0', '#5f7aa3'], [st.ones, '1', OR]].forEach(([k, lab, col], j) => { const bh = hh * 2 * (k / st.n) * 0.85; const x = hx + 25 + j * 115;
      rrect(c, x, hy + hh - bh, 80, bh, 6); c.fillStyle = col; c.fill(); c.fillStyle = INK; c.font = '700 21px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.textAlign = 'center'; c.fillText(`${(100 * k / st.n).toFixed(1)}%`, x + 40, hy + hh + 22); c.fillStyle = DIM; c.fillText(lab, x + 40, hy + hh + 44); c.textAlign = 'left'; });
    c.setLineDash([6, 5]); c.strokeStyle = 'rgba(230,233,239,.4)'; c.beginPath(); c.moveTo(hx, hy + hh - hh * 0.85); c.lineTo(hx + hw, hy + hh - hh * 0.85); c.stroke(); c.setLineDash([]);
    // heatmap (same colour scale for all sources)
    const gx = 330, gy = 118, cs = 118;
    c.font = '600 18px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = DIM; c.fillText('PAIR GRID', gx, gy - 8);
    ['00', '01', '10', '11'].forEach((lab, j) => { const x = gx + (j % 2) * (cs + 8), y = gy + Math.floor(j / 2) * (cs + 8); rrect(c, x, y, cs, cs, 10); c.fillStyle = heat(st.pairShare[j]); c.fill();
      c.textAlign = 'center'; c.fillStyle = st.pairShare[j] > 0.3 ? '#1a0f06' : INK; c.font = '700 26px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillText(lab, x + cs / 2, y + 48); c.font = '600 22px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillText(`${(100 * st.pairShare[j]).toFixed(1)}%`, x + cs / 2, y + 78); c.textAlign = 'left'; });
    // badges
    c.globalAlpha = badgeA; const ok1 = true, ok2 = i !== 0;
    [[`Histogram  ${ok1 ? '✓ fair' : '✗'}`, ok1], [`Pair grid  ${ok2 ? '✓ fair' : '✗ only 01 & 10'}`, ok2]].forEach(([txt, ok], j) => { const y = 396 + j * 46; rrect(c, 30, y, w - 60, 38, 8); c.fillStyle = ok ? 'rgba(126,226,168,.12)' : 'rgba(255,107,107,.14)'; c.fill(); c.fillStyle = ok ? '#7ee2a8' : '#ff6b6b'; c.font = '700 22px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillText(txt, 44, y + 25); });
    c.globalAlpha = 1;
    // seed row
    const y0 = 520; c.font = '600 16px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = DIM; c.fillText('SEED', 30, y0);
    if (i === 0) { c.font = '600 20px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = INK; c.fillText('no seed needed: 0 → 1 → 0 → 1', 30, y0 + 32); }
    if (i === 1) {
      rrect(c, 90, y0 - 22, 120, 32, 7); c.strokeStyle = seedTyped ? OR : '#3a4356'; c.lineWidth = 2; c.stroke(); c.font = '700 20px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = INK; c.fillText('2026'.slice(0, seedTyped) + (seedTyped < 4 && t > C.seed ? '|' : ''), 102, y0);
      if (predN > 0) { const pr = DATA.prng.slice(4096, 4112);
        c.font = '600 17px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = DIM; c.fillText('predicted', 30, y0 + 36); c.fillText('generator', 30, y0 + 62);
        c.font = '700 22px "DejaVu Sans Mono", Menlo, Consolas, monospace';
        pr.forEach((b, k) => { const x = 142 + k * 27; c.fillStyle = OR; c.fillText(String(b), x, y0 + 36); if (k < predN) { c.fillStyle = INK; c.fillText(String(b), x, y0 + 62); } });
        c.font = '700 22px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = '#7ee2a8'; c.fillText(`${predN} / 16 match`, 30, y0 + 96); }
    }
    if (i === 2) { rrect(c, 90, y0 - 22, 200, 32, 7); c.strokeStyle = noSeed ? `rgba(240,136,62,${0.4 + 0.6 * noSeed})` : '#3a4356'; c.lineWidth = 2 + 2 * noSeed; c.stroke(); c.font = '600 18px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = noSeed ? INK : DIM; c.fillText('— none —', 132, y0);
      if (noSeed) { c.globalAlpha = noSeed; c.font = '600 19px "DejaVu Sans Mono", Menlo, Consolas, monospace'; c.fillStyle = INK; c.fillText('nothing to type in, nothing to replay', 30, y0 + 40); c.fillStyle = DIM; c.fillText('(stand-in bits from the computer, not a qubit)', 30, y0 + 66); c.globalAlpha = 1; }
    }
  });
}

// ---------------- camera
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CAM = [
  [0, V(7.4, 4.1, 7.2), V(2.8, 0.5, -0.6)],
  [2.6, V(7.0, 3.9, 6.7), V(2.8, 0.5, -0.6)],
  [C.rewind + 0.5, V(2.6, 0.0, 6.6), V(-0.4, -0.9, 0.2)],
  [C.halfCount + 2.5, V(1.9, 0.0, 6.2), V(-0.6, -0.85, 0.2)],
  [C.coin + 0.3, V(0.6, 1.3, 6.8), V(0.6, 0.8, 0)],
  [C.coin + 2.3, V(0.9, 1.2, 6.3), V(0.9, 0.7, 0)],
  [C.histIn + 1.0, V(-1.0, 0.9, 6.6), V(-1.7, 0.1, -0.4)],
  [C.sizes + 0.8, V(-0.3, 1.0, 8.6), V(-1.4, 0.1, -0.4)],
  [C.entropyIn + 0.6, V(-1.2, 0.8, 6.9), V(-2.5, 0.35, -0.6)],
  [C.orderNote + 1.0, V(-0.9, 0.7, 7.2), V(-1.2, -0.3, -0.4)],
  [C.story + 0.2, V(-0.3, 1.3, -5.9), V(-0.3, 0.8, -14)],
  [C.keysTry + 0.4, V(0.5, 1.0, -6.4), V(0.4, 0.7, -14)],
  [C.storyEnd + 2, V(0.3, 1.1, -6.1), V(0.3, 0.7, -14)],
  [C.gridIn + 1.0, V(6.4, 3.5, 6.4), V(2.8, 0.1, -0.6)],
  [C.reveal - 0.3, V(6.0, 3.3, 5.9), V(2.8, 0.2, -0.6)],
  [C.reveal + 1.2, V(5.6, 3.1, 5.3), V(2.8, 0.3, -0.6)],
  [C.flipAll + 0.8, V(1.4, 0.6, 7.6), V(-0.6, -0.9, 0.4)],
  [C.calls + 3, V(1.5, 0.4, 7.0), V(-0.4, -1.0, 0.6)],
  [C.three + 1.0, V(0, 1.3, 12.4), V(0, 1.0, 0)],
  [C.seed + 0.6, V(0.1, 0.9, 7.0), V(0.0, 0.55, 0)],
  [C.noSeed + 0.4, V(4.3, 0.9, 7.2), V(4.3, 0.55, 0)],
  [C.closing + 1.4, V(-0.5, 3.0, 10.6), V(-0.9, -0.4, -0.4)],
  [TL.end, V(-0.7, 3.1, 10.8), V(-0.9, -0.4, -0.4)],
];
const MOVE = 1.8;
function camAt(t) {
  let i = 0; while (i < CAM.length - 1 && t >= CAM[i + 1][0]) i++;
  const [, p0, q0] = CAM[i]; if (i === CAM.length - 1) return [p0.clone(), q0.clone()];
  const [t1, p1, q1] = CAM[i + 1]; const dur = Math.min(MOVE, t1 - CAM[i][0]);
  const k = ease((t - (t1 - dur)) / dur);
  return [p0.clone().lerp(p1, k), q0.clone().lerp(q1, k)];
}
const camMoves = CAM.slice(1).map(([t1], i) => ({ t: t1 - Math.min(MOVE, t1 - CAM[i][0]), big: CAM[i + 1][1].distanceTo(CAM[i][1]) > 4 }));

// ---------------- post
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, cam));
composer.setPixelRatio?.(opts.pixelRatio || 1); composer.addPass(new UnrealBloomPass(new THREE.Vector2(VW, VH), 0.32, 0.4, 0.92));
const bokeh = new BokehPass(scene, cam, { focus: 8, aperture: 0.00018, maxblur: 0.0045 }); if (opts.dof !== false) composer.addPass(bokeh);
composer.addPass(new OutputPass());
scene.traverse(o => { if (o.isMesh && !(o.geometry instanceof THREE.PlaneGeometry) && o !== floorM && !o.isInstancedMesh) { o.castShadow = true; o.receiveShadow = true; } });

// ---------------- overlays
const $ = k => root.querySelector(`[data-k="${k}"]`);
function tagAt(t) {
  if (t < C.rewind) return 'EXAMPLE DATA';
  if (t >= C.coin - 0.5 && t < C.histIn) return 'ANIMATION';
  if (t >= B[3].start && t < B[3].end) return 'ILLUSTRATION · TRUE STORY';
  if (t >= C.closing + 0.6) return 'EXAMPLE DATA · MYSTERY STREAM';
  if (t >= B[6].start) return 'PRNG: PCG32 · QUANTUM: SIMULATION';
  return 'EXAMPLE DATA · MYSTERY STREAM';
}
let askKey = null;

// ---------------- frame
const renderAt = t => {
  const D = demo.active ? demo : null; if (D) t = TL.end;
  const intro = clamp(t / 0.8); renderer.toneMappingExposure = 1.05 * intro;
  const [cp, ct] = camAt(D ? TL.end : t); const drift = 0.12; cp.x += Math.sin(t * 0.21) * drift; cp.y += Math.sin(t * 0.17 + 1) * drift * 0.6;
  if (controls && free) { controls.update(); }
  else if (blend) { const k = ease((performance.now() - blend.t0) / 900); cam.position.copy(blend.p.clone().lerp(cp, k)); const tg = blend.q.clone().lerp(ct, k); cam.lookAt(tg); if (controls) controls.target.copy(tg); if (k >= 1) blend = null; }
  else { cam.position.copy(cp); cam.lookAt(ct); if (controls) controls.target.copy(ct); }
  freeK += ((free ? 1 : 0) - freeK) * 0.12;
  bokeh.uniforms.focus.value = cam.position.distanceTo(controls && (free || blend) ? controls.target : ct);
  faceCam(hist, 0.3); TERM.mesh.rotation.y = lerp(0.18, yawTo(TERM.mesh), freeK); TP.mesh.rotation.y = lerp(-0.25, yawTo(TP.mesh), freeK);
  cards.forEach((p, i) => p.mesh.rotation.y = lerp(-(i - 1) * 0.16, yawTo(p.mesh), freeK));

  // stream
  const sA = D ? 1 : Math.max(win(t, C.streamIn - 0.6, B[5].end - 0.3, 0.6), clamp((t - C.closing - 0.3) / 0.8)); alpha(stream, sA);
  const h = D ? D.head : headAt(t), mid = D ? true : t >= C.flipAll; const SB = D ? D.bits : DATA.mystery;
  for (let i = 0; i < NT; i++) {
    const k = Math.floor(h) - i; const u = h - k - 1; const m = tiles[i];
    if (k < 0 || k >= SB.length || u > NT - 2 || u <= -0.98) { m.visible = false; continue; }
    m.visible = sA > 0.005; m.position.copy(pathAt(Math.max(u, 0))); if (u < 0) { m.position.x += -u * 0.5; m.position.y += -u * 0.4; }
    const arr = clamp(u + 1); m.scale.setScalar(0.4 + 0.6 * ease(arr));
    const bit = SB[k];
    // flip (reveal) after flipAll: head first, staggered
    const fs = C.flipAll + 0.05 * Math.max(0, u - 0) + 0.2, fk = clamp((t - fs) / 0.35);
    const isCall = D ? true : k >= H0; const shown = D ? D.revealed : isCall ? true : mid && fk >= 0.5;
    m.material[4] = m.userData.faces[shown ? String(bit) : '?'];
    m.rotation.set(0, (!isCall && mid ? Math.PI * fk : 0) + (shown && !isCall ? Math.PI : 0) + 0.25, 0);
    if (!isCall && mid && fk >= 0.5) m.rotation.y = Math.PI * fk - Math.PI + 0.25;
    for (const mm of m.material) mm.opacity = sA * (0.25 + 0.75 * clamp(1 - u / (NT - 2)) ** 0.6) * (u < 0 ? arr : 1);
  }
  // ghost prediction for calls
  let gA = 0, gpos = pathAt(0);
  const askEnd = C.callAsk + 1.6;
  const nextIdx = calls.findIndex(c => t < c + 0.45);
  if (!D && t >= C.callAsk && t < calls[calls.length - 1] + 0.6) {
    const ci = Math.max(0, nextIdx); const k = H0 + ci; const bit = DATA.mystery[k % 2 === 0 ? 0 : 1];
    ghostMat.map = faceTex[String(bit)]; gpos = pathAt(0).add(V(0.5, 0.4, 0.05));
    const tc = ci < calls.length ? calls[ci] : 1e9; gA = clamp((t - C.callAsk) / 0.4) * (t < tc ? 1 : 1 - clamp((t - tc) / 0.3));
    if (t < askEnd) gA *= 0.0; // during the pause, don't give it away
  }
  if (D && D.ghost != null) { ghostMat.map = faceTex[String(D.ghost)]; gpos = pathAt(0).add(V(0.5, 0.4, 0.05)); gA = 1; }
  ghost.position.copy(gpos); ghost.lookAt(cam.position); ghostMat.opacity = 0.85 * gA * (0.75 + 0.25 * Math.sin(t * 8));
  ghostRing.position.copy(gpos); ghostRing.lookAt(cam.position); ghostRing.material.opacity = gA;

  // histogram
  const hA = D ? 1 : Math.max(win(t, C.histIn - 0.2, C.flipAll + 0.4, 0.6), clamp((t - C.closing - 0.5) / 0.8)); alpha(hist, hA);
  hist.position.y = 0.75 + (1 - ease((t - C.histIn) / 0.9)) * 2.2;
  const DW = D ? SB.slice(Math.max(0, Math.floor(D.head) - D.n), Math.floor(D.head)) : null;
  const n = D ? DW.length : histN(t), st = D ? stats(DW) : stats(SB, n);
  const entA = D ? 1 : clamp((t - C.entropyIn) / 0.5); const fillNow = D ? true : t >= C.entropyIn + 3.0;
  drawHist(n, st, entA, fillNow ? 'fill' : '');
  bars.forEach((b, i) => { const frac = n ? (i ? st.ones : st.zeros) / n : 0; const hh = Math.max(0.02, frac * 2 * H50); b.scale.y = hh; b.position.y = BASE + hh / 2; });

  // pair grid
  const flashA = t < C.rewind + 0.2 ? clamp(t / 0.3) * clamp((C.rewind + 0.15 - t) / 0.15) : 0;
  const gA2 = D ? 1 : Math.max(flashA, win(t, C.gridIn - 0.3, C.flipAll + 0.4, 0.6), clamp((t - C.closing - 0.7) / 0.8)); alpha(grid, gA2);
  grid.position.y = -0.75 + (t > 3 ? (1 - ease((t - C.gridIn) / 0.9)) * -2.5 : 0);
  const revealK = D ? 1 : t < C.rewind ? clamp((t - 0.3) / 1.2) : clamp((t - C.reveal) / 1.1);
  const ms = (D ? stats(DW) : stats(SB, 4096)).pairShare;
  const ghostK = D ? 0 : win(t, C.gridFair + 0.6, C.reveal - 1.2, 0.5);
  ghostCols.forEach(g => g.material.opacity = 0.22 * ghostK * gA2);
  cols.forEach((c, i) => { const target = ms[i] * HMAX / 0.5; const hh = Math.max(0.03, target * backOut(revealK)); c.scale.y = hh; c.position.y = hh / 2;
    const lit = ms[i] > 0.3; const hk = clamp(ms[i] / 0.5), glow = clamp(revealK * 1.5) * hk * hk;
    colMats[i].color.set(revealK > 0 ? heat(Math.max(ms[i], 0.08)) : '#3a4356'); colMats[i].emissive.setRGB(0.32 * glow, 0.13 * glow, 0.03 * glow);
    const pl = pctLabels[i]; pl.mesh.position.set(CELL[i][0], hh + 0.32, CELL[i][1]); pl.mesh.quaternion.copy(cam.quaternion); pl.mesh.quaternion.premultiply(grid.quaternion.clone().invert());
    const show = revealK > 0.6 ? `${(ms[i] * 100).toFixed(D ? 1 : 0)}%` : ghostK > 0.5 ? '≈25%' : '?';
    pl.draw(show + lit, (cx, w, hgt) => { cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = '700 56px "DejaVu Sans Mono", Menlo, Consolas, monospace'; cx.fillStyle = show.includes('?') ? DIM : (lit ? OR : '#8b95a5'); cx.fillText(show, w / 2, hgt / 2); });
  });

  // coin
  const cA = D ? 0 : win(t, C.coin - 0.3, C.histIn + 0.2, 0.5); alpha(coinG, cA);
  { const ph = ((t - C.coin) % 1.5 + 1.5) % 1.5; const air = clamp(ph / 1.1); coin.position.y = 0.95 * Math.sin(Math.PI * air); coin.rotation.x = Math.PI / 2 + air * Math.PI * 6 + (Math.floor((t - C.coin) / 1.5) % 2) * Math.PI; coin.rotation.z = 0.2; }
  drawTally(Math.max(0, tallyTot(t)));
  TP.mesh.material.opacity = cA * clamp((t - C.coin) / 0.5);

  // story
  const stA = D ? 0 : win(t, C.story - 0.6, B[3].end - 0.1, 0.6); alpha(story, stA);
  if (stA > 0) { drawTerm(t);
    const lk = win(t, C.keysLook, C.keysTry + 0.6, 0.6), ko = clamp((t - C.storyEnd - 0.4) / 0.6);
    lockG.scale.setScalar(0.001 + lk + ko * 1.0); lockG.visible = lk + ko > 0.01; lockG.rotation.y = Math.sin(t * 0.8) * 0.35;
    shackle.position.y = 0.52 + 0.35 * ease(ko); shackle.rotation.y = ko * 0.9;
    const kc = clamp((t - C.keysTry - 0.2) / 0.5) * (1 - clamp((t - C.storyEnd - 0.3) / 0.4)); keyCells.visible = kc > 0.01; keyCells.material.opacity = kc;
    const sweep = ease((t - C.keysTry - 1.2) / 3.0) * KG * KG; const col = new THREE.Color();
    for (let i = 0; i < KG * KG; i++) { col.set(i < sweep ? (i > sweep - 24 ? 0xffc89a : ORANGE) : 0x2a3140); if (i < sweep - 40) col.multiplyScalar(0.55); keyCells.setColorAt(i, col); }
    keyCells.instanceColor.needsUpdate = true;
  }

  // cards
  const kA = D ? 0 : win(t, C.three - 0.4, C.closing + 0.6, 0.7); alpha(cardsG, kA);
  if (kA > 0) cards.forEach((p, i) => { drawCard(i, t); p.mesh.position.y = 0.8 + (1 - ease((t - C.three - i * 0.25) / 0.9)) * -3; });

  // overlays
  $('eyebrow').style.opacity = D ? 1 : win(t, C.rewind + 0.6, endCard ? C.title : 1e9, 0.5);
  const tg = $('tag'); tg.textContent = D ? (D.tag || 'LIVE DEMO') : tagAt(t); tg.style.opacity = D ? 1 : win(t, 0.3, endCard ? C.title : 1e9, 0.4);
  const sz = $('sizes'); sz.style.opacity = win(t, C.sizes - 0.4, C.entropyIn + 1.0, 0.4);
  [...sz.querySelectorAll('span')].forEach((s, i) => s.className = (t >= [sz16, sz256, sz4096][i] && (i === 2 || t < [sz256, sz4096][i])) ? 'on' : '');
  const a = TL.asks.find(x => t >= x.t0 - 0.35 && t <= x.t1 + 0.35); const ak = $('ask');
  if (a) { if (askKey !== a.text) { askKey = a.text; ak.querySelector('.q').textContent = a.text; ak.querySelector('.opts').innerHTML = a.opts.map(o => `<span class="opt">${o}</span>`).join(''); }
    ak.style.opacity = win(t, a.t0 - 0.3, a.t1 + 0.3, 0.3); ak.querySelector('.bar i').style.width = (100 * clamp((t - a.t0) / (a.t1 - a.t0))) + '%'; } else ak.style.opacity = 0;
  const bg = $('big'); const handA = win(t, C.handover, C.title, 0.5), cloA = win(t, C.closing, C.handover - 0.2, 0.5);
  if (handA > 0) { bg.querySelector('.l1').textContent = 'So where does a bit'; bg.querySelector('.l2').textContent = 'with no seed come from?'; bg.style.opacity = handA; }
  else { bg.querySelector('.l1').textContent = 'The histogram tells you how often each bit appeared.'; bg.querySelector('.l2').textContent = 'Not whether you could guess the next one.'; bg.style.opacity = cloA; }
  const ci = SUBS.findIndex(s => t >= s.t0 - 0.12 && t < s.t1 + 0.15); const cur = ci >= 0 ? SUBS[ci] : null;
  if (cur) { const nx = SUBS[ci + 1]; const endT = nx ? Math.min(cur.t1 + 0.15, nx.t0 - 0.02) : cur.t1 + 0.15; $('sub').textContent = cur.text; $('sub').style.opacity = t < endT ? (nx && nx.t0 - cur.t1 < 0.2 ? clamp((t - cur.t0 + 0.12) / 0.12) : win(t, cur.t0 - 0.12, endT, 0.12)) : 0; } else $('sub').style.opacity = 0;
  $('flash').style.opacity = 0.55 * Math.exp(-Math.max(0, t - C.rewind) * 6) * (t >= C.rewind ? 1 : 0) + 0.18 * Math.exp(-Math.max(0, t - C.reveal) * 5) * (t >= C.reveal ? 1 : 0);
  $('title').style.opacity = endCard && !D ? clamp((t - C.title) / 0.8) : 0;
  $('sub').style.display = subsOn && !D ? '' : 'none'; if (D) { ak.style.opacity = 0; bg.style.opacity = 0; }
  composer.render();
};

// ---------------- meta for the audio mix
const ev = { arrivals: [], flips: [], calls, camMoves, reveal: C.reveal, rewind: C.rewind, keysTry: [C.keysTry + 1.2, C.keysTry + 4.2], lockOpen: C.storyEnd + 0.4, coin: [], tally: [C.coin + 0.3, C.coin + 3.3], title: C.title, histIn: C.histIn, gridIn: C.gridIn, cardsIn: [0, 1, 2].map(i => C.three + i * 0.25), seedTyped: [0, 1, 2, 3].map(i => C.seed + 0.3 + i * 0.225), predTicks: [...Array(16)].map((_, k) => C.seed + 1.4 + (k + 1) * 0.2), noSeed: C.noSeed, entropyFill: C.entropyIn + 2.7, terminal: [C.story + 0.2, C.story + 1.6, C.story + 2.3, C.story + 3.4, C.keysLook + 0.3, C.keysLook + 2.6, C.keysTry + 0.3, C.keysTry + 4.4] };
{ let prev = 0; for (let t = 0; t < C.flipAll; t += 1 / 240) { const h = Math.floor(headAt(t)); if (h > prev) { ev.arrivals.push(t); prev = h; } } }
for (let u = 0; u < NT - 2; u++) ev.flips.push(C.flipAll + 0.05 * u + 0.2 + 0.17);
for (let t = C.coin; t < C.histIn; t += 1.5) ev.coin.push(t, t + 1.1);
const meta = { TL, cues: C, ev, subs: SUBS, end: TL.end };
function setSize(w, h) { renderer.setSize(w, h); composer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); const ov = root.querySelector('.bb5-ov'); if (ov) ov.style.transform = `translate(${(w - Math.min(w, h * 16 / 9)) / 2}px, ${(h - Math.min(h, w * 9 / 16)) / 2}px) scale(${Math.min(w / 1280, h / 720)})`; }
setSize(VW, VH);
return {
  renderAt, meta, end: TL.end, setSize,
  isFree: () => free,
  director() { if (!free) return; free = false; opts.onFreeChange?.(false); blend = { t0: performance.now(), p: cam.position.clone(), q: controls.target.clone() }; },
  setSubtitles(on) { subsOn = on; },
  /** lift subtitles (px in the 1280x720 overlay space), e.g. while the player's control bar is visible */
  setSubtitleLift(px) { const el = $('sub'); if (el) { el.style.transition = 'bottom .3s'; el.style.bottom = (24 + px) + 'px'; } },
  /** Hand the same scene to the live demo. Defaults equal the cutscene's last frame, so the switch is invisible. */
  demoDefaults: () => ({ bits: DATA.mystery, n: 4096, head: headAt(TL.end), revealed: true, tag: 'LIVE DEMO · MYSTERY STREAM' }),
  enterDemo(init = {}) { Object.assign(demo, this.demoDefaults(), init, { active: true }); },
  setDemo(patch) { Object.assign(demo, patch); },
  exitDemo() { demo.active = false; },
  isDemo: () => demo.active,
  data: DATA, stats,
  dispose() { controls?.dispose(); renderer.dispose(); renderer.domElement.remove(); root.querySelector('.bb5-ov')?.remove(); },
};

}
