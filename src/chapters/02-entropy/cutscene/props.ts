// Realistic set dressing for checkpoint 2: a furnished room (wood floor, plaster walls, skirting,
// window with daylight, armchair, floor lamp, framed picture, side table) and a glass perfume
// bottle with a metal atomiser. Everything is procedural (no downloaded models or textures),
// PBR-shaded, and casts/receives shadows. The perfume molecules' physics is unchanged (sim.ts);
// the furniture is scenery only.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { ROOM, NOZZLE } from './sim.ts';

type Fadeable = THREE.Material & { opacity: number; transparent: boolean };

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true, rep: [number, number] = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; return t;
}
// deterministic noise helper
function rng(seed: number) { let a = seed; return () => (a = (a * 16807) % 2147483647) / 2147483647; }

function woodTextures() {
  const r = rng(11), W = 1024, H = 1024, planks = 8, pw = W / planks;
  const lengths: number[][] = []; for (let i = 0; i < planks; i++) { const L: number[] = []; let y = -r() * 300; while (y < H) { L.push(y); y += 420 + r() * 380; } lengths.push(L); }
  const map = canvasTex(W, H, g => {
    for (let i = 0; i < planks; i++) for (const y0 of lengths[i]) {
      const base = 100 + r() * 16; const hue = 24 + r() * 8;
      g.fillStyle = `hsl(${hue},${38 + r() * 10}%,${base / 4.2}%)`; g.fillRect(i * pw, y0, pw, 900);
      for (let k = 0; k < 40; k++) { g.strokeStyle = `hsla(${hue},40%,${12 + r() * 14}%,${0.08 + r() * 0.12})`; g.lineWidth = 1 + r() * 2.5;
        const x = i * pw + r() * pw; g.beginPath(); g.moveTo(x, y0); g.bezierCurveTo(x + (r() - .5) * 18, y0 + 200, x + (r() - .5) * 18, y0 + 400, x + (r() - .5) * 10, y0 + 800); g.stroke(); }
      g.fillStyle = 'rgba(10,6,3,.85)'; g.fillRect(i * pw, y0, pw, 3);
    }
    for (let i = 0; i <= planks; i++) { g.fillStyle = 'rgba(8,5,3,.9)'; g.fillRect(i * pw - 1.5, 0, 3, H); }
  }, true, [2, 2]);
  const rough = canvasTex(W, H, g => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 3000; k++) { g.fillStyle = `rgba(${r() > .5 ? 255 : 0},${r() > .5 ? 255 : 0},${r() > .5 ? 255 : 0},.05)`; g.fillRect(r() * W, r() * H, 2 + r() * 30, 1 + r() * 3); }
    for (let i = 0; i <= planks; i++) { g.fillStyle = '#fff'; g.fillRect(i * pw - 2, 0, 4, H); } }, false, [2, 2]);
  return { map, rough };
}
function plaster(color: string) {
  const r = rng(5);
  return canvasTex(512, 512, g => { g.fillStyle = color; g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(${r() > .5 ? '255,255,255' : '0,0,0'},${0.02 + r() * 0.03})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3); } }, true, [3, 2]);
}
function fabric() {
  const r = rng(9);
  return canvasTex(256, 256, g => { g.fillStyle = '#26303d'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) { g.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.03})`; g.fillRect(0, y, 256, 1); }
    for (let x = 0; x < 256; x += 2) { g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.04})`; g.fillRect(x, 0, 1, 256); } }, true, [4, 4]);
}
function painting() {
  const r = rng(21);
  return canvasTex(512, 384, g => { const gr = g.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, '#1d2a44'); gr.addColorStop(.6, '#c86a3a'); gr.addColorStop(1, '#2b1a14'); g.fillStyle = gr; g.fillRect(0, 0, 512, 384);
    g.fillStyle = '#f3c178'; g.beginPath(); g.arc(330, 210, 46, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(20,14,12,${0.6 + r() * .3})`; g.beginPath(); const x = r() * 512, w = 120 + r() * 220; g.moveTo(x - w, 384); g.lineTo(x, 230 + r() * 70); g.lineTo(x + w, 384); g.fill(); }
    for (let k = 0; k < 1500; k++) { g.fillStyle = `rgba(255,255,255,${r() * .04})`; g.fillRect(r() * 512, r() * 384, 2, 2); } });
}

export function buildRoom(renderer: THREE.WebGLRenderer) {
  RectAreaLightUniformsLib.init();
  const group = new THREE.Group(), fade: Fadeable[] = [];
  const mat = <T extends THREE.Material>(m: T) => { (m as unknown as Fadeable).transparent = false; fade.push(m as unknown as Fadeable); return m; };
  const add = (o: THREE.Object3D, cast = true, recv = true) => { o.traverse(c => { if ((c as THREE.Mesh).isMesh) { c.castShadow = cast; c.receiveShadow = recv; } }); group.add(o); return o; };
  const aniso = renderer.capabilities.getMaxAnisotropy();

  // floor
  const wood = woodTextures(); wood.map.anisotropy = wood.rough.anisotropy = aniso;
  const floorMat = mat(new THREE.MeshStandardMaterial({ map: wood.map, roughnessMap: wood.rough, roughness: 0.55, metalness: 0, envMapIntensity: 0.6 }));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.X, ROOM.Z), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.set(ROOM.X / 2, 0, ROOM.Z / 2); add(floor, false, true);
  // walls (front faces only: from outside the room they disappear, like a doll's-house cutaway)
  const wallMat = mat(new THREE.MeshStandardMaterial({ map: plaster('#2a2f3a'), roughness: 0.92, metalness: 0 }));
  const wallX = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.Z, ROOM.Y), wallMat); wallX.rotation.y = Math.PI / 2; wallX.position.set(0, ROOM.Y / 2, ROOM.Z / 2); add(wallX, false, true);
  const wallZ = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.X, ROOM.Y), wallMat); wallZ.position.set(ROOM.X / 2, ROOM.Y / 2, 0); add(wallZ, false, true);
  const trim = mat(new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.5 }));
  add(new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.16, ROOM.Z, 2, 0.01), trim).translateX(0.02).translateY(0.08).translateZ(ROOM.Z / 2));
  add(new THREE.Mesh(new RoundedBoxGeometry(ROOM.X, 0.16, 0.04, 2, 0.01), trim).translateX(ROOM.X / 2).translateY(0.08).translateZ(0.02));

  // window on the x=0 wall: frame, glass glow, and daylight coming in
  const win = new THREE.Group(); win.position.set(0.03, 2.1, 4.6);
  const winW = 2.2, winH = 1.7, bar = 0.07;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(winH, winW), new THREE.MeshBasicMaterial({ color: 0x6f86aa })); glow.rotation.y = Math.PI / 2; glow.position.x = -0.01; win.add(glow); fade.push(glow.material as unknown as Fadeable);
  const fr = (w: number, h: number, y: number, z: number) => { const m = new THREE.Mesh(new RoundedBoxGeometry(0.08, h, w, 2, 0.015), trim); m.position.set(0.02, y, z); win.add(m); };
  fr(winW + bar, bar, winH / 2, 0); fr(winW + bar, bar, -winH / 2, 0); fr(bar, winH, 0, winW / 2); fr(bar, winH, 0, -winW / 2); fr(bar * 0.6, winH, 0, 0); fr(winW, bar * 0.6, 0.15, 0);
  const sill = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.05, winW + 0.3, 2, 0.015), trim); sill.position.set(0.1, -winH / 2 - 0.05, 0); win.add(sill);
  add(win);
  const area = new THREE.RectAreaLight(0xbcd0ff, 1.6, winW, winH); area.position.set(0.05, 2.1, 4.6); area.lookAt(4, 1.6, 4.6); group.add(area);
  const sun = new THREE.DirectionalLight(0xffe3c4, 1.2); sun.position.set(-6, 7.5, 5.2); sun.target.position.set(3.5, 0, 4); group.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 25 }); sun.shadow.radius = 4;

  // framed picture on the z=0 wall
  const pic = new THREE.Group(); pic.position.set(5.2, 2.35, 0.03);
  const frameMat = mat(new THREE.MeshStandardMaterial({ color: 0x1b1410, roughness: 0.35, metalness: 0.2 }));
  pic.add(new THREE.Mesh(new RoundedBoxGeometry(1.7, 1.3, 0.06, 2, 0.02), frameMat).translateZ(0.01));
  const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), mat(new THREE.MeshStandardMaterial({ map: painting(), roughness: 0.8 }))); canvasMesh.position.z = 0.045; pic.add(canvasMesh);
  add(pic, true, true);

  // side table under the perfume (top at y = 1.12)
  const oak = mat(new THREE.MeshStandardMaterial({ map: wood.map.clone(), roughness: 0.4, color: 0xb08a68 }));
  const table = new THREE.Group(); table.position.set(0.48, 0, 0.48);
  table.add(new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.06, 0.9, 3, 0.02), oak).translateY(1.09));
  table.add(new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.1, 0.8, 2, 0.01), oak).translateY(1.01));
  for (const [x, z] of [[-.36, -.36], [.36, -.36], [-.36, .36], [.36, .36]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.98, 16), oak); leg.position.set(x, 0.49, z); table.add(leg); }
  add(table);

  // armchair
  const cloth = mat(new THREE.MeshPhysicalMaterial({ map: fabric(), roughness: 0.85, sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x4d5d75) }));
  const chair = new THREE.Group(); chair.position.set(6.3, 0, 1.5); chair.rotation.y = -0.6;
  chair.add(new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.38, 1.05, 4, 0.12), cloth).translateY(0.42));
  chair.add(new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.95, 0.26, 4, 0.12), cloth).translateY(0.95).translateZ(-0.42));
  for (const s of [-1, 1]) chair.add(new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.6, 1.05, 4, 0.1), cloth).translateX(s * 0.62).translateY(0.62));
  chair.add(new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.14, 0.86, 4, 0.06), cloth).translateY(0.66).translateZ(0.06));
  for (const [x, z] of [[-.5, -.42], [.5, -.42], [-.5, .42], [.5, .42]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.24, 12), oak); l.position.set(x, 0.12, z); chair.add(l); }
  add(chair);

  // floor lamp with a warm glow
  const brass = mat(new THREE.MeshStandardMaterial({ color: 0xc9a46a, metalness: 1, roughness: 0.28 }));
  const lamp = new THREE.Group(); lamp.position.set(7.4, 0, 0.6);
  lamp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.04, 32), brass).translateY(0.02));
  lamp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.2, 12), brass).translateY(1.12));
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0xf3e3c8, emissive: 0xffb36b, emissiveIntensity: 0.7, roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
  fade.push(shadeMat as unknown as Fadeable);
  lamp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.38, 40, 1, true), shadeMat).translateY(2.3));
  add(lamp, true, false);
  const bulb = new THREE.PointLight(0xffb36b, 3.5, 6, 2); bulb.position.set(7.4, 2.25, 0.6); group.add(bulb);

  // ---- the perfume bottle: thick faceted glass, amber liquid, metal collar and atomiser
  const bottle = new THREE.Group(); bottle.position.set(NOZZLE[0], 1.12, NOZZLE[2]);
  const prof = (pts: [number, number][]) => pts.map(([x, y]) => new THREE.Vector2(x, y));
  const glassGeo = new THREE.LatheGeometry(prof([[0, 0], [0.11, 0], [0.125, 0.01], [0.13, 0.03], [0.132, 0.2], [0.125, 0.235], [0.09, 0.255], [0.05, 0.265], [0.042, 0.285], [0, 0.285]]), 8);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: 0.12, ior: 1.5, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, attenuationColor: new THREE.Color(0xe8f0ff), attenuationDistance: 1.5, specularIntensity: 1, envMapIntensity: 1.4, flatShading: true });
  fade.push(glass as unknown as Fadeable);
  const body = new THREE.Mesh(glassGeo, glass); body.rotation.y = Math.PI / 8; bottle.add(body);
  const liquidMat = new THREE.MeshPhysicalMaterial({ color: 0xf2a34f, transmission: 0.9, thickness: 0.2, ior: 1.36, roughness: 0.05, attenuationColor: new THREE.Color(0xe07a20), attenuationDistance: 0.25, flatShading: true });
  fade.push(liquidMat as unknown as Fadeable);
  const liq = new THREE.Mesh(new THREE.LatheGeometry(prof([[0, 0.02], [0.112, 0.02], [0.118, 0.03], [0.12, 0.165], [0, 0.165]]), 8), liquidMat); liq.rotation.y = Math.PI / 8; bottle.add(liq);
  const chrome = mat(new THREE.MeshStandardMaterial({ color: 0xe6e9ef, metalness: 1, roughness: 0.12, envMapIntensity: 1.6 }));
  const gold = mat(new THREE.MeshStandardMaterial({ color: 0xd4a85a, metalness: 1, roughness: 0.2, envMapIntensity: 1.4 }));
  bottle.add(new THREE.Mesh(new THREE.LatheGeometry(prof([[0, 0.28], [0.05, 0.28], [0.056, 0.29], [0.056, 0.325], [0.048, 0.335], [0, 0.335]]), 48), gold));       // crimped collar
  bottle.add(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 32), chrome).translateY(0.35));                                                 // stem
  const act = new THREE.Mesh(new THREE.LatheGeometry(prof([[0, 0.36], [0.034, 0.36], [0.036, 0.37], [0.036, 0.39], [0.03, 0.398], [0, 0.4]]), 48), chrome); bottle.add(act); // actuator
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.27, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.2 })); tube.position.y = 0.15; bottle.add(tube);
  // the orifice faces the spray direction
  const dir = new THREE.Vector3(1, 0.12, 1).normalize();
  const ori = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 12), new THREE.MeshBasicMaterial({ color: 0x111111 }));
  ori.position.set(dir.x * 0.034, 0.38, dir.z * 0.034); ori.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); bottle.add(ori);
  bottle.scale.setScalar(1);
  add(bottle, true, true);

  const setFade = (k: number) => { for (const m of fade) { m.transparent = k < 0.999 || m.transparent; m.opacity = k; } area.intensity = 1.6 * k; bulb.intensity = 3.5 * k; sun.intensity = 1.2 * k; };
  return { group, setFade, nozzleTip: new THREE.Vector3(NOZZLE[0], NOZZLE[1], NOZZLE[2]) };
}
