// @ts-nocheck
// Realistic models for checkpoint 6, built procedurally (no downloads, works offline).
// Everything uses PBR materials so it reads as real lab hardware under the scene's environment light.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------------------------------------------------------------- procedural textures
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, { srgb = true, repeat = [1, 1] } = {}) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; return t;
}
let _seed = 11; const rnd = () => (_seed = (_seed * 16807) % 2147483647) / 2147483647;

/** Brushed metal: fine horizontal streaks, used as roughness (and a little colour). */
export function brushed(base = 150, spread = 40, w = 512, h = 512) {
  const [c, g] = canvas(w, h); g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const v = base + (rnd() - 0.5) * spread; g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.fillRect(rnd() * w - 60, rnd() * h, 40 + rnd() * 260, 1); }
  return tex(c, { srgb: false });
}
/** Polished concrete lab floor (colour + roughness). */
function concrete() {
  const [c, g] = canvas(1024, 1024); g.fillStyle = '#15181f'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 9000; i++) { const v = 18 + rnd() * 16; g.fillStyle = `rgba(${v},${v + 2},${v + 6},${0.25 + rnd() * 0.3})`; const r = rnd() * 3; g.fillRect(rnd() * 1024, rnd() * 1024, r, r); }
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(40,46,58,${0.08 + rnd() * 0.08})`; g.lineWidth = 6 + rnd() * 30; g.beginPath(); g.moveTo(rnd() * 1024, rnd() * 1024); g.bezierCurveTo(rnd() * 1024, rnd() * 1024, rnd() * 1024, rnd() * 1024, rnd() * 1024, rnd() * 1024); g.stroke(); }
  g.strokeStyle = 'rgba(8,9,12,.9)'; g.lineWidth = 3; g.strokeRect(0, 0, 1024, 1024);   // tile seams
  const col = tex(c, { repeat: [24, 24] });
  const [c2, g2] = canvas(512, 512); g2.fillStyle = '#7a7a7a'; g2.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) { const v = 70 + rnd() * 90; g2.fillStyle = `rgba(${v},${v},${v},.25)`; g2.beginPath(); g2.arc(rnd() * 512, rnd() * 512, 20 + rnd() * 90, 0, 7); g2.fill(); }
  return { map: col, roughnessMap: tex(c2, { srgb: false, repeat: [24, 24] }) };
}
/** Silicon die: deep blue-grey with gold wiring, ground plane holes and labels. */
function siliconTexture() {
  const W = 2048, H = 768; const [c, g] = canvas(W, H);
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#1b2233'); gr.addColorStop(1, '#121826'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(140,160,200,.05)'; for (let x = 8; x < W; x += 16) for (let y = 8; y < H; y += 16) g.fillRect(x, y, 3, 3);   // flux-trapping holes
  g.strokeStyle = '#c9a24a'; g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {   // control + readout lines running to the edges
    g.lineWidth = 3 + rnd() * 3; g.beginPath(); let x = rnd() * W, y = rnd() < 0.5 ? 0 : H; g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { if (k % 2) x += (rnd() - 0.5) * 500; else y = y === 0 ? rnd() * H * 0.5 + 60 : H - (rnd() * H * 0.5 + 60); g.lineTo(x, y); } g.stroke();
  }
  g.lineWidth = 4; g.strokeStyle = '#d8b35a';   // meandering readout resonators
  for (let i = 0; i < 12; i++) { const x0 = 120 + i * 160, y0 = H * 0.18; g.beginPath(); g.moveTo(x0, y0); for (let k = 0; k < 7; k++) { g.lineTo(x0 + (k % 2 ? 60 : 0), y0 + k * 14); } g.stroke(); }
  g.fillStyle = 'rgba(220,190,110,.85)'; g.font = '600 28px monospace'; g.fillText('BtB-Q12  ·  Al/Si  ·  10 mK', 40, H - 30);
  g.strokeStyle = 'rgba(220,190,110,.6)'; g.lineWidth = 6; g.strokeRect(10, 10, W - 20, H - 20);
  return tex(c);
}

// ---------------------------------------------------------------- materials
export function materials(env) {
  const rough = brushed();
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xc99a48, metalness: 1, roughness: 0.34, roughnessMap: rough, clearcoat: 0.2, clearcoatRoughness: 0.3 });
  const copper = new THREE.MeshPhysicalMaterial({ color: 0xd07a4a, metalness: 1, roughness: 0.3, roughnessMap: rough });
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9c0c9, metalness: 1, roughness: 0.32, roughnessMap: rough });
  const alu = new THREE.MeshStandardMaterial({ color: 0x9aa2ad, metalness: 0.9, roughness: 0.38, roughnessMap: brushed(160, 60) });
  const darkAlu = new THREE.MeshStandardMaterial({ color: 0x23272f, metalness: 0.75, roughness: 0.4, roughnessMap: rough });
  const blackPlastic = new THREE.MeshStandardMaterial({ color: 0x0d0f13, roughness: 0.55, metalness: 0.05 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02 });
  return { gold, copper, steel, alu, darkAlu, blackPlastic, glass };
}

// ---------------------------------------------------------------- floor
export function makeFloor() {
  const { map, roughnessMap } = concrete();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ map, roughnessMap, roughness: 0.62, metalness: 0.25, envMapIntensity: 0.7 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; return floor;
}

// ---------------------------------------------------------------- the quantum computer: chip on a gold-plated mount under a dilution-refrigerator "chandelier"
export function makeQuantumComputer(M) {
  const g = new THREE.Group(); g.name = 'quantum-computer';
  const shadow = o => { o.castShadow = true; o.receiveShadow = true; return o; };

  // sample mount (gold-plated copper block) + silicon chip
  const mount = shadow(new THREE.Mesh(new RoundedBoxGeometry(10.4, 0.28, 4.2, 4, 0.05), M.gold)); mount.position.set(0, 0.14, -0.6); g.add(mount);
  const chip = shadow(new THREE.Mesh(new RoundedBoxGeometry(9.4, 0.04, 3.4, 2, 0.01), [M.steel, M.steel, new THREE.MeshPhysicalMaterial({ map: siliconTexture(), roughness: 0.18, metalness: 0.4, clearcoat: 0.6 }), M.steel, M.steel, M.steel]));
  chip.position.set(0, 0.3, -0.6); g.add(chip);
  // wire bonds along the chip's back edge
  const bondMat = new THREE.MeshStandardMaterial({ color: 0xe6c36b, metalness: 1, roughness: 0.25 });
  for (let i = 0; i < 46; i++) { const x = -4.5 + i * 0.2; const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 0.32, -2.2), new THREE.Vector3(x, 0.42, -2.38), new THREE.Vector3(x, 0.29, -2.56)); g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.006, 4), bondMat)); }
  // SMA connectors on the back of the mount, where the coax lines land
  const smaX = [];
  for (let i = 0; i < 12; i++) {
    const x = -4.4 + i * 0.8; smaX.push(x);
    const nut = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 6), M.gold)); nut.rotation.x = Math.PI / 2; nut.position.set(x, 0.16, -2.78); g.add(nut);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 16), M.steel); pin.rotation.x = Math.PI / 2; pin.position.set(x, 0.16, -2.92); g.add(pin);
  }
  // screws on the mount
  for (const [x, z] of [[-5, -2.5], [5, -2.5], [-5, 1.3], [5, 1.3]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 16), M.steel); s.position.set(x, 0.3, z); g.add(s); }

  // dilution refrigerator: stacked gold plates, support rods, copper heat exchanger, coax lines
  const fridge = new THREE.Group(); fridge.position.set(0, 0, -0.6); g.add(fridge);
  const plates = [[3.2, 3.6], [5.0, 3.1], [6.8, 2.7], [8.6, 2.3], [10.4, 2.0]];
  plates.forEach(([y, r], k) => {
    const p = shadow(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.16, 96), M.gold)); p.position.y = y; fridge.add(p);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 120), M.gold); lip.rotation.x = Math.PI / 2; lip.position.y = y - 0.08; fridge.add(lip);
    if (k < plates.length - 1) {
      const y2 = plates[k + 1][0];
      for (let a = 0; a < 6; a++) { const ang = a / 6 * Math.PI * 2 + k * 0.3, rr = Math.min(r, plates[k + 1][1]) * 0.82; const rod = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, y2 - y, 12), M.steel)); rod.position.set(Math.cos(ang) * rr, (y + y2) / 2, Math.sin(ang) * rr); fridge.add(rod); }
      // copper heat-exchanger coil between plates
      const pts = []; for (let s = 0; s <= 180; s++) { const u = s / 180, ang = u * Math.PI * 2 * 6; pts.push(new THREE.Vector3(Math.cos(ang) * 0.42, y + 0.2 + u * (y2 - y - 0.4), Math.sin(ang) * 0.42)); }
      fridge.add(shadow(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.035, 8), M.copper)));
    }
  });
  // cold finger down to the chip mount
  const finger = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 2.8, 48), M.gold)); finger.position.set(0, 1.85 - 0.0, -2.35 + 0.6); fridge.add(finger);
  // coax lines: from the plates down to each SMA connector
  const coaxMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 1, roughness: 0.28 });
  const coax = [];
  smaX.forEach((x, i) => {
    const ang = -Math.PI / 2 + (i - 5.5) * 0.12;
    const top = new THREE.Vector3(Math.cos(ang) * 1.7, 10.4, Math.sin(ang) * 1.7);
    const curve = new THREE.CatmullRomCurve3([top, new THREE.Vector3(top.x * 1.15, 7.0, top.z * 1.15 - 0.2), new THREE.Vector3(x * 0.55, 3.4, -1.9), new THREE.Vector3(x, 1.2, -2.6), new THREE.Vector3(x, 0.16, -3.05 + 0.6)]);
    const m = shadow(new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.028, 8), coaxMat)); fridge.add(m); coax.push(curve);
  });
  // microwave pulses (the Hadamard gate is a precisely timed microwave pulse sent down a coax line)
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffb070, toneMapped: false, transparent: true });
  const pulses = coax.map(() => { const p = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), pulseMat.clone()); p.visible = false; fridge.add(p); return p; });
  function pulse(i, u) {   // u in 0..1 along the line; outside -> hidden
    const p = pulses[i]; if (!p) return; p.visible = u > 0 && u < 1; if (!p.visible) return;
    const c = coax[i]; p.position.copy(c.getPoint(u)); p.position.z += 0; p.scale.setScalar(1 + 0.6 * Math.sin(u * Math.PI)); p.material.opacity = Math.sin(u * Math.PI);
  }
  // per-qubit transmon pads (gold crosses) that sit under each sphere
  const padMat = new THREE.MeshStandardMaterial({ color: 0xe8c36a, metalness: 1, roughness: 0.2, emissive: 0x3a2508 });
  const pads = [];
  for (let i = 0; i < 12; i++) {
    const p = new THREE.Group();
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.012, 0.09), padMat), b = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.62), padMat);
    p.add(a, b); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.012, 6, 48), padMat); ring.rotation.x = Math.PI / 2; p.add(ring);
    p.position.y = 0.325; g.add(p); pads.push(p);
  }
  return { group: g, fridge, pulse, pads, chipTop: 0.32 };
}

// ---------------------------------------------------------------- PRNG device (a real-looking lab instrument)
export function makePrngDevice(M, screenTexture) {
  const g = new THREE.Group();
  const sh = o => { o.castShadow = true; o.receiveShadow = true; return o; };
  const body = sh(new THREE.Mesh(new RoundedBoxGeometry(3.3, 2.3, 1.7, 6, 0.12), M.alu)); body.position.y = 1.2; g.add(body);
  const face = sh(new THREE.Mesh(new RoundedBoxGeometry(3.06, 2.06, 0.08, 4, 0.04), M.darkAlu)); face.position.set(0, 1.22, 0.83); g.add(face);
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(2.72, 1.72, 0.06, 4, 0.05), M.blackPlastic); bezel.position.set(0, 1.3, 0.88); g.add(bezel);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.62), new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false })); screen.position.set(0, 1.3, 0.915); g.add(screen);
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(2.62, 1.64), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, roughness: 0.02, metalness: 0, clearcoat: 1 })); glassPane.position.set(0, 1.3, 0.92); g.add(glassPane);
  for (const [x, y] of [[-1.42, 0.3], [1.42, 0.3], [-1.42, 2.13], [1.42, 2.13]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16), M.steel); s.rotation.x = Math.PI / 2; s.position.set(x, y, 0.88); g.add(s); }
  for (let i = 0; i < 9; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 1.1), M.blackPlastic); v.position.set(-0.8 + i * 0.2, 2.36, -0.05); g.add(v); }   // top vents
  for (const x of [-1.3, 1.3]) for (const z of [-0.6, 0.6]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.06, 20), M.blackPlastic); f.position.set(x, 0.03, z); g.add(f); }
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: 0x5dff9a, toneMapped: false })); led.position.set(1.3, 0.32, 0.9); g.add(led);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.16), new THREE.MeshBasicMaterial({ map: labelTex('PRNG · PCG32'), transparent: true })); plate.position.set(-0.85, 0.33, 0.885); g.add(plate);
  // crank wheel on the side: turns while the recipe runs
  const wheel = new THREE.Group();
  const rim = sh(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 16, 48), M.steel)); wheel.add(rim);
  for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.05), M.steel); sp.rotation.z = k / 5 * Math.PI; wheel.add(sp); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 20), M.darkAlu); hub.rotation.x = Math.PI / 2; wheel.add(hub);
  wheel.rotation.y = Math.PI / 2; wheel.position.set(1.72, 1.25, 0); g.add(wheel);
  return { group: g, wheel, led };
}
function labelTex(text) { const [c, g] = canvas(512, 96); g.fillStyle = '#b9c0c9'; g.font = '600 46px ui-monospace, DejaVu Sans Mono, monospace'; g.textBaseline = 'middle'; g.fillText(text, 8, 50); return tex(c); }

// ---------------------------------------------------------------- die + phone
export function makeDie(pipTex) {
  const geo = new RoundedBoxGeometry(0.9, 0.9, 0.9, 6, 0.12);
  const mats = [1, 6, 2, 5, 3, 4].map(n => new THREE.MeshPhysicalMaterial({ map: pipTex(n), color: 0xdfe3e8, roughness: 0.35, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.15 }));
  const m = new THREE.Mesh(geo, mats); m.castShadow = true; return m;
}
export function makePhone(M, screenTex) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.5, 3.0, 0.14, 6, 0.07), new THREE.MeshPhysicalMaterial({ color: 0x1b1e25, metalness: 0.9, roughness: 0.25, clearcoat: 1 })); body.castShadow = true; g.add(body);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 2.86), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })); scr.position.z = 0.072; g.add(scr);
  const cam = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.5, 0.05, 4, 0.06), M.darkAlu); cam.position.set(-0.4, 1.1, -0.09); g.add(cam);
  for (const [x, y] of [[-0.52, 1.22], [-0.28, 1.22], [-0.52, 0.98]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 24), M.glass); l.rotation.x = Math.PI / 2; l.position.set(x, y, -0.13); g.add(l); }
  return { group: g, screen: scr };
}
