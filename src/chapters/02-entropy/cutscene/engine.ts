// Real-time 3D cutscene for checkpoint 2 (perfume spray / entropy).
// The animation is a pure function of time t (renderAt), driven by the player's clock.
// A scripted "director" camera runs by default; the viewer can grab the camera at any time
// (rotate, zoom/pinch, pan) and go back to the director view. Objects are not interactive.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { ROOM, A, R } from './sim.ts';
import { buildRoom } from './props.ts';
import { N, EVERY, type SimData, type Story, clamp, lerp, smooth, ramp, win, posOn, pathUpTo } from './story.ts';

const ORANGE = 0xf0883e;
type Shot = { p: THREE.Vector3; q: THREE.Vector3 };

const OVERLAY = `
<div class="cp2-eyebrow" data-id="eyebrow">CHECKPOINT 02 · ENTROPY</div>
<div class="cp2-tag" data-id="tag">SIMULATION · IDEALISED CLASSICAL MODEL</div>
<div class="cp2-meter" data-id="meter"><div class="lab" data-id="mlab">YOUR UNCERTAINTY</div>
  <div class="val"><span data-id="mval">0.0</span><small>bits</small></div><div class="sub" data-id="msub">≈ 1 square</div>
  <div class="bar"><div class="fill" data-id="mfill"></div></div>
  <div class="ticks"><span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span></div>
  <div class="term">ENTROPY · in bits</div></div>
<div class="cp2-chip" data-id="chance"><small>CHANCE ON THIS SQUARE</small><span data-id="chv">100%</span></div>
<div class="cp2-chip" data-id="thisone"></div>
<div class="cp2-bubble" data-id="bubble"><div class="cp2-bubblelab">ZOOM · OUR MOLECULE MEETS AIR MOLECULES</div></div>
<div class="cp2-q" data-id="qpanel"><div class="lab">HOW MANY YES/NO QUESTIONS?</div>
  <div class="q"><span data-id="qn">0</span> <span data-id="qw">questions</span><small data-id="qs"></small></div>
  <svg data-id="qsvg" viewBox="0 0 256 256"></svg><div class="term" data-id="qterm"></div></div>
<div class="cp2-laplace" data-id="laplace"><div class="card"><div class="yr">PARIS · 1814</div><div class="nm">Pierre-Simon Laplace</div>
  <div class="ro">mathematician and astronomer</div>
  <div class="list"><div class="it" data-id="l1"><small>KNOW</small>where every particle started</div><div class="it" data-id="l2"><small>KNOW</small>how fast each was going</div><div class="it" data-id="l3"><small>KNOW</small>every law of motion</div></div>
  <div class="ro big" data-id="l4">…and nothing would be uncertain.</div>
  <div class="src">Paraphrased from A Philosophical Essay on Probabilities (1814)</div></div></div>
<div class="cp2-rewind" data-id="rewind">◀◀ REWIND</div>
<div class="cp2-callout" data-id="callout"><span data-id="cot"></span><small data-id="cos"></small></div>
<div class="cp2-nudge" data-id="nudge"><b>━ </b>exact start<br><i>━ </i>start moved by 0.000001</div>
<div class="cp2-title" data-id="title"><i>NEXT · CHECKPOINT 03</i><b>One photon. One piece of glass.</b><span>Is there randomness even a demon couldn’t predict?</span></div>`;

