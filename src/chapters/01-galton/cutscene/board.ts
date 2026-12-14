// Realistic Galton-board models shared by the cutscene and the live demo.
// PBR materials with procedural textures (no downloads), shadows, glass front, table.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// ------------------------------------------------------------------ geometry helpers (parametric in rows)
export const TOP = 3.0, PEG_R = 0.075, BALL_R = 0.16, SB_R = 0.065, FLOOR_Y = 3.0 - 9 * 0.6 - 0.45 - 2.0; // floor fixed for any rows
export type Geo = ReturnType<typeof makeGeo>;
export function makeGeo(rows: number) {
  // 10 rows is the reference board; fewer rows spread out (capped) so a small board still fills the cabinet.
  const dx = 0.62 * Math.min(1.6, 11 / (rows + 1)), dy = 0.6 * Math.min(2, 10 / rows);
  const pegX = (r: number, k: number) => (k - r / 2) * dx;
  const rowY = (r: number) => TOP - r * dy;
  const binTopY = rowY(rows - 1) - 0.45;
  const binX = (k: number) => (k - rows / 2) * dx;
  return { rows, dx, dy, pegX, rowY, binTopY, floorY: FLOOR_Y, binX };
}
export const prefix = (b: number[]) => { const ks = [0]; for (const x of b) ks.push(ks[ks.length - 1] + x); return ks; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lerp = (a: number, b: number, s: number) => a + (b - a) * s;

export type Path = (u: number) => THREE.Vector3;
/** Ball path through the pegs for `bits` (u in [0, rows+1]). Same shape whatever the speed. */
export function makePath(geo: Geo, bits: number[], o: { r?: number; land: THREE.Vector3; startY?: number }): Path {
  const r = o.r ?? BALL_R, rows = bits.length, startY = o.startY ?? TOP + 1.0, ks = prefix(bits);
  const c = (i: number) => V(geo.pegX(i, ks[i]), geo.rowY(i) + PEG_R + r - 0.02, 0);
  return (u: number) => {
    if (u <= 0) return V(0, startY, 0);
    if (u < 1) { const p = c(0); return V(0, startY + (p.y - startY) * u * u, 0); }
    if (u >= rows + 1) return o.land.clone();
    const i = Math.floor(u) - 1, s = u - Math.floor(u);
    const a = c(i), b = i < rows - 1 ? c(i + 1) : o.land;
    return V(lerp(a.x, b.x, s), a.y + (b.y - a.y) * s * s + (i < rows - 1 ? 0.55 : 0.4) * s * (1 - s), 0);
  };
}
export type Timing = { u: (t: number) => number; contact: (i: number) => number; land: number; t0: number };
export function timing(t0: number, rows: number, o: { fall0?: number; hop?: number; last?: number } = {}): Timing {
  const fall0 = o.fall0 ?? 0.4, hop = o.hop ?? 0.3, last = o.last ?? 0.5;
  const contact = (i: number) => t0 + fall0 + i * hop;
  const land = contact(rows - 1) + last;
  return {
    t0, contact, land,
    u: (t: number) => {
      if (t <= t0) return 0;
      if (t < contact(0)) return (t - t0) / fall0;
      for (let i = 0; i < rows; i++) { const a = contact(i), d = i < rows - 1 ? hop : last; if (t < a + d) return 1 + i + (t - a) / d; }
      return rows + 1;
    },
  };
}

// ------------------------------------------------------------------ procedural textures
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true, repeat?: [number, number]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(...repeat); t.anisotropy = 8; return t;
}
let seedR = 12345; const rnd = () => ((seedR = (seedR * 16807) % 2147483647) / 2147483647);
function woodTextures() {
  const draw = (rough: boolean) => (g: CanvasRenderingContext2D) => {
    g.fillStyle = rough ? '#8a8a8a' : '#5a3720'; g.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 260; i++) {
      const y0 = rnd() * 256, amp = 2 + rnd() * 6, f = 0.004 + rnd() * 0.01, ph = rnd() * 6;
      const l = rough ? 100 + rnd() * 80 : 30 + rnd() * 50;
      g.strokeStyle = rough ? `rgba(${l},${l},${l},.35)` : `rgba(${l + 40},${l + 10},${l - 10},${0.15 + rnd() * 0.3})`;
      g.lineWidth = 0.6 + rnd() * 2.2; g.beginPath();
      for (let x = 0; x <= 1024; x += 8) g.lineTo(x, y0 + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3.1) * amp * 0.3);
      g.stroke();
    }
    for (let i = 0; i < 6; i++) { // knots
      const x = rnd() * 1024, y = rnd() * 256, r = 6 + rnd() * 10;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rough ? 'rgba(200,200,200,.5)' : 'rgba(40,20,8,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 2.2, r, 0, 0, 7); g.fill();
    }
  };
  return { map: canvasTex(1024, 256, draw(false)), rough: canvasTex(1024, 256, draw(true), false) };
}
function noiseTex(base: string, spread: number, size = 256, streak = false) {
  return canvasTex(size, size, g => {
    g.fillStyle = base; g.fillRect(0, 0, size, size);
    const img = g.getImageData(0, 0, size, size), d = img.data;
    for (let y = 0; y < size; y++) { let row = (rnd() - 0.5) * spread;
      for (let x = 0; x < size; x++) { const i = (y * size + x) * 4, n = streak ? row + (rnd() - 0.5) * spread * 0.3 : (rnd() - 0.5) * spread;
        d[i] += n; d[i + 1] += n; d[i + 2] += n; if (streak && x % 64 === 0) row = (rnd() - 0.5) * spread; } }
    g.putImageData(img, 0, 0);
  }, false, [4, 4]);
}
function labelTex(text: string, sub: string) {
  return canvasTex(512, 256, g => {
    g.fillStyle = '#05070a'; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#f0883e'; g.font = '700 92px "DejaVu Sans Mono", monospace'; g.textAlign = 'center'; g.fillText(text, 256, 130);
    g.fillStyle = '#7d8696'; g.font = '500 34px "DejaVu Sans Mono", monospace'; g.fillText(sub, 256, 200);
    g.strokeStyle = 'rgba(240,136,62,.25)'; for (let y = 0; y < 256; y += 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  });
}

// ------------------------------------------------------------------ materials (built once, shared)
export function makeMaterials() {
  const wood = woodTextures();
  const brushed = noiseTex('#808080', 60, 256, true);
  const felt = noiseTex('#7a7a7a', 40, 256);
  return {
    wood: new THREE.MeshPhysicalMaterial({ map: wood.map, roughnessMap: wood.rough, roughness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    tableWood: new THREE.MeshStandardMaterial({ map: wood.map.clone(), roughnessMap: wood.rough, roughness: 0.7, color: 0x6b6b6b }),
    felt: new THREE.MeshStandardMaterial({ color: 0x141a27, roughness: 0.95, roughnessMap: felt, bumpMap: felt, bumpScale: 0.4 }),
    peg: new THREE.MeshPhysicalMaterial({ color: 0xb8bfc8, metalness: 1, roughness: 0.3, roughnessMap: brushed, envMapIntensity: 0.7 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0xd6dbe2, metalness: 1, roughness: 0.1, envMapIntensity: 0.9 }),
    steelFade: new THREE.MeshPhysicalMaterial({ color: 0xd6dbe2, metalness: 1, roughness: 0.1, envMapIntensity: 0.9, transparent: true }),
    divider: new THREE.MeshPhysicalMaterial({ color: 0xb8c4d4, metalness: 0, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.3, envMapIntensity: 0.6 }), // frosted acrylic (opaque: transmissive/transparent objects vanish behind the glass front)
    aluminium: new THREE.MeshPhysicalMaterial({ color: 0xb9c0ca, metalness: 1, roughness: 0.32, roughnessMap: brushed }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.04, transmission: 1, thickness: 0.06, ior: 1.5, specularIntensity: 0.03, envMapIntensity: 0.1, transparent: true, opacity: 1, depthWrite: false }),
    darkSteel: new THREE.MeshPhysicalMaterial({ color: 0x2a303b, metalness: 0.9, roughness: 0.35, roughnessMap: brushed }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.9 }),
    label: (t: string, s: string) => new THREE.MeshBasicMaterial({ map: labelTex(t, s), toneMapped: false }),
  };
}
export type Materials = ReturnType<typeof makeMaterials>;

const shadowy = <T extends THREE.Object3D>(o: T, cast = true, receive = true) => { o.traverse(m => { m.castShadow = cast; m.receiveShadow = receive; }); return o; };
const rbox = (w: number, h: number, d: number, r = 0.04, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));

