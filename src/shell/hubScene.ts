// The portal hub: a dark glass hall with two door portals (STORY / CUSTOM) and, behind them,
// a ring of six checkpoint portals. On-rails camera: you click, the camera flies. No WASD.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

export type View = 'doors' | 'custom';
export type Anchor = { id: string; pos: THREE.Vector3; view: View; radius: number; halfH?: number };

const ORANGE = new THREE.Color('#f0883e'), BLUE = new THREE.Color('#8ab4ff'), GREEN = new THREE.Color('#5ee0a0');

const VIEWS: Record<View, { pos: THREE.Vector3; look: THREE.Vector3 }> = {
  doors: { pos: new THREE.Vector3(0, 1.75, 9), look: new THREE.Vector3(0, 1.9, 0) },
  custom: { pos: new THREE.Vector3(0, 1.8, -31), look: new THREE.Vector3(0, 1.9, -42) },
};

const portalVert = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const portalFrag = /* glsl */`
uniform float uTime; uniform vec3 uColor; uniform float uHover; uniform float uRound; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec2 p = vUv - .5; float r = length(p * vec2(1., uRound > .5 ? 1. : .55)); float a = atan(p.y, p.x);
  float swirl = noise(vec2(a * 2.2 + uTime * .25, r * 7. - uTime * .9)) * .6 + noise(vec2(a * 5. - uTime*.2, r * 16. - uTime * 1.6)) * .4;
  float rings = .5 + .5 * sin(r * 34. - uTime * 3.2);
  float core = smoothstep(.55, 0., r);
  vec3 col = uColor * (swirl * .9 + rings * .18) * (.35 + core * .9) + vec3(1.) * pow(core, 4.) * (.18 + uHover * .35);
  float edge = uRound > .5 ? smoothstep(.5, .46, length(p)) : 1.;
  gl_FragColor = vec4(col * (1. + uHover * .7), (.78 + core * .2) * edge);
}`;

function archShape(w: number, h: number) {
  const s = new THREE.Shape(), r = w / 2;
  s.moveTo(-r, 0); s.lineTo(-r, h - r); s.absarc(0, h - r, r, Math.PI, 0, true); s.lineTo(r, 0); s.lineTo(-r, 0);
  return s;
}

function makeDoor(color: THREE.Color, x: number) {
  const g = new THREE.Group(); g.position.set(x, 0, 0);
  const W = 2.6, H = 4.4, T = 0.16;
  const outer = archShape(W + T * 2, H + T), inner = archShape(W, H);
  outer.holes.push(new THREE.Path(inner.getPoints(48)));
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.35, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 48 }),
    new THREE.MeshPhysicalMaterial({ color: '#1a1e26', metalness: 0.9, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }));
  frame.position.z = -0.175; frame.castShadow = true; g.add(frame);
  // glowing inner rim
  const rimPts = inner.getPoints(96).map(p => new THREE.Vector3(p.x, p.y, 0.2));
  const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, false), 200, 0.035, 8),
    new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(2.6), toneMapped: false }));
  g.add(rim);
  const portalMat = new THREE.ShaderMaterial({ vertexShader: portalVert, fragmentShader: portalFrag, transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uColor: { value: color.clone() }, uHover: { value: 0 }, uRound: { value: 0 } } });
  const portal = new THREE.Mesh(new THREE.ShapeGeometry(inner, 48), portalMat);
  // remap UVs of the shape into 0..1
  const uv = portal.geometry.attributes.uv as THREE.BufferAttribute, pos = portal.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / W + 0.5, pos.getY(i) / H);
  g.add(portal);
  // light spill on the floor
  const light = new THREE.PointLight(color, 9, 9, 1.6); light.position.set(0, 1.6, 1.2); g.add(light);
  // pedestal step
  const step = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, 0.12, 1.6), new THREE.MeshPhysicalMaterial({ color: '#12151b', metalness: 0.6, roughness: 0.3, clearcoat: 1 }));
  step.position.set(0, 0.06, 0.2); step.receiveShadow = true; g.add(step);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, 0.015, 0.03), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(2), toneMapped: false }));
  stripe.position.set(0, 0.125, 1.0); g.add(stripe);
  return { group: g, portalMat, rim, light, center: new THREE.Vector3(x, H * 0.48, 0) };
}

