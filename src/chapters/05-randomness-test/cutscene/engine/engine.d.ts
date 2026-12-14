// Types for the plain-JS three.js engine (kept as JS so the same file also drives the MP4 renderer).
export interface DemoState {
  /** bit source shown in the stream, histogram and pair grid */
  bits: number[];
  /** sample size used by the charts */
  n: number;
  /** how many bits have streamed in (can be fractional for smooth motion) */
  head: number;
  /** show 0/1 on the tiles instead of "?" */
  revealed: boolean;
  /** corner label, e.g. "LIVE DEMO · PRNG" */
  tag?: string;
  /** show a glowing prediction tile where the next bit will land (0/1), or null */
  ghost?: number | null;
}
export interface Stats { n: number; zeros: number; ones: number; H: number; pairs: number[]; pairShare: number[] }
export interface CutsceneApi {
  /** render the frame for time t (seconds). Deterministic, so scrubbing is free. */
  renderAt(t: number): void;
  end: number;
  meta: { subs: { t0: number; t1: number; text: string }[]; end: number; [k: string]: unknown };
  setSize(w: number, h: number): void;
  isFree(): boolean;
  /** smoothly return the camera to the scripted director shot */
  director(): void;
  setSubtitles(on: boolean): void;
  setSubtitleLift(px: number): void;
  /** take over the same scene for the live demo; defaults equal the cutscene's last frame */
  demoDefaults(): DemoState;
  enterDemo(init?: Partial<DemoState>): void;
  setDemo(patch: Partial<DemoState>): void;
  exitDemo(): void;
  isDemo(): boolean;
  data: { mystery: number[]; prng: number[]; quantum: number[] };
  stats(bits: number[], n?: number): Stats;
  dispose(): void;
}
export interface CutsceneOptions {
  root: HTMLElement; width?: number; height?: number; pixelRatio?: number;
  interactive?: boolean; subtitles?: boolean; endCard?: boolean;
  onFreeChange?: (free: boolean) => void;
}
export function createCutscene(opts: CutsceneOptions): Promise<CutsceneApi>;