/** A peg: a polished pin with rounded tip, along +z. */
export function pegGeometry() {
  const L = 0.78, r = PEG_R;
  const P = (x: number, y: number) => new THREE.Vector2(x, y);
  const prof = [P(0, 0), P(r * 1.25, 0), P(r * 1.25, 0.05), P(r, 0.08), P(r, L - 0.05), P(r * 0.85, L - 0.015), P(r * 0.5, L), P(0, L)];
  const g = new THREE.LatheGeometry(prof, 28); g.rotateX(Math.PI / 2); g.translate(0, 0, -0.42); return g;
}

// ------------------------------------------------------------------ the fixed cabinet (frame, back, glass, stand, table)
export const CAB = { w: 11 * 0.62 + 1.0, top: TOP + 1.3, bot: FLOOR_Y - 0.25 };
export function buildCabinet(scene: THREE.Scene, M: Materials) {
  const g = new THREE.Group(); scene.add(g);
  const w = CAB.w, h = CAB.top - CAB.bot, cy = (CAB.top + CAB.bot) / 2;
  const back = new THREE.Mesh(rbox(w, h, 0.12, 0.02), M.felt); back.position.set(0, cy, -0.48); g.add(back);
  const side = (x: number) => { const m = new THREE.Mesh(rbox(0.26, h + 0.26, 1.15, 0.05), M.wood); m.position.set(x, cy, -0.02); g.add(m); };
  side(-w / 2 - 0.13); side(w / 2 + 0.13);
  const topRail = new THREE.Mesh(rbox(w + 0.52, 0.26, 1.15, 0.05), M.wood); topRail.position.set(0, CAB.top + 0.13, -0.02); g.add(topRail);
  const base = new THREE.Mesh(rbox(w + 0.52, 0.34, 1.15, 0.05), M.wood); base.position.set(0, CAB.bot - 0.17, -0.02); g.add(base);
  // feet / stand
  for (const x of [-w / 2 + 0.4, w / 2 - 0.4]) { const f = new THREE.Mesh(rbox(0.9, 0.12, 2.2, 0.05), M.wood); f.position.set(x, CAB.bot - 0.4, 0.2); g.add(f); }
  // glass front with a thin aluminium bead
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), M.glass); glass.position.set(0, cy, 0.5); glass.castShadow = false; glass.receiveShadow = false; g.add(glass);
  for (const [x, y, ww, hh] of [[0, CAB.top - 0.01, w, 0.04], [0, CAB.bot + 0.01, w, 0.04], [-w / 2, cy, 0.04, h], [w / 2, cy, 0.04, h]] as const) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, 0.06), M.aluminium); b.position.set(x, y, 0.52); g.add(b);
  }
  // funnel (brushed aluminium)
  for (const s of [-1, 1]) { const f = new THREE.Mesh(rbox(0.06, 0.95, 0.8, 0.02), M.aluminium); f.position.set(0.42 * s, TOP + 0.75, -0.04); f.rotation.z = 0.5 * s; g.add(f); }
  // brass corner screws
  const screw = new THREE.MeshPhysicalMaterial({ color: 0xc8a25a, metalness: 1, roughness: 0.3 });
  for (const x of [-w / 2 - 0.13, w / 2 + 0.13]) for (const y of [CAB.top + 0.13, CAB.bot - 0.17]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20), screw); s.rotation.x = Math.PI / 2; s.position.set(x, y, 0.56); g.add(s);
  }
  // table
  const table = new THREE.Mesh(new THREE.BoxGeometry(40, 0.3, 16), M.tableWood); table.position.set(0, CAB.bot - 0.61, 2); table.receiveShadow = true; g.add(table);
  (M.tableWood.map as THREE.Texture).repeat.set(6, 3); (M.tableWood.roughnessMap as THREE.Texture);
  shadowy(g); glass.castShadow = false; table.castShadow = false;
  return { group: g, glass };
}

