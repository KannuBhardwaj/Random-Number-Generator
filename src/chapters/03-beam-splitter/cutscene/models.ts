// @ts-nocheck
// Procedural, lab-realistic models for the checkpoint 3 bench (no external assets, works offline).
// Look reference: a quantum-optics table. Stainless optical breadboard with M6 holes on a 25 mm grid,
// black-anodised posts/post holders/slotted bases, a laser-style photon source on V-cradles,
// a polarisation-free 50:50 cube in a kinematic platform mount, single-photon detector modules
// (SPCM style) with lens tubes, BNC cables, and two bench counters with digital readouts.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// brushed-metal roughness streaks
function brushed(w = 512, h = 512, base = 120, spread = 60) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const y = Math.random() * h, l = 40 + Math.random() * 300, x = Math.random() * w, v = base + (Math.random() - 0.5) * spread;
      g.strokeStyle = `rgba(${v},${v},${v},0.35)`; g.lineWidth = Math.random() * 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (Math.random() - 0.5) * 2); g.stroke(); }
  }, false);
}

export function makeMaterials() {
  const rough = brushed(); rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  const tableRough = brushed(1024, 1024, 110, 70); tableRough.wrapS = tableRough.wrapT = THREE.RepeatWrapping; tableRough.repeat.set(3, 3);
  return {
    tableTop: new THREE.MeshStandardMaterial({ color: 0x41454c, metalness: 0.75, roughness: 0.6, roughnessMap: tableRough, envMapIntensity: 0.35 }),
    tableSide: new THREE.MeshStandardMaterial({ color: 0x15171c, metalness: 0.3, roughness: 0.65 }),
    anod: new THREE.MeshStandardMaterial({ color: 0x141518, metalness: 0.55, roughness: 0.42, roughnessMap: rough }),
    anodLight: new THREE.MeshStandardMaterial({ color: 0x24262b, metalness: 0.6, roughness: 0.38 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xc4c8ce, metalness: 1, roughness: 0.28, roughnessMap: rough, envMapIntensity: 0.7 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 1, roughness: 0.3 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x0c0c0e, metalness: 0, roughness: 0.85 }),
    plasticGrey: new THREE.MeshStandardMaterial({ color: 0x3a3d44, metalness: 0.1, roughness: 0.55 }),
    sourceBody: new THREE.MeshStandardMaterial({ color: 0x252a33, metalness: 0.7, roughness: 0.38, roughnessMap: rough, envMapIntensity: 0.6 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xeaf3ff, metalness: 0, roughness: 0.02, transmission: 0.92, thickness: 0.5, ior: 1.52, transparent: true, opacity: 0.55, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5 }),
    coat: new THREE.MeshPhysicalMaterial({ color: 0xbfd4ff, metalness: 0.9, roughness: 0.08, transparent: true, opacity: 0.45, side: THREE.DoubleSide, iridescence: 0.6, iridescenceIOR: 1.6, emissive: 0x1b2b48, emissiveIntensity: 0.4, depthWrite: false }),
    lens: new THREE.MeshPhysicalMaterial({ color: 0x9fc0ff, metalness: 0, roughness: 0.03, transmission: 0.6, transparent: true, opacity: 0.6, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.4 }),
  };
}

// knurled thumb knob
function knob(M, r = 0.07, h = 0.08) {
  const g = new THREE.Group();
  const k = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), M.anodLight); g.add(k);
  const ridges = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, h * 0.98, 0.012), M.anodLight, 18); const m = new THREE.Matrix4();
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; m.makeRotationY(-a).setPosition(Math.cos(a) * r, 0, Math.sin(a) * r); ridges.setMatrixAt(i, m); } g.add(ridges);
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.25, r * 0.25, h * 1.8, 12), M.steel); g.add(screw);
  return g;
}

