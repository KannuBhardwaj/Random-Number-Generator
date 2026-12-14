// Live Galton demo. It takes over the cutscene's scene at the handoff: same cabinet, same pegs, same steel ball, same camera.
import * as THREE from 'three';
import type { CutsceneScene } from '../cutscene/scene';
import { BALL_R, SB_R, buildPegBoard, makeGeo, makePath, timing, type Geo, type Timing, type Path } from '../cutscene/board';
import { SeededBoard, binOf, binomial } from './galton';

const ORANGE = 0xf0883e;
type Falling = { bits: number[]; path: Path; tm: Timing; k: number; main: boolean; inst: number; counted: boolean; hit?: number };

export type DemoState = {
  seed: string; rows: number; index: number; next: number[]; shown: boolean; pathOn: boolean; predictedBin: number | null;
  counts: number[]; total: number; busy: boolean;
  seedPred: { hits: number; total: number }; guesses: { hits: number; total: number }; guess: number | null;
  message: string;
};

export class GaltonDemo {
  private s: CutsceneScene; private three: THREE.Scene;
  private rows = 10; private geo: Geo = makeGeo(10); private seed = 2026n; private board = new SeededBoard(2026n, 10);
  private pegBoard: ReturnType<typeof buildPegBoard> | null = null; // null = the cutscene's own 10-row board is in use
  private clock = 0; private falling: Falling[] = []; private counts: number[] = Array(11).fill(0);
  private shown: number[] | null = null; private pathOn = false; private guess: number | null = null;
  private seedPred = { hits: 0, total: 0 }; private guesses = { hits: 0, total: 0 }; private message = '';
  private mainBusy = false; private mainRest: THREE.Vector3 | null = null; private mainRestUntil = 0;
  private bars: THREE.Group; private barMat: THREE.MeshPhysicalMaterial; private expected: THREE.InstancedMesh;
  private dashes: THREE.InstancedMesh; private small: THREE.InstancedMesh; private smallFree: number[] = [];
  active = false; private dirtyAt = 0; private dirty = false;
  onChange: (s: DemoState) => void = () => {};
  sfx: (type: string, g?: number, i?: number) => void = () => {};
  private lastTick = 0;

