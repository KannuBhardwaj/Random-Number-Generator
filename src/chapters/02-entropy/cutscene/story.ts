// The storyboard: everything that depends on the simulation AND the timeline, but not on the
// renderer. Used by the real-time engine and by the offline audio/MP4 tools, so they always agree.
import { run, initialConditions, floorProbs, entropyBits } from './sim.ts';
import { layout, cueByKey, type Layout } from './timeline.ts';

export const N = 2500, EVERY = 0.1, T_END = 64;
export type SimData = { snaps: Float32Array; nSnap: number; Hs: Float64Array; Ps: Float64Array; TR: number; pathA: number[][]; pathB: number[][] };

export function simulate(): SimData {
  const sim = run({ n: N, tEnd: T_END, every: EVERY });
  const nSnap = sim.nSnap, Hs = new Float64Array(nSnap), Ps = new Float64Array(nSnap * 64);
  for (let s = 0; s < nSnap; s++) { const p = floorProbs(sim.snaps, N, s); Ps.set(p, s * 64); Hs[s] = entropyBits(p); }
  // our tracked molecule: the one that ends nearest the far middle of the room
  let TR = 0, best = 1e9; const o = Math.round(60 / EVERY) * N * 3;
  for (let i = 0; i < N; i++) { const x = sim.snaps[o + i * 3], y = sim.snaps[o + i * 3 + 1], z = sim.snaps[o + i * 3 + 2];
    const d = (x - 5.5) ** 2 + (z - 5.0) ** 2 + (y - 1.6) ** 2; if (d < best) { best = d; TR = i; } }
  const ic = initialConditions(N);
  const one = (dx: number) => { const P0 = Float64Array.from(ic.P.slice(TR * 3, TR * 3 + 3)); P0[0] += dx; return { P0, V0: Float64Array.from(ic.V.slice(TR * 3, TR * 3 + 3)) }; };
  const pathA = run({ n: 1, tEnd: T_END, every: EVERY, track: [0], ...one(0) }).paths[0];
  const pathB = run({ n: 1, tEnd: T_END, every: EVERY, track: [0], ...one(1e-6) }).paths[0]; // start moved by 0.000001
  return { snaps: sim.snaps, nSnap, Hs, Ps, TR, pathA, pathB };
}

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const ramp = (t: number, t0: number, t1: number) => smooth((t - t0) / (t1 - t0));
export const win = (t: number, t0: number, t1: number, f = 0.5) => Math.min(ramp(t, t0, t0 + f), 1 - ramp(t, t1 - f, t1));

export function posOn(path: number[][], st: number): [number, number, number] {
  for (let k = 1; k < path.length; k++) if (path[k][0] >= st) { const a = path[k - 1], b = path[k], f = (st - a[0]) / Math.max(1e-9, b[0] - a[0]); return [lerp(a[1], b[1], f), lerp(a[2], b[2], f), lerp(a[3], b[3], f)]; }
  const l = path[path.length - 1]; return [l[1], l[2], l[3]];
}
export function pathUpTo(path: number[][], st: number) { const out: number[] = []; for (const p of path) { if (p[0] > st) break; out.push(p[1], p[2], p[3]); } out.push(...posOn(path, st)); return out; }

export function storyboard(d: SimData, L: Layout = layout()) {
  const B = L.blocks, K = (k: string) => cueByKey(L, k);
  const Hmono = Float64Array.from(d.Hs); for (let s = 1; s < d.nSnap; s++) Hmono[s] = Math.max(Hmono[s], Hmono[s - 1]);
  const Hinv = (h: number) => { for (let s = 0; s < d.nSnap; s++) if (Hmono[s] >= h) return s * EVERY; return T_END; };
  const Hat = (st: number) => { const f = clamp(st / EVERY, 0, d.nSnap - 1), i = Math.floor(f), j = Math.min(d.nSnap - 1, i + 1); return lerp(d.Hs[i], d.Hs[j], f - i); };
  const FLASH = [3.0, 4.2], REW = [4.2, 5.0];
  const two = K('two');
  const KF: [number, number][] = [
    [0, 0], [FLASH[0], 0.7], [REW[1], 0], [B[1].start, 0.3], [B[2].start, 0.8],
    [two.start + 0.6, Hinv(1.0)], [two.start + (two.end - two.start) * 0.55, Hinv(2.0)], [two.end, Hinv(4.0)], [B[3].start, Hinv(5.0)],
    [B[4].start, Hinv(5.9)], [B[5].start, 58], [B[6].start, 62], [L.end, 62]];
  const simT = (t: number) => {
    if (t >= FLASH[0] && t < FLASH[1]) return 55;
    if (t >= REW[0] && t < REW[1]) return lerp(55, 0, Math.sqrt(smooth((t - REW[0]) / (REW[1] - REW[0]))));
    for (let k = 1; k < KF.length; k++) if (t <= KF[k][0]) { const [t0, s0] = KF[k - 1], [t1, s1] = KF[k]; return lerp(s0, s1, clamp((t - t0) / Math.max(1e-6, t1 - t0))); }
    return KF[KF.length - 1][1];
  };
  const BUBW = [K('bubble').start - 0.3, K('bubbleEnd').end + 0.5];
  const ticks: number[] = [];
  for (let t = BUBW[0]; t < BUBW[1]; t += 1 / 120) { const s0 = simT(t), s1 = simT(t + 1 / 120); for (const p of d.pathA) if (p[0] > s0 && p[0] <= s1) ticks.push(+(t + 1 / 120).toFixed(3)); }
  const demon0 = B[5].voiceStart;
  return { L, B, K, FLASH, REW, simT, Hat, BUBW, ticks, demon0, twoAt: B[7].start + 1.6, closeEnd: B[1].start + 3.0 };
}
export type Story = ReturnType<typeof storyboard>;