// slotted base + post holder + steel post (+ thumbscrew). Returns group; top of post at height h.
export function postStack(M, h) {
  const g = new THREE.Group();
  const shape = new THREE.Shape(); const L = 0.62, Wd = 0.3, r = 0.05;
  shape.moveTo(-L / 2 + r, -Wd / 2); shape.lineTo(L / 2 - r, -Wd / 2); shape.quadraticCurveTo(L / 2, -Wd / 2, L / 2, -Wd / 2 + r); shape.lineTo(L / 2, Wd / 2 - r); shape.quadraticCurveTo(L / 2, Wd / 2, L / 2 - r, Wd / 2);
  shape.lineTo(-L / 2 + r, Wd / 2); shape.quadraticCurveTo(-L / 2, Wd / 2, -L / 2, Wd / 2 - r); shape.lineTo(-L / 2, -Wd / 2 + r); shape.quadraticCurveTo(-L / 2, -Wd / 2, -L / 2 + r, -Wd / 2);
  const slot = new THREE.Path(); slot.absarc(-0.17, 0, 0.035, Math.PI / 2, -Math.PI / 2, false); slot.absarc(0.17, 0, 0.035, -Math.PI / 2, Math.PI / 2, false); shape.holes.push(slot);
  const base = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), M.anod);
  base.rotation.x = -Math.PI / 2; base.position.y = 0.006; g.add(base);
  for (const x of [-0.17, 0.17]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16), M.steel); cap.position.set(x, 0.07, 0); g.add(cap); }
  const holderH = Math.min(0.55, h * 0.6);
  const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, holderH, 32), M.anod); holder.position.y = 0.06 + holderH / 2; g.add(holder);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 8, 32), M.anodLight); ring.rotation.x = Math.PI / 2; ring.position.y = 0.06 + holderH; g.add(ring);
  const ts = knob(M, 0.045, 0.06); ts.rotation.z = Math.PI / 2; ts.position.set(0.15, 0.06 + holderH * 0.75, 0); g.add(ts);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.063, 0.063, h - 0.1, 24), M.steel); post.position.y = 0.06 + (h - 0.1) / 2 + 0.02; g.add(post);
  return g;
}

export function opticalTable(M) {
  const g = new THREE.Group(); const TW = 16, TD = 13, TH = 0.45;
  const top = new THREE.Mesh(new THREE.BoxGeometry(TW, 0.04, TD), M.tableTop); top.position.y = -0.02; g.add(top);
  const side = new THREE.Mesh(new THREE.BoxGeometry(TW + 0.02, TH, TD + 0.02), M.tableSide); side.position.y = -0.04 - TH / 2; g.add(side);
  // edge trim strip
  const trimM = new THREE.MeshStandardMaterial({ color: 0x2b2e35, metalness: 0.8, roughness: 0.3 });
  for (const [x, z, w, d] of [[0, TD / 2 + 0.012, TW, 0.02], [0, -TD / 2 - 0.012, TW, 0.02], [TW / 2 + 0.012, 0, 0.02, TD], [-TW / 2 - 0.012, 0, 0.02, TD]]) { const t = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), trimM); t.position.set(x, -0.05, z); g.add(t); }
  // M6 tapped holes, 25 mm grid (here 0.25 units): recessed dark core + bright chamfer ring
  const nx = 62, nz = 50, sp = 0.25; const core = new THREE.InstancedMesh(new THREE.CircleGeometry(0.03, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x050506 }), nx * nz);
  const cham = new THREE.InstancedMesh(new THREE.RingGeometry(0.03, 0.042, 16).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5b6068, metalness: 1, roughness: 0.25 }), nx * nz);
  const m = new THREE.Matrix4(); let k = 0;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { m.makeTranslation(-TW / 2 + 0.25 + i * sp, 0.0015, -TD / 2 + 0.25 + j * sp); core.setMatrixAt(k, m); cham.setMatrixAt(k, m); k++; }
  core.receiveShadow = true; cham.receiveShadow = true; g.add(core, cham);
  // pneumatic isolator legs
  for (const [x, z] of [[-6.5, -5], [6.5, -5], [-6.5, 5], [6.5, 5]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 3.2, 32), M.tableSide); leg.position.set(x, -0.5 - 1.6, z); g.add(leg);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 32), trimM); band.position.set(x, -0.62, z); g.add(band);
  }
  // little label plate on the front edge
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.18), new THREE.MeshBasicMaterial({ map: canvasTex(512, 76, (c, w, h) => { c.fillStyle = '#1b1d22'; c.fillRect(0, 0, w, h); c.fillStyle = '#9aa0aa'; c.font = '600 34px ui-monospace, Menlo, monospace'; c.fillText('OPTICAL TABLE · 25 mm GRID', 18, 50); }) }));
  lab.position.set(-5.5, -0.2, TD / 2 + 0.025); g.add(lab);
  return g;
}

function warnSticker() {
  return canvasTex(256, 256, (c, w) => { c.fillStyle = '#f2c21b'; c.beginPath(); c.moveTo(w / 2, 14); c.lineTo(w - 12, w - 24); c.lineTo(12, w - 24); c.closePath(); c.fill();
    c.strokeStyle = '#111'; c.lineWidth = 12; c.stroke(); c.fillStyle = '#111'; c.beginPath(); c.arc(w / 2, 150, 26, 0, Math.PI * 2); c.fill();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.fillRect(w / 2 + Math.cos(a) * 34 - 2, 150 + Math.sin(a) * 34 - 9, 4, 18); } });
}