function makeRing(i: number, color: THREE.Color) {
  const g = new THREE.Group();
  const angle = (i - 2.5) * 0.21, R = 13;
  g.position.set(Math.sin(angle) * R, 1.9 + Math.sin(i * 1.7) * 0.25, -42 + (R - Math.cos(angle) * R) - 0);
  g.lookAt(VIEWS.custom.pos.x, g.position.y, VIEWS.custom.pos.z);
  const ringMat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(2.4), toneMapped: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.045, 16, 128), ringMat); g.add(ring);
  const outer = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.09, 24, 128), new THREE.MeshPhysicalMaterial({ color: '#1b1f27', metalness: 0.95, roughness: 0.18, clearcoat: 1 }));
  g.add(outer);
  // tick marks around the ring (instrument look)
  const ticks = new THREE.Group();
  for (let k = 0; k < 36; k++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.02, k % 3 ? 0.06 : 0.12, 0.02), new THREE.MeshBasicMaterial({ color: '#c9d2e0', transparent: true, opacity: 0.55 }));
    const a = (k / 36) * Math.PI * 2; t.position.set(Math.cos(a) * 1.38, Math.sin(a) * 1.38, 0); t.rotation.z = a - Math.PI / 2; ticks.add(t);
  }
  g.add(ticks);
  const mat = new THREE.ShaderMaterial({ vertexShader: portalVert, fragmentShader: portalFrag, transparent: true, depthWrite: false,
    uniforms: { uTime: { value: i * 3.1 }, uColor: { value: color.clone() }, uHover: { value: 0 }, uRound: { value: 1 } } });
  const disk = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), mat); g.add(disk);
  return { group: g, ringMat, portalMat: mat, ticks, base: g.position.y };
}

