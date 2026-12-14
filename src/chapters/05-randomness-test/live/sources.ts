import { PCG32 } from '../cutscene/engine/pcg32.js';

export type SourceKey = 'mystery' | 'prng' | 'quantum';

export const SOURCE_INFO: Record<SourceKey, { label: string; short: string; note: string; color: string }> = {
  mystery: { label: 'Mystery stream', short: 'MYSTERY', note: '0101… repeated', color: '#e6e9ef' },
  prng: { label: 'Pseudo-random (PRNG)', short: 'PRNG', note: 'PCG32 · seeded', color: '#9fb3d1' },
  quantum: { label: 'Quantum (simulation)', short: 'QUANTUM', note: 'stand-in bits · no seed', color: '#f0883e' },
};

/** A growing buffer of bits for one source. */
export class BitSource {
  bits: number[] = [];
  constructor(public key: SourceKey, initial: number[], private seed = 2026) { this.bits = initial.slice(); }
  /** make sure at least n bits exist */
  ensure(n: number) {
    if (this.bits.length >= n) return;
    if (this.key === 'mystery') { for (let i = this.bits.length; i < n; i++) this.bits.push(i % 2); }
    else if (this.key === 'prng') { const g = PCG32At(this.seed, this.bits.length); for (let i = this.bits.length; i < n; i++) this.bits.push(g.bit()); }
    else { const need = n - this.bits.length; const buf = new Uint8Array(need); crypto.getRandomValues(buf); for (const b of buf) this.bits.push(b & 1); }
  }
  /** PRNG only: restart from a seed. Same seed, same bits, every time. */
  reseed(seed: number) { if (this.key !== 'prng') return; this.seed = seed; const len = this.bits.length; this.bits = []; const g = new PCG32(BigInt(seed)); for (let i = 0; i < len; i++) this.bits.push(g.bit()); }
  get seedValue() { return this.seed; }
}

/** A PCG32 that has already produced `skip` outputs. */
function PCG32At(seed: number, skip: number) { const g = new PCG32(BigInt(seed)); for (let i = 0; i < skip; i++) g.next(); return g; }

/** What the seed says the bit at index i will be (PRNG only). */
export function seedPredicts(seed: number, i: number) { return PCG32At(seed, i).bit(); }

export interface WindowStats { n: number; zeros: number; ones: number; H: number; pairs: number[]; pairShare: number[] }
export function windowStats(bits: number[], head: number, n: number): WindowStats & { start: number; slice: number[] } {
  const end = Math.floor(head), start = Math.max(0, end - n), slice = bits.slice(start, end);
  let ones = 0; const pairs = [0, 0, 0, 0];
  for (let i = 0; i < slice.length; i++) { ones += slice[i]; if (i) pairs[slice[i - 1] * 2 + slice[i]]++; }
  const len = slice.length, p = len ? ones / len : 0, np = Math.max(0, len - 1);
  const H = p <= 0 || p >= 1 ? 0 : -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
  return { n: len, zeros: len - ones, ones, H, pairs, pairShare: pairs.map(c => (np ? c / np : 0)), start, slice };
}

/** shared heat colour scale (0% → dark, 50% → orange), identical to the 3D scene and the cutscene cards */
export function heat(share: number) {
  const k = Math.min(1, Math.max(0, share / 0.5)); const a = [20, 25, 37], b = [240, 136, 62];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
}
export const fmt = (n: number) => n.toLocaleString('en-US');