// Photon source: laser-style head on two V-cradles; aperture at x = +0.9 (local); beam along +x.
export function photonSource(M, ORANGE) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.7, 48), M.sourceBody); body.rotation.z = Math.PI / 2; g.add(body);
  for (const x of [-0.85, 0.85]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 48), M.anod); cap.rotation.z = Math.PI / 2; cap.position.x = x; g.add(cap); }
  for (const x of [-0.5, -0.2, 0.1, 0.4]) { const rib = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 8, 48), M.anodLight); rib.rotation.y = Math.PI / 2; rib.position.x = x; g.add(rib); }
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.22, 32), M.anod); nose.rotation.z = Math.PI / 2; nose.position.x = 1.02; g.add(nose);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.09, 32), M.lens); lens.rotation.y = Math.PI / 2; lens.position.x = 1.135; g.add(lens);
  const glowMat = new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.3, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.012, 8, 32), glowMat); ring.rotation.y = Math.PI / 2; ring.position.x = 1.136; g.add(ring);
  // label + warning sticker
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.2), new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.2, map: canvasTex(512, 114, (c, w, h) => { c.fillStyle = '#1b1e24'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9ced6'; c.font = '700 40px Inter, system-ui, sans-serif'; c.fillText('SINGLE-PHOTON SOURCE', 18, 50); c.font = '500 28px ui-monospace, Menlo, monospace'; c.fillText('heralded · 810 nm · Class 1', 18, 94); }) }));
  label.position.set(-0.15, 0.12, 0.285); label.rotation.x = -0.4; g.add(label);
  const warn = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshStandardMaterial({ map: warnSticker(), transparent: true, roughness: 0.6 })); warn.position.set(0.55, 0.14, 0.27); warn.rotation.x = -0.45; g.add(warn);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), glowMat); led.position.set(-0.7, 0.3, 0.05); g.add(led);
  const key = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 16), M.steel); key.position.set(-0.55, 0.31, 0.05); g.add(key);
  // V-cradles
  for (const x of [-0.5, 0.5]) {
    const cr = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.6), M.anod); cr.position.set(x, -0.3, 0); g.add(cr);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.02, 8, 32, Math.PI), M.steel); strap.rotation.y = Math.PI / 2; strap.position.x = x; g.add(strap);
  }
  // rear cable
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.92, 0, 0), V(-1.3, -0.05, 0.1), V(-1.6, -0.55, 0.5), V(-1.9, -0.68, 1.4)]), 40, 0.03, 10), M.rubber); g.add(cable);
  return { g, glowMat };
}

// 50:50 cube beam splitter in a kinematic platform mount. Local origin = cube centre.
export function beamSplitterMount(M, size = 0.9) {
  const g = new THREE.Group(); const s = size;
  const cube = new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 3, 0.02), M.glass); g.add(cube);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s, s, s)), new THREE.LineBasicMaterial({ color: 0xc9dcff, transparent: true, opacity: 0.35 })); g.add(edges);
  const coat = new THREE.Mesh(new THREE.PlaneGeometry(s * 1.405, s * 0.98), M.coat); coat.rotation.y = Math.PI / 4; g.add(coat);
  // platform + clamp
  const plat = new THREE.Mesh(new RoundedBoxGeometry(s + 0.24, 0.07, s + 0.24, 2, 0.02), M.anod); plat.position.y = -s / 2 - 0.035; g.add(plat);
  const kin = new THREE.Mesh(new RoundedBoxGeometry(s + 0.24, 0.07, s + 0.24, 2, 0.02), M.anod); kin.position.y = -s / 2 - 0.16; g.add(kin);
  for (const [x, z] of [[-(s / 2 + 0.06), -(s / 2 + 0.06)], [(s / 2 + 0.06), -(s / 2 + 0.06)], [-(s / 2 + 0.06), (s / 2 + 0.06)]]) { const k = knob(M, 0.055, 0.07); k.position.set(x, -s / 2 - 0.25, z); g.add(k); }
  for (const [x, z] of [[(s / 2 + 0.06), (s / 2 + 0.06)]]) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 8), M.steel); sp.position.set(x, -s / 2 - 0.1, z); g.add(sp); }
  const arm = new THREE.Mesh(new RoundedBoxGeometry(0.12, s + 0.12, 0.12, 2, 0.02), M.anod); arm.position.set(-(s / 2 + 0.08), 0, s / 2 + 0.08); g.add(arm);
  const bridge = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.06, 0.12, 2, 0.02), M.anod); bridge.position.set(-(s / 2 - 0.12), s / 2 + 0.06, s / 2 + 0.08); bridge.rotation.y = Math.PI / 4; g.add(bridge);
  const tk = knob(M, 0.05, 0.08); tk.position.set(-(s / 2 - 0.25), s / 2 + 0.11, s / 2 - 0.12); g.add(tk);
  return { g, cube, coat };
}