// ------------------------------------------------------------------ pegs + bins for a given rows count
export function buildPegBoard(scene: THREE.Scene, M: Materials, geo: Geo, pegGeo: THREE.BufferGeometry) {
  const g = new THREE.Group(); scene.add(g);
  const pegs: Record<string, THREE.Mesh> = {};
  for (let r = 0; r < geo.rows; r++) for (let k = 0; k <= r; k++) {
    const m = new THREE.Mesh(pegGeo, M.peg.clone()); m.position.set(geo.pegX(r, k), geo.rowY(r), 0); g.add(m); pegs[r + ',' + k] = m;
  }
  const bins = new THREE.Group(); bins.position.y = geo.binTopY; g.add(bins);
  const hgt = geo.binTopY - geo.floorY;
  for (let k = 0; k <= geo.rows + 1; k++) {
    const d = new THREE.Mesh(rbox(0.045, hgt, 0.8, 0.015), M.divider); d.position.set(geo.binX(k) - geo.dx / 2, -hgt / 2, -0.04); bins.add(d);
  }
  shadowy(g);
  return { group: g, pegs, bins, dispose() { scene.remove(g); g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry !== pegGeo) m.geometry.dispose(); }); } };
}

/** The "recipe" machine (PRNG) for block 7. */
export function buildMachine(M: Materials, slotMat: THREE.Material) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(rbox(1.8, 1.4, 1.0, 0.12, 4), M.darkSteel); g.add(body);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), M.label('PCG32', 'stream 54')); screen.position.set(0, 0.22, 0.516); g.add(screen);
  const bezel = new THREE.Mesh(rbox(1.32, 0.72, 0.04, 0.03), M.aluminium); bezel.position.set(0, 0.22, 0.49); g.add(bezel);
  const slot = new THREE.Mesh(rbox(0.9, 0.06, 0.2, 0.02), slotMat); slot.position.set(0, 0.71, 0.1); g.add(slot);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 24), M.aluminium); nozzle.rotation.z = Math.PI / 2; nozzle.position.set(1.02, -0.2, 0); g.add(nozzle);
  const port = new THREE.Mesh(new THREE.CircleGeometry(0.13, 24), slotMat); port.rotation.y = Math.PI / 2; port.position.set(1.18, -0.2, 0); g.add(port);
  for (const x of [-0.75, 0.75]) for (const y of [-0.58, 0.58]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), M.aluminium); s.position.set(x, y, 0.5); g.add(s); }
  for (let i = 0; i < 5; i++) { const v = new THREE.Mesh(rbox(0.9, 0.025, 0.02, 0.01), M.rubber); v.position.set(0, -0.3 - i * 0.06, 0.505); g.add(v); }
  shadowy(g); return g;
}