export function createHub(canvas: HTMLCanvasElement, opts: { visited: number[] }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#07090d'); scene.fog = new THREE.FogExp2('#07090d', 0.028);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = envTex; scene.environmentIntensity = 0.35;
  const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 200);
  camera.position.copy(VIEWS.doors.pos).add(new THREE.Vector3(0, 0.4, 14)); // glide-in start
  const look = VIEWS.doors.look.clone();

  // floor: real reflections + a dark tinted glass layer on top
  const mirror = new Reflector(new THREE.PlaneGeometry(200, 200), { textureWidth: 1024, textureHeight: 1024, color: 0x3a3f48 });
  mirror.rotation.x = -Math.PI / 2; scene.add(mirror);
  const floorGlass = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#0a0c10', roughness: 0.35, metalness: 0.2, transparent: true, opacity: 0.82 }));
  floorGlass.rotation.x = -Math.PI / 2; floorGlass.position.y = 0.004; floorGlass.receiveShadow = true; scene.add(floorGlass);
  const grid = new THREE.GridHelper(200, 100, 0x2a313d, 0x161a21); (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material & { opacity: number }).opacity = 0.35; grid.position.y = 0.006; scene.add(grid);

  scene.add(new THREE.HemisphereLight('#9fb3d1', '#0b0d12', 0.35));
  const key = new THREE.DirectionalLight('#dfe6f2', 1.1); key.position.set(-6, 12, 8); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key);

  const story = makeDoor(ORANGE, -2.3), custom = makeDoor(BLUE, 2.3);
  story.group.rotation.y = 0.12; custom.group.rotation.y = -0.12; scene.add(story.group, custom.group);

  // floating glass shards + pillars (glass language)
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfe0ff', metalness: 0, roughness: 0.04, transmission: 1, thickness: 0.6, ior: 1.45, transparent: true, opacity: 0.9, envMapIntensity: 1.4 });
  const edgeMat = new THREE.LineBasicMaterial({ color: '#e6efff', transparent: true, opacity: 0.35 });
  const shards: { m: THREE.Object3D; s: number; p: number; y: number }[] = [];
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const geos = [new THREE.TetrahedronGeometry(0.5), new THREE.OctahedronGeometry(0.45), new THREE.IcosahedronGeometry(0.4, 0)];
  for (let i = 0; i < 46; i++) {
    const geo = geos[i % 3]; const m = new THREE.Mesh(geo, glass);
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
    const zBand = i < 30 ? -4 - rnd() * 14 : -34 - rnd() * 18;
    const x = (rnd() - 0.5) * 26; if (Math.abs(x) < 5 && zBand > -12) continue;
    m.position.set(x, 1 + rnd() * 6, zBand + (i < 30 ? 6 : 0)); m.scale.setScalar(0.4 + rnd() * 1.4);
    m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); scene.add(m); shards.push({ m, s: 0.1 + rnd() * 0.3, p: rnd() * 6, y: m.position.y });
  }
  for (const [x, z, h] of [[-9, -3, 9], [9, -3, 9], [-13, -10, 12], [13, -10, 12], [-7, -46, 10], [7, -46, 10], [-14, -40, 12], [14, -40, 12]] as const) {
    const geo = new THREE.BoxGeometry(0.9, h, 0.9); const p = new THREE.Mesh(geo, glass); p.position.set(x, h / 2, z);
    p.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat)); scene.add(p);
  }

  // six checkpoint rings behind the doors
  const rings = Array.from({ length: 6 }, (_, i) => makeRing(i, opts.visited.includes(i + 1) ? GREEN : ORANGE));
  rings.forEach(r => scene.add(r.group));
  const ringLight = new THREE.PointLight('#f0883e', 14, 20, 1.5); ringLight.position.set(0, 3, -38); scene.add(ringLight);

  // dust motes
  const dustGeo = new THREE.BufferGeometry(); const N = 900; const dp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { dp[i * 3] = (rnd() - 0.5) * 40; dp[i * 3 + 1] = rnd() * 9; dp[i * 3 + 2] = 12 - rnd() * 64; }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#cbd6ea', size: 0.025, transparent: true, opacity: 0.6, depthWrite: false }));
  scene.add(dust);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.5, 0.88); composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const anchors: Anchor[] = [
    { id: 'story', pos: story.center.clone(), view: 'doors', radius: 1.35, halfH: 2.15 },
    { id: 'custom', pos: custom.center.clone(), view: 'doors', radius: 1.35, halfH: 2.15 },
    ...rings.map((r, i) => ({ id: `cp${i + 1}`, pos: r.group.position.clone(), view: 'custom' as View, radius: 1.2 })),
  ];

  let view: View = 'doors', w = 1, h = 1, raf = 0, disposed = false, hover: string | null = null;
  const pointer = new THREE.Vector2(); const par = new THREE.Vector2();
  let flight: null | { curve: THREE.CatmullRomCurve3; lookFrom: THREE.Vector3; lookTo: THREE.Vector3; t0: number; dur: number; fov: number; done: () => void } = null;
  const clock = new THREE.Clock();
  let intro = 1; // glide-in

  function resize() {
    w = canvas.clientWidth || innerWidth; h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); composer.setSize(w, h); bloom.setSize(w, h);
    camera.aspect = w / h; camera.fov = w / h < 1 ? 72 : 55; camera.updateProjectionMatrix();
  }
  resize(); const ro = new ResizeObserver(resize); ro.observe(canvas);
  const onMove = (e: PointerEvent) => { pointer.set(e.clientX / w * 2 - 1, -(e.clientY / h) * 2 + 1); };
  addEventListener('pointermove', onMove);

  function flyTo(points: THREE.Vector3[], lookTo: THREE.Vector3, dur: number, done: () => void) {
    flight = { curve: new THREE.CatmullRomCurve3([camera.position.clone(), ...points], false, 'centripetal'), lookFrom: look.clone(), lookTo, t0: clock.elapsedTime, dur, fov: camera.fov, done };
  }
  const ease = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  const api = {
    anchors, camera,
    get view() { return view; },
    setHover(id: string | null) { hover = id; },
    /** screen position of an anchor; null if behind the camera */
    project(a: Anchor) {
      const v = a.pos.clone().project(camera); if (v.z > 1) return null;
      const edge = a.pos.clone().add(new THREE.Vector3(a.radius, 0, 0)).project(camera);
      const top = a.pos.clone().add(new THREE.Vector3(0, a.halfH ?? a.radius, 0)).project(camera);
      return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, r: Math.abs(edge.x - v.x) / 2 * w, ry: Math.abs(top.y - v.y) / 2 * h };
    },
    goCustom(done?: () => void) {
      if (flight) return; const c = custom.center;
      flyTo([new THREE.Vector3(c.x * 0.7, 1.9, 2.5), new THREE.Vector3(c.x, 1.9, -0.5), new THREE.Vector3(c.x * 0.5, 1.9, -14), VIEWS.custom.pos.clone()], VIEWS.custom.look.clone(), 2.1,
        () => { view = 'custom'; done?.(); });
    },
    goDoors(done?: () => void) {
      if (flight) return;
      flyTo([new THREE.Vector3(0, 3.2, -22), new THREE.Vector3(0, 2.6, 4), VIEWS.doors.pos.clone()], VIEWS.doors.look.clone(), 1.8, () => { view = 'doors'; done?.(); });
    },
    /** fly into an anchor (door or ring); done fires at the moment you pass through */
    enter(id: string, done: () => void) {
      if (flight) return; const a = anchors.find(x => x.id === id)!;
      const dir = a.pos.clone().sub(camera.position).normalize();
      flyTo([a.pos.clone().sub(dir.clone().multiplyScalar(1.2)), a.pos.clone().add(dir.multiplyScalar(0.6))], a.pos.clone().add(dir.clone().multiplyScalar(5)), 1.05, done);
    },
    onFrame: (_t: number) => {},
    dispose() {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('pointermove', onMove);
      scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mat = m.material as THREE.Material | THREE.Material[]; (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach(x => x.dispose()); });
      mirror.dispose(); envTex.dispose(); pmrem.dispose(); composer.dispose(); renderer.dispose(); renderer.forceContextLoss();
    },
  };

  const tmp = new THREE.Vector3();
  function frame() {
    if (disposed) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    story.portalMat.uniforms.uTime.value = t; custom.portalMat.uniforms.uTime.value = t * 1.1;
    story.portalMat.uniforms.uHover.value += ((hover === 'story' ? 1 : 0) - story.portalMat.uniforms.uHover.value) * 0.12;
    custom.portalMat.uniforms.uHover.value += ((hover === 'custom' ? 1 : 0) - custom.portalMat.uniforms.uHover.value) * 0.12;
    story.light.intensity = 9 + story.portalMat.uniforms.uHover.value * 10; custom.light.intensity = 9 + custom.portalMat.uniforms.uHover.value * 10;
    rings.forEach((r, i) => {
      r.portalMat.uniforms.uTime.value = t + i * 3.1; r.group.position.y = r.base + Math.sin(t * 0.8 + i) * 0.12;
      const hv = hover === `cp${i + 1}` ? 1 : 0; r.portalMat.uniforms.uHover.value += (hv - r.portalMat.uniforms.uHover.value) * 0.12;
      r.ticks.rotation.z = t * 0.15 * (i % 2 ? 1 : -1); const s = 1 + r.portalMat.uniforms.uHover.value * 0.08; r.group.scale.setScalar(s);
      anchors[2 + i].pos.copy(r.group.position);
    });
    shards.forEach(s => { s.m.rotation.x += dt * s.s * 0.4; s.m.rotation.y += dt * s.s; s.m.position.y = s.y + Math.sin(t * s.s * 2 + s.p) * 0.25; });
    dust.rotation.y = Math.sin(t * 0.05) * 0.05;

    if (flight) {
      const k = Math.min(1, (t - flight.t0) / flight.dur), e = ease(k);
      camera.position.copy(flight.curve.getPoint(e));
      look.lerpVectors(flight.lookFrom, flight.lookTo, Math.min(1, e * 1.4));
      camera.fov = flight.fov + Math.sin(k * Math.PI) * 6; camera.updateProjectionMatrix();
      camera.lookAt(look);
      if (k >= 1) { const d = flight.done; flight = null; camera.fov = w / h < 1 ? 72 : 55; camera.updateProjectionMatrix(); d(); }
    } else {
      const V = VIEWS[view];
      if (intro > 0) intro = Math.max(0, intro - dt * 0.45);
      const ie = ease(intro);
      par.lerp(pointer, 0.04);
      tmp.copy(V.pos).add(new THREE.Vector3(par.x * 0.35, par.y * 0.18 + ie * 0.4, ie * 14));
      camera.position.lerp(tmp, intro > 0 ? 1 : 0.08);
      look.lerp(V.look.clone().add(new THREE.Vector3(par.x * 0.6, par.y * 0.3, 0)), 0.08);
      camera.lookAt(look);
    }
    api.onFrame(t);
    composer.render();
  }
  frame();
  return api;
}
export type Hub = ReturnType<typeof createHub>;
