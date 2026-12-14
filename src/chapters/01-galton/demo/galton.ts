// Pure logic for the live Galton demo: a seeded PCG32 decides every bounce.
// Ball i on a board with `rows` rows uses bits [i*rows, (i+1)*rows) of the stream. 1 = right, 0 = left.
import { PCG32 } from '../cutscene/pcg32';

export const MAX_SEED = 2n ** 64n - 1n;
export function parseSeed(text: string): bigint | null {
  const t = text.trim(); if (!/^\d{1,20}$/.test(t)) return null;
  const v = BigInt(t); return v <= MAX_SEED ? v : null;
}

/** A replayable stream of ball paths for one seed and one board size. */
export class SeededBoard {
  private gen: PCG32;
  index = 0; // balls already dropped
  constructor(readonly seed: bigint, readonly rows: number) { this.gen = new PCG32(seed); }
  private buffered: number[] | null = null;
  /** The next ball's path (does not consume it). */
  peek(): number[] { if (!this.buffered) this.buffered = Array.from({ length: this.rows }, () => this.gen.bit() as number); return this.buffered; }
  /** Drop: returns the path and advances. */
  take(): number[] { const p = this.peek(); this.buffered = null; this.index++; return p; }
}

export const binOf = (bits: number[]) => bits.reduce((a, b) => a + b, 0);

/** First `count` paths for a seed (fresh generator). */
export function pathsFrom(seed: bigint, rows: number, count: number): number[][] {
  const b = new SeededBoard(seed, rows); return Array.from({ length: count }, () => b.take());
}

/** Binomial(rows, 1/2) expected share of balls per bin. */
export function binomial(rows: number): number[] {
  const out: number[] = []; let c = 1;
  for (let k = 0; k <= rows; k++) { out.push(c / 2 ** rows); c = (c * (rows - k)) / (k + 1); }
  return out;
}
