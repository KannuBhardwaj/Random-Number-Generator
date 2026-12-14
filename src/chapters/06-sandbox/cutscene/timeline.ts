// Maps the short cutscene timeline (what the viewer sees, 0..END) onto stage.js's original timeline.
import data from './cutscene-data.json';

export type Seg = [oldStart: number, oldEnd: number, speed: number];
export interface Cue { a: number; b: number; text: string }

const segs = (data.segments as Seg[]).map(([a, b, s]) => ({ a, b, s, d: (b - a) / s }));
let acc = 0;
const table = segs.map(x => { const n0 = acc; acc += x.d; return { ...x, n0, n1: acc }; });

/** Total length incl. the handoff glide into the sandbox. */
export const END = acc;
/** Where the MP4 trailer ends (the handoff tail only exists in the live cutscene). */
export const VIDEO_END: number = data.videoEnd;
export const SUBS: Cue[] = data.subs;
export const BLOCKS = data.blocks as { block: number; name: string; start: number; end: number; file: string }[];

export function toStageTime(t: number): number {
  for (const x of table) if (t < x.n1) return x.a + (Math.max(t, x.n0) - x.n0) * x.s;
  const last = table[table.length - 1];
  return last.b + (t - END);   // after the end: the stage keeps its final state
}

export function cueAt(t: number): Cue | undefined {
  return SUBS.find(c => t >= c.a && t < c.b);
}