export class EntropyEngine {
  free = false;
  onFreeChange?: (free: boolean) => void;
  private el: Record<string, HTMLElement> = {};
  private renderer: THREE.WebGLRenderer; private composer: EffectComposer; private bloom: UnrealBloomPass;
  private scene = new THREE.Scene(); private cam: THREE.PerspectiveCamera; private controls: OrbitControls;
  private W = 1280; private H = 720; private ro: ResizeObserver;
  private returnFrom: { p: THREE.Vector3; q: THREE.Vector3; t0: number } | null = null;
  private lastQ = new THREE.Vector3(4, 1, 4);
  // scene objects
  private room = new THREE.Group(); private tiles: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = []; private fadeState = 1;
  private props!: ReturnType<typeof buildRoom>; private gridMat!: THREE.LineBasicMaterial; private haze!: THREE.PointsMaterial; private molGeo = new THREE.BufferGeometry(); private molPos = new Float32Array(N * 3);
  private molMat!: THREE.PointsMaterial; private airPts!: THREE.Points; private me = new THREE.Group();
  private meCore!: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>; private meGlow!: THREE.Sprite;
  private lineA!: Line2; private lineB!: Line2; private meB!: THREE.Mesh; private lastDrawA = -1; private lastDrawB = -1;
  private two = new THREE.Group(); private twoTiles: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private twoN = 500; private twoBase = new Float32Array(500 * 3); private twoPos = new Float32Array(500 * 3); private twoGeo = new THREE.BufferGeometry(); private twoMat!: THREE.PointsMaterial;
  // zoom bubble
  private bubRT = new THREE.WebGLRenderTarget(512, 512, { samples: 4 }); private bubCam = new THREE.PerspectiveCamera(40, 1, 1.05, 2.4);
  private hud = new THREE.Scene(); private hudCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  private bubDisc!: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>; private bubRing!: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private lensRing!: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; private conGeo = new THREE.BufferGeometry(); private con!: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private TILE_OFF = new THREE.Color(0x141924); private TILE_ON = new THREE.Color(0xff9a4d);