  constructor(s: CutsceneScene) {
    this.s = s; this.three = s.scene;
    this.bars = new THREE.Group(); this.three.add(this.bars); this.bars.visible = false;
    this.barMat = new THREE.MeshPhysicalMaterial({ color: ORANGE, emissive: ORANGE, emissiveIntensity: 0.12, roughness: 0.35, clearcoat: 0.8 }); // opaque so it shows through the glass front
    this.expected = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(ORANGE).multiplyScalar(2.2), toneMapped: false }), 13);
    this.expected.frustumCulled = false; this.expected.visible = false; this.three.add(this.expected);
    this.dashes = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.028, 0.07, 4, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(ORANGE).multiplyScalar(2.2), toneMapped: false }), 400);
    this.dashes.frustumCulled = false; this.dashes.count = 0; this.three.add(this.dashes);
    this.small = new THREE.InstancedMesh(new THREE.SphereGeometry(SB_R, 16, 10), s.materials.steel, 600);
    this.small.frustumCulled = false; this.small.castShadow = true; this.small.count = 600; this.three.add(this.small);
    this.hideAllSmall(); for (let i = 599; i >= 0; i--) this.smallFree.push(i);
  }

  // ------------------------------------------------------------------ lifecycle
  /** Take over the scene exactly as the cutscene left it (10 rows, seed 2026, ball waiting at the top). */
  activate() {
    this.active = true; this.clock = 0;
    this.s.parts.orangeDash.show(0); this.s.parts.ghostDash.show(0);
    this.bars.visible = true; this.expected.visible = true;
    if (this.rows !== 10 || this.seed !== 2026n || this.board.index > 0 || !this.bars.children.length) this.reset(2026n, 10);
    this.placeMainAtTop(1); this.emit();
  }
  deactivate() {
    this.active = false; this.pathOn = false; this.reset(2026n, 10);
    this.bars.visible = false; this.expected.visible = false; this.dashes.count = 0;
  }

  // ------------------------------------------------------------------ commands (from the panel)
  setSeed(seed: bigint) { this.reset(seed, this.rows); this.message = `New seed ${seed}. A different path, still predictable.`; this.emit(); }
  setRows(rows: number) { this.reset(this.seed, rows); this.message = rows === 1 ? 'One peg: left or right, a coin toss for anyone without the seed.' : `${rows} rows: ${rows + 1} bins.`; this.emit(); }
  replay() { this.reset(this.seed, this.rows); this.message = 'Back to the start of the seed. Watch it repeat ball for ball.'; this.emit(); }
  setGuess(k: number | null) { this.guess = k; this.emit(); }

  /** Show path is a toggle: while on, the next ball's path is drawn ahead of every drop. */
  showPath() {
    this.pathOn = !this.pathOn;
    if (!this.pathOn) { this.shown = null; this.dashes.count = 0; this.glowBin(0, 0); this.message = 'Path hidden. Drop blind, or guess a bin first.'; this.emit(); return; }
    if (this.mainBusy || this.mainRest) { this.message = 'Show path is on. The next ball\'s path appears when it reaches the top.'; this.emit(); return; }
    this.drawPath();
  }
  private drawPath() {
    const bits = this.board.peek(); this.shown = bits;
    const k = binOf(bits), path = makePath(this.geo, bits, { land: this.landPos(k, true) });
    const pts: THREE.Vector3[] = []; let prev = path(0), acc = 0;
    for (let u = 0.002; u <= this.rows + 1; u += 0.002) { const p = path(u); acc += p.distanceTo(prev); if (acc >= 0.2) { acc = 0; pts.push(p); } prev = p; }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    pts.forEach((p, i) => { const d = (pts[i + 1] ?? p).clone().sub(pts[i - 1] ?? p).normalize(); Q.setFromUnitVectors(up, d.lengthSq() ? d : up);
      M.compose(new THREE.Vector3(p.x, p.y, 0.22), Q, new THREE.Vector3(1, 1, 1)); this.dashes.setMatrixAt(i, M); });
    this.dashes.count = Math.min(400, pts.length); this.dashes.instanceMatrix.needsUpdate = true;
    this.glowBin(k, 1);
    this.message = `The seed says: bin ${k}. Now press Drop. Show path stays on for every next ball.`; this.emit();
  }

  drop() {
    if (this.mainBusy) return;
    const shownBefore = this.shown; const bits = this.board.take(); const k = binOf(bits);
    if (this.mainRest) this.mainRest = null;
    const tm = timing(this.clock + 0.05, this.rows, { hop: 0.28 });
    this.falling.push({ bits, path: makePath(this.geo, bits, { land: this.landPos(k, true) }), tm, k, main: true, inst: -1, counted: false });
    this.mainBusy = true; this.shown = null;
    if (shownBefore) this.seedPred.total++;
    if (this.guess !== null) this.guesses.total++;
    (this.falling[this.falling.length - 1] as Falling & { predicted?: boolean; guessed?: number | null }).predicted = !!shownBefore;
    (this.falling[this.falling.length - 1] as Falling & { guessed?: number | null }).guessed = this.guess;
    this.message = shownBefore ? 'Dropping… watch it follow the dashes.' : 'Dropping…'; this.emit();
  }

  dropMany(n: number) {
    if (this.mainBusy) return;
    this.dashes.count = 0; this.shown = null; this.glowBin(0, 0);
    for (let i = 0; i < n; i++) {
      const inst = this.smallFree.pop(); const bits = this.board.take(); const k = binOf(bits);
      const tm = timing(this.clock + 0.05 + i * 0.012, this.rows, { fall0: 0.2, hop: 0.06, last: 0.15 });
      if (inst === undefined) { this.addCount(k); continue; } // too many in flight: count instantly
      this.falling.push({ bits, path: makePath(this.geo, bits, { r: SB_R, land: this.landPos(k, false) }), tm, k, main: false, inst, counted: false });
    }
    this.message = `${n} balls from the same seed. The hill is the binomial curve, and every ball was decided by the seed.`;
    if (this.pathOn && !this.mainRest) { const m = this.message; this.drawPath(); this.message = m; }
    this.emit();
  }

  // ------------------------------------------------------------------ per frame
  update(dt: number) {
    if (!this.active) return;
    this.clock += dt;
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1);
    let smallDirty = false;
    for (const f of this.falling) {
      const p = f.path(f.tm.u(this.clock));
      const hit = (() => { let r = -1; for (let i = 0; i < this.rows; i++) if (this.clock >= f.tm.contact(i)) r = i; return r; })();
      if (hit > (f.hit ?? -1)) { f.hit = hit; if (f.main) this.sfx('tock', 1, hit); else if (this.clock - this.lastTick > 0.02) { this.lastTick = this.clock; this.sfx('tick', 1); } }
      if (f.main) { this.s.parts.ball.position.copy(p); this.s.parts.ball.visible = true; (this.s.parts.ball.material as THREE.Material & { opacity: number }).opacity = 1; this.hudFalling(f); }
      else { M.compose(p, Q, S1); this.small.setMatrixAt(f.inst, M); smallDirty = true; }
      if (!f.counted && this.clock >= f.tm.land) {
        f.counted = true;
        if (f.main) this.landMain(f as Falling & { predicted?: boolean; guessed?: number | null });
        else { this.addCount(f.k); M.compose(new THREE.Vector3(0, -50, 0), Q, new THREE.Vector3(0, 0, 0)); this.small.setMatrixAt(f.inst, M); this.smallFree.push(f.inst); }
      }
    }
    this.falling = this.falling.filter(f => !f.counted || (f.main && this.clock < f.tm.land + 0.05));
    if (smallDirty || this.falling.length === 0) this.small.instanceMatrix.needsUpdate = true;
    // main ball resting in its bin, then a fresh ball appears at the top
    if (!this.mainBusy && this.mainRest && this.clock > this.mainRestUntil) { this.mainRest = null; this.placeMainAtTop(0); if (this.pathOn) { const m = this.message; this.drawPath(); this.message = m; this.emit(); } }
    if (!this.mainBusy && !this.mainRest) { const mat = this.s.parts.ball.material as THREE.Material & { opacity: number }; mat.opacity = Math.min(1, mat.opacity + dt * 2.5); }
    this.updateBars(dt);
    if (this.dirty && this.clock - this.dirtyAt > 0.15) { this.dirty = false; this.dirtyAt = this.clock; this.emit(); }
  }

  // ------------------------------------------------------------------ helpers
  private reset(seed: bigint, rows: number) {
    this.seed = seed; this.board = new SeededBoard(seed, rows); this.shown = null; this.guess = null;
    this.seedPred = { hits: 0, total: 0 }; this.guesses = { hits: 0, total: 0 };
    for (const f of this.falling) if (!f.main && !f.counted) this.smallFree.push(f.inst);
    this.falling = []; this.mainBusy = false; this.mainRest = null; this.hideAllSmall();
    this.dashes.count = 0; this.glowBin(0, 0);
    if (rows !== this.rows || !this.bars.children.length) this.rebuild(rows);
    this.counts = Array(rows + 1).fill(0); this.bars.children.forEach(b => (b.scale.y = 1e-4));
    this.placeMainAtTop(1); this.hudSeed(); this.hudBits(this.board.peek(), -1);
    if (this.pathOn) this.drawPath();
  }
  private rebuild(rows: number) {
    this.rows = rows; this.geo = makeGeo(rows);
    const b10 = this.s.board10;
    if (this.pegBoard) { this.pegBoard.dispose(); this.pegBoard = null; }
    if (rows === 10) b10.group.visible = true;
    else { b10.group.visible = false; this.pegBoard = buildPegBoard(this.three, this.s.materials, this.geo, this.s.pegGeometry); }
    // histogram bars (one per bin, grow upward from the floor)
    this.bars.clear();
    for (let k = 0; k <= rows; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(this.geo.dx * 0.72, 1, 0.5).translate(0, 0.5, 0), this.barMat);
      m.position.set(this.geo.binX(k), this.geo.floorY, -0.05); m.scale.y = 1e-4; m.userData.h = 0; this.bars.add(m);
    }
    this.expected.count = rows + 1;
  }
  private landPos(k: number, main: boolean) {
    const h = (this.bars.children[k]?.userData.h as number | undefined) ?? 0;
    return new THREE.Vector3(this.geo.binX(k), this.geo.floorY + h + (main ? BALL_R : SB_R), 0);
  }
  private addCount(k: number) { this.counts[k]++; this.dirty = true; }
  private landMain(f: Falling & { predicted?: boolean; guessed?: number | null }) {
    this.sfx('clack', f.predicted ? 1.4 : 1); if (f.predicted) this.sfx('ding', 1.2);
    this.mainBusy = false; this.dashes.count = 0; this.mainRest = f.path(this.rows + 1); this.mainRestUntil = this.clock + 0.9; this.addCount(f.k);
    const parts: string[] = [];
    if (f.predicted) { this.seedPred.hits++; parts.push(`Landed in bin ${f.k}, exactly as the seed predicted.`); }
    else parts.push(`Landed in bin ${f.k}.`);
    if (f.guessed !== null && f.guessed !== undefined) { if (f.guessed === f.k) { this.guesses.hits++; parts.push('Your guess was right!'); } else parts.push(`You guessed ${f.guessed}.`); }
    this.message = parts.join(' '); this.glowBin(f.k, f.predicted ? 1 : 0.6);
    this.hudBits(this.board.peek(), -1); this.emit();
  }
  private placeMainAtTop(op: number) {
    const ball = this.s.parts.ball; ball.position.copy(makePath(this.geo, Array(this.rows).fill(0), { land: new THREE.Vector3() })(0));
    ball.visible = true; (ball.material as THREE.Material & { opacity: number }).opacity = op;
  }
  private glowBin(k: number, v: number) {
    const { glow, glowMat, binLight } = this.s.parts;
    const ref = makeGeo(10), h0 = ref.binTopY - ref.floorY, h = this.geo.binTopY - this.geo.floorY;
    glow.position.set(this.geo.binX(k), (this.geo.binTopY + this.geo.floorY) / 2, -0.34);
    glow.scale.set(this.geo.dx / ref.dx, h / h0, 1); glowMat.opacity = 0.22 * v; binLight.position.x = this.geo.binX(k); binLight.intensity = 6 * v;
  }
  private updateBars(dt: number) {
    const total = this.counts.reduce((a, b) => a + b, 0), max = Math.max(8, ...this.counts, ...binomial(this.rows).map(e => e * total));
    const room = this.geo.binTopY - this.geo.floorY - 0.15, unit = room / max;
    const exp = binomial(this.rows), M = new THREE.Matrix4();
    this.bars.children.forEach((b, k) => {
      const target = this.counts[k] * unit; b.userData.h = target;
      b.scale.y = Math.max(1e-4, b.scale.y + (target - b.scale.y) * Math.min(1, dt * 8)); b.visible = b.scale.y > 0.01;
      M.makeTranslation(this.geo.binX(k), this.geo.floorY + exp[k] * total * unit, 0.3); this.expected.setMatrixAt(k, M);
    });
    this.expected.instanceMatrix.needsUpdate = true; this.expected.visible = this.active && total >= 20;
  }
  private hideAllSmall() { const M = new THREE.Matrix4().compose(new THREE.Vector3(0, -50, 0), new THREE.Quaternion(), new THREE.Vector3(0, 0, 0)); for (let i = 0; i < 600; i++) this.small.setMatrixAt(i, M); this.small.instanceMatrix.needsUpdate = true; }
  private hudSeed() { this.s.hud.seed.innerHTML = `Seed: ${this.seed}<small>PRNG · PCG32 · 1 = right, 0 = left</small>`; }
  private hudBits(bits: number[], upto: number) {
    this.s.hud.bits.innerHTML = bits.map((b, i) => `<span style="color:${i <= upto ? '#ffffff' : '#f0883e'}">${b}</span>`).join('');
  }
  private hudFalling(f: Falling) { let r = -1; for (let i = 0; i < this.rows; i++) if (this.clock >= f.tm.contact(i)) r = i; this.hudBits(f.bits, r); }
  private emit() {
    const next = this.board.peek();
    this.onChange({
      seed: String(this.seed), rows: this.rows, index: this.board.index, next, shown: !!this.shown, pathOn: this.pathOn, predictedBin: this.shown ? binOf(this.shown) : null,
      counts: [...this.counts], total: this.counts.reduce((a, b) => a + b, 0), busy: this.mainBusy,
      seedPred: { ...this.seedPred }, guesses: { ...this.guesses }, guess: this.guess, message: this.message,
    });
  }
  /** Focus point for depth of field. */
  focus() { return new THREE.Vector3(0, -0.5, 0); }
}