// Single-photon detector module (SPCM-like). Local: lens-tube front face at origin, looking along -X (towards the source).
export function spcm(M, ORANGE) {
  const g = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 32), M.anod); tube.rotation.z = Math.PI / 2; tube.position.x = 0.25; g.add(tube);
  for (const x of [0.06, 0.44]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 32), M.anodLight); r.rotation.y = Math.PI / 2; r.position.x = x; g.add(r); }
  const sensorMat = new THREE.MeshStandardMaterial({ color: 0x0d0e12, emissive: ORANGE, emissiveIntensity: 0.05, roughness: 0.2, metalness: 0.2 });
  const sensor = new THREE.Mesh(new THREE.CircleGeometry(0.12, 32), sensorMat); sensor.rotation.y = -Math.PI / 2; sensor.position.x = 0.02; g.add(sensor);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.13, 32), M.lens); lens.rotation.y = -Math.PI / 2; lens.position.x = 0.005; g.add(lens);
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.62, 0.66, 3, 0.04), M.anod); body.position.x = 0.95; g.add(body);
  const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, 0.035, 0.66), M.anodLight, 7); const m = new THREE.Matrix4();
  for (let i = 0; i < 7; i++) { m.makeTranslation(0.95, 0.33 + i * 0.045, 0); fins.setMatrixAt(i, m); } g.add(fins);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.2), new THREE.MeshStandardMaterial({ roughness: 0.5, map: canvasTex(512, 170, (c, w, h) => { c.fillStyle = '#1e2026'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9ecf0'; c.font = '700 54px Inter, system-ui, sans-serif'; c.fillText('SPCM', 20, 70); c.fillStyle = '#9aa0aa'; c.font = '500 30px ui-monospace, Menlo, monospace'; c.fillText('single-photon counter', 20, 128); }) }));
  plate.position.set(0.95, 0.0, 0.332); g.add(plate);
  const bnc = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 16), M.steel); bnc.rotation.z = Math.PI / 2; bnc.position.set(1.45, -0.1, 0); g.add(bnc);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), new THREE.MeshBasicMaterial({ color: 0x3ddc84, toneMapped: false })); led.position.set(1.3, 0.18, 0.335); g.add(led);
  const flash = new THREE.PointLight(ORANGE, 0, 4, 1.5); flash.position.set(-0.5, 0, 0); g.add(flash);
  return { g, sensorMat, flash, bncLocal: V(1.5, -0.1, 0) };
}

// Bench counter with a digital readout. Returns screen mesh with a canvas texture (320x150 drawing space).
export function counterUnit(M) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.5, 0.9, 3, 0.05), M.plasticGrey); body.position.y = 0.3; g.add(body);
  for (const [x, z] of [[-0.6, -0.35], [0.6, -0.35], [-0.6, 0.35], [0.6, 0.35]]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 12), M.rubber); f.position.set(x, 0.025, z); g.add(f); }
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(1.32, 0.42, 0.04, 2, 0.015), M.anod); bezel.position.set(0, 0.36, 0.45); bezel.rotation.x = -0.25; g.add(bezel);
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 150; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.38), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); screen.position.set(0, 0.36, 0.472); screen.rotation.x = -0.25; g.add(screen);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 16), i === 0 ? new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.4 }) : M.anodLight); b.rotation.x = Math.PI / 2; b.position.set(-0.45 + i * 0.16, 0.1, 0.455); g.add(b); }
  const bnc = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 16), M.steel); bnc.rotation.x = Math.PI / 2; bnc.position.set(0, 0.3, -0.5); g.add(bnc);
  return { g, screen, cv, tex, bncLocal: V(0, 0.3, -0.55) };
}

// Plain iris diaphragm on a post (decor on the input beam)
export function iris(M) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 16, 40), M.anod); ring.rotation.y = Math.PI / 2; g.add(ring);
  const leaves = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.2, 40), new THREE.MeshStandardMaterial({ color: 0x1a1b1f, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide })); leaves.rotation.y = Math.PI / 2; g.add(leaves);
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8), M.steel); lever.position.set(0, 0.25, 0.08); lever.rotation.x = 0.5; g.add(lever);
  return g;
}

export function cableBetween(M, a, b, sag = 0.35) {
  const mid = a.clone().lerp(b, 0.5); mid.y = Math.min(a.y, b.y) - sag; mid.y = Math.max(0.04, mid.y);
  const a2 = a.clone(); const pts = [a2, a2.clone().lerp(mid, 0.4).setY(Math.max(0.05, a.y - sag * 0.6)), mid, mid.clone().lerp(b, 0.6).setY(0.05), b];
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.022, 8), M.rubber);
}