  constructor(private host: HTMLElement, private d: SimData, private S: Story, opts: { pixelRatio?: number; capture?: boolean } = {}) {
    // DOM overlays (labels always face the viewer because they are projected 2D)
    const ov = document.createElement('div'); ov.className = 'cp2-overlay'; ov.innerHTML = OVERLAY; host.appendChild(ov);
    ov.querySelectorAll<HTMLElement>('[data-id]').forEach(e => { this.el[e.dataset.id!] = e; });
    let q = ''; for (let k = 0; k < 64; k++) q += `<rect data-k="${k}" x="${(k % 8) * 32 + 2}" y="${Math.floor(k / 8) * 32 + 2}" width="28" height="28" rx="4"/>`;
    this.el.qsvg.innerHTML = q;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !!opts.capture });
    this.renderer.setPixelRatio(opts.pixelRatio ?? Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.className = 'cp2-canvas';
    host.prepend(this.renderer.domElement);
    this.cam = new THREE.PerspectiveCamera(38, 16 / 9, 0.05, 120);
    this.build();
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.7, 0.5, 0.72); this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    // free camera: rotate (drag / one finger), zoom (wheel / pinch), pan (right-drag / two fingers)
    this.controls = new OrbitControls(this.cam, this.renderer.domElement);
    this.controls.enableDamping = true; this.controls.dampingFactor = 0.08; this.controls.minDistance = 1.2; this.controls.maxDistance = 40;
    this.controls.screenSpacePanning = true; this.controls.enabled = true;
    this.controls.addEventListener('start', () => { if (!this.free) { this.free = true; this.returnFrom = null; this.onFreeChange?.(true); } });

    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); this.resize();
  }

  /** Go back to the scripted camera, blending from wherever the viewer left it. */
  backToDirector(now: number) {
    if (!this.free) return;
    this.returnFrom = { p: this.cam.position.clone(), q: this.controls.target.clone(), t0: now };
    this.free = false; this.onFreeChange?.(false);
  }

  private resize() {
    const r = this.host.getBoundingClientRect(); this.W = Math.max(320, r.width); this.H = Math.max(180, r.height);
    this.renderer.setSize(this.W, this.H, false); this.composer.setSize(this.W, this.H);
    this.cam.aspect = this.W / this.H; this.cam.updateProjectionMatrix();
    this.hudCam.right = this.W; this.hudCam.top = this.H; this.hudCam.updateProjectionMatrix();
    const res = new THREE.Vector2(this.W, this.H); (this.lineA.material as LineMaterial).resolution.copy(res); (this.lineB.material as LineMaterial).resolution.copy(res);
    const s = Math.min(this.W / 1280, this.H / 720); this.host.style.setProperty('--cp2-s', String(s));
  }

  dispose() { this.ro.disconnect(); this.controls.dispose(); this.renderer.dispose(); this.bubRT.dispose(); this.host.querySelector('.cp2-overlay')?.remove(); this.renderer.domElement.remove(); }

  private build() {
    const { scene, room } = this;
    scene.background = new THREE.Color(0x0b0d12); scene.fog = new THREE.Fog(0x0b0d12, 24, 46);
    const pmrem = new THREE.PMREMGenerator(this.renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
    scene.add(new THREE.HemisphereLight(0x8fa6c8, 0x1a120c, 0.35));
    const key = new THREE.DirectionalLight(0xffffff, 0.6); key.position.set(10, 12, 8); scene.add(key);
    const rim = new THREE.DirectionalLight(0x6f8cff, 0.9); rim.position.set(-6, 4, 12); scene.add(rim);
    scene.add(room);
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.props = buildRoom(this.renderer); room.add(this.props.group);
    // probability overlay on the floor: glowing squares + a faint 8x8 grid
    const tileGeo = new THREE.PlaneGeometry(0.94, 0.94);
    for (let k = 0; k < 64; k++) { const m = new THREE.Mesh(tileGeo, new THREE.MeshBasicMaterial({ color: 0xff9a4d, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set((k % 8) + 0.5, 0.006, Math.floor(k / 8) + 0.5); m.renderOrder = 2; room.add(m); this.tiles.push(m); }
    const gp: number[] = []; for (let i = 0; i <= 8; i++) { gp.push(i, 0.008, 0, i, 0.008, 8, 0, 0.008, i, 8, 0.008, i); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
    this.gridMat = new THREE.LineBasicMaterial({ color: 0xffd9b8, transparent: true, opacity: 0.18, depthWrite: false }); room.add(new THREE.LineSegments(gg, this.gridMat));
    // sprite
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const spr = new THREE.CanvasTexture(c); spr.colorSpace = THREE.SRGBColorSpace;
    // perfume molecules
    this.molGeo.setAttribute('position', new THREE.BufferAttribute(this.molPos, 3));
    this.molMat = new THREE.PointsMaterial({ size: 0.14, map: spr, color: 0xffb38a, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    const mols = new THREE.Points(this.molGeo, this.molMat); mols.frustumCulled = false; scene.add(mols);
    // soft mist: big, faint sprites riding on the same molecule positions (a cheap volumetric look)
    const hazeGeo = new THREE.BufferGeometry(); hazeGeo.setAttribute('position', this.molGeo.getAttribute('position')); hazeGeo.setDrawRange(0, 900);
    this.haze = new THREE.PointsMaterial({ size: 0.55, map: spr, color: 0xffe2c8, transparent: true, opacity: 0.04, depthWrite: false, blending: THREE.NormalBlending });
    const hz = new THREE.Points(hazeGeo, this.haze); hz.frustumCulled = false; scene.add(hz);
    // air molecules
    const air: number[] = []; for (let x = A; x <= ROOM.X - A + 1e-9; x += A) for (let y = A; y <= ROOM.Y - A + 1e-9; y += A) for (let z = A; z <= ROOM.Z - A + 1e-9; z += A) air.push(x, y, z);
    const airGeo = new THREE.BufferGeometry(); airGeo.setAttribute('position', new THREE.Float32BufferAttribute(air, 3));
    this.airPts = new THREE.Points(airGeo, new THREE.PointsMaterial({ size: 0.035, map: spr, color: 0x6d7fa3, transparent: true, opacity: 0.35, depthWrite: false })); room.add(this.airPts);
    const airSph = new THREE.InstancedMesh(new THREE.SphereGeometry(R, 20, 14), new THREE.MeshStandardMaterial({ color: 0x7f93b8, roughness: 0.35, metalness: 0.1 }), air.length / 3);
    { const m = new THREE.Matrix4(); for (let i = 0; i < air.length / 3; i++) { m.makeTranslation(air[i * 3], air[i * 3 + 1], air[i * 3 + 2]); airSph.setMatrixAt(i, m); } }
    airSph.layers.set(1); scene.add(airSph);
    // our molecule
    scene.add(this.me);
    this.meCore = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffd2a8, transparent: true })); this.me.add(this.meCore);
    this.meGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: spr, color: ORANGE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.me.add(this.meGlow);
    const meBub = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), new THREE.MeshStandardMaterial({ color: 0xff9a4d, emissive: 0xf0883e, emissiveIntensity: 1.5 })); meBub.layers.set(1); this.me.add(meBub);
    const mkLine = (color: number, width: number) => { const m = new LineMaterial({ color, linewidth: width, transparent: true, opacity: 1 }); const l = new Line2(new LineGeometry(), m); l.frustumCulled = false; l.visible = false; scene.add(l); return l; };
    this.lineA = mkLine(ORANGE, 2.6); this.lineB = mkLine(0x7fd3ff, 2.2);
    this.meB = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), new THREE.MeshBasicMaterial({ color: 0xbfeaff })); this.meB.visible = false; scene.add(this.meB);
    // closing: a cloud over exactly two squares, in the middle of the room
    this.two.position.set(4, 0.01, 4); scene.add(this.two);
    this.twoTiles = [-0.52, 0.52].map(x => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96), new THREE.MeshBasicMaterial({ color: 0x141924, transparent: true })); m.rotation.x = -Math.PI / 2; m.position.x = x; this.two.add(m); return m; });
    { let a = 7; const r = () => (a = (a * 16807) % 2147483647) / 2147483647; for (let i = 0; i < this.twoN; i++) { this.twoBase[i * 3] = (i % 2 ? 0.52 : -0.52) + (r() - 0.5) * 0.9; this.twoBase[i * 3 + 1] = 0.05 + r() * 0.75; this.twoBase[i * 3 + 2] = (r() - 0.5) * 0.9; } }
    this.twoGeo.setAttribute('position', new THREE.BufferAttribute(this.twoPos, 3));
    this.twoMat = new THREE.PointsMaterial({ size: 0.05, map: spr, color: 0xffb38a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.two.add(new THREE.Points(this.twoGeo, this.twoMat));
    // HUD for the zoom bubble
    this.bubDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ map: this.bubRT.texture, transparent: true })); this.hud.add(this.bubDisc);
    this.bubRing = new THREE.Mesh(new THREE.RingGeometry(1, 1.017, 64), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true })); this.hud.add(this.bubRing);
    this.lensRing = new THREE.Mesh(new THREE.RingGeometry(16, 18, 48), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true })); this.hud.add(this.lensRing);
    this.conGeo.setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.con = new THREE.Line(this.conGeo, new THREE.LineBasicMaterial({ color: ORANGE, transparent: true })); this.hud.add(this.con);
    this.bubCam.layers.enable(1);
  }

  // ------------------------------------------------------------ director camera
  private CEN = new THREE.Vector3(4, 1.0, 4);
  private wide(a: number): Shot { const r = 13.6, k = this.W / this.H < 1.3 ? 1.35 : 1; return { p: new THREE.Vector3(this.CEN.x + r * k * Math.sin(a), 8.2 * k, this.CEN.z + r * k * Math.cos(a)), q: this.CEN.clone() }; }
  private close(k = 0): Shot { return { p: new THREE.Vector3(lerp(1.75, 2.7, k), lerp(1.68, 2.0, k), lerp(0.75, 1.35, k)), q: new THREE.Vector3(lerp(0.45, 0.95, k), 1.47, lerp(0.42, 0.9, k)) }; }
  private blend(a: Shot, b: Shot, k: number): Shot { return { p: a.p.clone().lerp(b.p, k), q: a.q.clone().lerp(b.q, k) }; }
  private shotAt(t: number, meP: THREE.Vector3): Shot {
    const { B, FLASH, REW, demon0 } = this.S;
    if (t < FLASH[0]) return this.close(t / FLASH[0]);
    if (t < REW[1]) return this.wide(0.62 + 0.02 * (t - FLASH[0]));
    if (t < B[1].start) return this.close(0.6 + 0.4 * ((t - REW[1]) / (B[1].start - REW[1])));
    const a = 0.62 + 0.006 * (t - B[1].start);
    if (t < this.S.closeEnd) return this.blend(this.close(1), this.wide(a), ramp(t, B[1].start, this.S.closeEnd));
    if (t < B[5].start) return this.wide(a);
    const dem: Shot = { p: meP.clone().add(new THREE.Vector3(3.2, 3.0, 4.6)), q: meP.clone().lerp(this.CEN, 0.35) };
    if (t < B[6].start) return this.blend(this.wide(a), dem, ramp(t, demon0, demon0 + 2.2) * (1 - 0.55 * ramp(t, demon0 + 6.5, demon0 + 9)));
    if (t < B[7].start) return this.blend(this.blend(this.wide(a), dem, 0.45), this.wide(a + 0.25), ramp(t, B[6].start, B[6].start + 2.5));
    const tw: Shot = { p: new THREE.Vector3(4.6, 2.2, 7.6), q: new THREE.Vector3(4, 0.35, 4) };
    return this.blend(this.wide(a), tw, ramp(t, B[7].start + 0.5, B[7].start + 2.6));
  }

  // ------------------------------------------------------------ overlays
  private show(id: string, o: number) { const e = this.el[id]; e.style.opacity = o.toFixed(3); e.style.visibility = o > 0.002 ? 'visible' : 'hidden'; }
  private v3 = new THREE.Vector3();
  private toScreen(p: THREE.Vector3): [number, number, boolean] { this.v3.copy(p).project(this.cam); return [(this.v3.x + 1) / 2 * this.W, (1 - this.v3.y) / 2 * this.H, this.v3.z < 1]; }
  private place(id: string, p: THREE.Vector3, dy = 14) { const [x, y, ok] = this.toScreen(p); const e = this.el[id]; e.style.left = x + 'px'; e.style.top = (y - dy) + 'px'; return ok; }
  private setMeter(h: number, demon: boolean) {
    this.el.mval.textContent = h.toFixed(1); const sq = Math.pow(2, h);
    this.el.msub.textContent = h < 0.05 ? '≈ 1 square' : `≈ ${sq < 10 ? sq.toFixed(1) : Math.round(sq)} squares`;
    this.el.mfill.style.width = (clamp(h / 6) * 100).toFixed(1) + '%';
    this.el.mlab.textContent = demon ? 'THE DEMON’S UNCERTAINTY' : 'YOUR UNCERTAINTY'; this.el.mlab.style.color = demon ? '#f0883e' : '#9aa4b2';
  }
  private setQ(q: number) { // q = halvings done; squares left = 64 / 2^q; questions still needed = 6 - q (target square: x=5, z=5)
    let x0 = 0, x1 = 8, z0 = 0, z1 = 8;
    for (let i = 0; i < q; i++) { if (i % 2 === 0) { const m = (x0 + x1) / 2; if (5 < m) x1 = m; else x0 = m; } else { const m = (z0 + z1) / 2; if (5 < m) z1 = m; else z0 = m; } }
    this.el.qsvg.querySelectorAll('rect').forEach((r, k) => { const x = k % 8, z = Math.floor(k / 8); r.setAttribute('fill', x >= x0 && x < x1 && z >= z0 && z < z1 ? '#f0883e' : '#1a2030'); });
    const sq = 64 / 2 ** q, n = 6 - q; this.el.qn.textContent = String(n); this.el.qw.textContent = n === 1 ? 'question' : 'questions';
    this.el.qs.textContent = `${sq} square${sq > 1 ? 's' : ''} it could be on`;
  }

  // ------------------------------------------------------------ one frame
  renderAt(t: number, now = performance.now() / 1000) {
    const { d, S } = this, { B, K, FLASH, REW, demon0, BUBW } = S;
    const st = S.simT(t), s = st / EVERY, i0 = Math.min(d.nSnap - 1, Math.floor(s)), i1 = Math.min(d.nSnap - 1, i0 + 1), f = s - i0;
    const o0 = i0 * N * 3, o1 = i1 * N * 3, mp = this.molPos, sn = d.snaps;
    for (let k = 0; k < N * 3; k++) mp[k] = sn[o0 + k] + (sn[o1 + k] - sn[o0 + k]) * f;
    const meA = posOn(d.pathA, st), meP = new THREE.Vector3(...meA);
    mp[d.TR * 3] = mp[d.TR * 3 + 1] = mp[d.TR * 3 + 2] = -100;
    (this.molGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true; this.me.position.copy(meP);

    const inFlash = t >= FLASH[0] && t < FLASH[1];
    const demonOn = t >= demon0 && t < B[7].start;
    const si = Math.round(clamp(s, 0, d.nSnap - 1)) * 64, P = d.Ps;
    const meCell = Math.min(7, Math.max(0, Math.floor(meA[2]))) * 8 + Math.min(7, Math.max(0, Math.floor(meA[0])));
    const dk = demonOn ? ramp(t, demon0 + 1.2, demon0 + 3.2) : 0;
    const tileShow = t < S.closeEnd && !inFlash ? ramp(t, B[1].start + 0.3, B[1].start + 2.5) : 1;
    const board = K('board'), sweep = t >= board.start && t < board.start + 2.2 ? (t - board.start) / 1.6 : -1;
    const roomFade = 1 - ramp(t, B[7].start + 0.3, B[7].start + 2.0);
    for (let k = 0; k < 64; k++) {
      let v = lerp(Math.sqrt(P[si + k]), k === meCell ? 1 : 0, dk) * tileShow * roomFade;
      v *= 1;
      const row = Math.floor(k / 8) + (k % 8); if (sweep >= 0 && Math.abs(sweep * 16 - row) < 1.2) v = Math.max(v, 0.25);
      this.tiles[k].material.opacity = 0.85 * v;
    }
    // molecule look: small in the close-up, bigger in wide shots
    const closeK = t < FLASH[0] || (t >= REW[1] && t < S.closeEnd) ? (t < B[1].start ? 1 : 1 - ramp(t, B[1].start, S.closeEnd)) : 0;
    const MOLSIZE = lerp(0.16, 0.035, closeK);
    this.molMat.size = MOLSIZE;
    this.molMat.opacity = 0.9 * lerp(1, 0.55, closeK) * (1 - 0.72 * (demonOn ? ramp(t, demon0 + 0.6, demon0 + 2) : 0)) * roomFade;
    this.bloom.strength = lerp(0.7, 0.35, closeK);
    const meK = Math.max(win(t, B[0].voiceStart + 1.0, B[1].start + 5, 0.6), win(t, BUBW[0], BUBW[1], 0.6), demonOn ? 1 : 0);
    this.meGlow.material.opacity = meK; this.meCore.material.opacity = meK; this.meCore.visible = meK > 0.01;
    this.meGlow.scale.setScalar(lerp(0.45 + 0.12 * Math.sin(t * 5), 0.12, closeK));
    this.room.visible = roomFade > 0.001; this.gridMat.opacity = 0.18 * roomFade * tileShow;
    if (Math.abs(roomFade - this.fadeState) > 0.001) { const was = this.fadeState >= 0.999, now1 = roomFade >= 0.999; this.props.setFade(roomFade); if (was !== now1) this.props.group.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) { m.transparent = !now1 || m.transparent; m.needsUpdate = true; } }); this.fadeState = roomFade; }
    this.haze.opacity = (0.01 + 0.04 * clamp(1 - S.Hat(st) / 5)) * roomFade * lerp(1, 0.2, closeK) * (demonOn ? 0.15 : 1); this.haze.size = lerp(0.55, 0.18, closeK);
    // demon paths (rebuilt only when they grow)
    const pathsOn = demonOn;
    if (pathsOn) {
      const sA = lerp(0, st, smooth((t - demon0) / 4.5));
      if (Math.abs(sA - this.lastDrawA) > 0.02) { this.lineA.geometry.dispose(); const g = new LineGeometry(); g.setPositions(pathUpTo(d.pathA, Math.max(0.01, sA))); this.lineA.geometry = g; this.lastDrawA = sA; }
      this.lineA.visible = true; (this.lineA.material as LineMaterial).opacity = 1;
      const nudge = K('nudge'), qk = t >= B[6].start ? smooth((t - nudge.start) / 5.0) : 0, sB = lerp(0, st, qk);
      this.lineB.visible = qk > 0; this.meB.visible = qk > 0;
      if (qk > 0) { if (Math.abs(sB - this.lastDrawB) > 0.02) { this.lineB.geometry.dispose(); const g = new LineGeometry(); g.setPositions(pathUpTo(d.pathB, Math.max(0.01, sB))); this.lineB.geometry = g; this.lastDrawB = sB; } this.meB.position.set(...posOn(d.pathB, sB)); }
    } else { this.lineA.visible = this.lineB.visible = this.meB.visible = false; this.lastDrawA = this.lastDrawB = -1; }
    // closing two-square cloud
    const tw = ramp(t, S.twoAt - 0.2, S.twoAt + 1.5); this.two.visible = tw > 0.001;
    if (this.two.visible) { const b = this.twoBase, p = this.twoPos; for (let k = 0; k < this.twoN; k++) { p[k * 3] = b[k * 3] + 0.03 * Math.sin(t * 1.3 + k); p[k * 3 + 1] = b[k * 3 + 1] + 0.03 * Math.cos(t * 1.1 + k * 1.7); p[k * 3 + 2] = b[k * 3 + 2] + 0.03 * Math.sin(t * 0.9 + k * 2.3); }
      (this.twoGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true; this.twoMat.opacity = 0.8 * tw; this.twoTiles.forEach(m => { m.material.color.copy(this.TILE_OFF).lerp(this.TILE_ON, 0.38 * tw); m.material.opacity = tw; }); }

    // camera: director, free, or blending back to the director
    const sh = this.shotAt(t, meP);
    if (this.free) { this.controls.update(); }
    else {
      let p = sh.p, q = sh.q;
      if (this.returnFrom) { const k = smooth((now - this.returnFrom.t0) / 1.1); p = this.returnFrom.p.clone().lerp(sh.p, k); q = this.returnFrom.q.clone().lerp(sh.q, k); if (k >= 1) this.returnFrom = null; }
      this.cam.position.copy(p); this.cam.lookAt(q); this.controls.target.copy(q); this.lastQ.copy(q);
    }
    this.cam.updateMatrixWorld();
    this.composer.render();

    // zoom bubble on our molecule
    const bk = win(t, BUBW[0], BUBW[1], 0.6), br = Math.min(150, this.H * 0.21), bx = this.W - br - 60, by = this.H * 0.53;
    if (bk > 0.001) {
      this.bubCam.position.copy(meP).add(new THREE.Vector3(0.75, 0.5, 1.15)); this.bubCam.lookAt(meP);
      const bg = this.scene.background, fog = this.scene.fog; this.scene.background = new THREE.Color(0x0e121b); this.scene.fog = null;
      this.molMat.size = 0.05; this.meGlow.visible = false; this.airPts.visible = false;
      this.renderer.setRenderTarget(this.bubRT); this.renderer.render(this.scene, this.bubCam); this.renderer.setRenderTarget(null);
      this.molMat.size = MOLSIZE; this.meGlow.visible = true; this.airPts.visible = true; this.scene.background = bg; this.scene.fog = fog;
      this.bubDisc.scale.setScalar(br); this.bubDisc.position.set(bx, this.H - by, 0); this.bubRing.scale.setScalar(br); this.bubRing.position.set(bx, this.H - by, 0);
      const [sx, sy] = this.toScreen(meP); this.lensRing.position.set(sx, this.H - sy, 0);
      const dx = bx - sx, dy = by - sy, dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
      this.conGeo.setFromPoints([new THREE.Vector3(sx + ux * 18, this.H - (sy + uy * 18), 0), new THREE.Vector3(bx - ux * br, this.H - (by - uy * br), 0)]);
      this.bubDisc.material.opacity = bk; this.bubRing.material.opacity = bk; this.lensRing.material.opacity = bk; this.con.material.opacity = bk * 0.8;
      this.renderer.autoClear = false; this.renderer.clearDepth(); this.renderer.render(this.hud, this.hudCam); this.renderer.autoClear = true;
      const e = this.el.bubble; e.style.left = (bx - br) + 'px'; e.style.top = (by + br + 12) + 'px'; e.style.width = 2 * br + 'px';
    }
    this.show('bubble', bk);

    // ---- DOM overlays
    this.show('rewind', win(t, REW[0], REW[1], 0.2));
    let mk = 0, h = S.Hat(st), demon = false;
    if (inFlash) mk = win(t, FLASH[0], FLASH[1], 0.25); else if (t >= B[1].start + 1.5) mk = ramp(t, B[1].start + 1.5, B[1].start + 2.5);
    if (demonOn) { demon = t >= demon0 + 1.2; h = lerp(S.Hat(st), 0, ramp(t, demon0 + 1.2, demon0 + 3.4)); }
    if (t >= B[7].start) { mk = ramp(t, S.twoAt + 0.8, S.twoAt + 1.8); h = 1; demon = false; }
    const lap = K('lap'), lapEnd = K('lapEnd');
    mk *= 1 - win(t, lap.start - 0.2, lapEnd.end + 0.3, 0.5);
    this.setMeter(h, demon); this.show('meter', mk * (1 - ramp(t, K('last').start + 0.3, K('last').start + 1.0)));
    const ck = win(t, K('chance').start, K('chanceEnd').end, 0.5) * (1 - win(t, BUBW[0], BUBW[1], 0.4));
    if (ck > 0.001) { const ok = this.place('chance', new THREE.Vector3(0.5, 0.05, 0.5)); const pc = P[si] * 100; this.el.chv.textContent = (pc >= 10 ? Math.round(pc) : pc.toFixed(1)) + '%'; this.show('chance', ok ? ck : 0); } else this.show('chance', 0);
    const th = K('thisone'), tk = clamp(win(t, th.start, th.start + 5.5, 0.4) + win(t, demon0 + 4.5, demon0 + 10, 0.5));
    if (tk > 0.001) { const ok = this.place('thisone', meP, 22); this.el.thisone.innerHTML = t > demon0 ? '<small>THE DEMON KNOWS</small>exactly here' : '<small>OUR MOLECULE</small>this one'; this.show('thisone', ok ? tk : 0); } else this.show('thisone', 0);
    // yes/no panel
    const qk = win(t, K('q').start, K('entropy').end + 0.3, 0.5); this.show('qpanel', qk);
    if (qk > 0.001) { let q = 0, term = 'squares = 2<sup>questions</sup>';
      const q5 = K('q5');
      if (t >= K('q6').start) q = 6; if (t >= q5.start) q = 5; if (t >= q5.start + (q5.end - q5.start) * 0.5) q = 4; if (t >= K('q0').start) q = 0;
      if (t >= K('entropy').start) term = 'ENTROPY = yes/no questions still needed · 1 bit each';
      this.setQ(q); this.el.qterm.innerHTML = term; }
    // Laplace card
    const list = K('lap');
    this.show('laplace', win(t, lap.start - 0.2, lapEnd.end + 0.3, 0.6));
    this.show('l1', ramp(t, list.start + 1.5, list.start + 2.0)); this.show('l2', ramp(t, lapEnd.start, lapEnd.start + 0.5)); this.show('l3', ramp(t, lapEnd.start + 0.9, lapEnd.start + 1.4)); this.show('l4', ramp(t, lapEnd.start + 1.8, lapEnd.start + 2.3));
    // callouts
    let cot = '', cos = '', c2 = 0; const dn = K('demonName'), seed = K('seed'), twoSq = K('twoSq');
    if (inFlash) { cot = 'A few seconds later…'; cos = 'WHERE IS IT NOW?'; c2 = win(t, FLASH[0], FLASH[1], 0.25); }
    else if (t >= dn.start && t < B[5].start) { cot = 'Laplace’s demon'; cos = 'A MIND THAT KNOWS THE STARTING CONDITIONS'; c2 = win(t, dn.start, B[5].start - 0.1, 0.4); }
    else if (t >= seed.start && t < B[6].start) { cot = 'Starting conditions = the seed'; cos = 'SAME START → SAME PATH, EVERY TIME'; c2 = win(t, seed.start, B[6].start, 0.4); }
    else if (t >= twoSq.start && t < twoSq.end + 0.3) { cot = '2 squares · 1 bit'; cos = 'AND NO SEED TO KNOW?'; c2 = win(t, twoSq.start, twoSq.end + 0.3, 0.4); }
    this.el.cot.textContent = cot; this.el.cos.textContent = cos; this.show('callout', c2); this.el.callout.classList.toggle('high', t >= B[7].start);
    this.show('nudge', win(t, K('nudge').start + 0.5, B[7].start + 0.4, 0.5));
    const last = K('last'), tt = ramp(t, last.start + 0.6, last.start + 1.6);
    this.show('title', tt); this.show('tag', 1 - tt); this.show('eyebrow', 1 - tt);
  }
}
