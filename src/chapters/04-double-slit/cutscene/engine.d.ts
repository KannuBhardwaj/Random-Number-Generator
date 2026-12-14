export interface CutsceneState { playing: boolean; director: boolean; t: number; end: number }
export interface CutsceneBlock { n: number; t0: number; t1: number }
export interface LiveState { on: boolean; mode: 'slit' | 'qubit'; peek: boolean; streaming: boolean; showCurve: boolean; halfway: boolean; count: number; tally: { A: [number, number]; B: [number, number] } }
export interface LiveApi {
  setMode(m: 'slit' | 'qubit'): void; setPeek(p: boolean): void; fire(n?: number): void; setStreaming(on: boolean): void; clear(): void; setCurve(on: boolean): void;
  setHalfway(h: boolean): void; runQubit(n?: number): void; resetQubit(): void; resetView(): void; state(): LiveState; start(): void; stop(): void;
}
export interface CutsceneOptions {
  capture?: boolean; hdriUrl?: string; musicUrl?: string; sfxUrl?: string; voice?: { block: number; url: string }[];
  onTime?: (t: number) => void; onState?: (s: CutsceneState) => void; onEnd?: () => void;
}
export interface CutsceneHandle {
  meta: any; end: number; blocks: CutsceneBlock[];
  /** Same three.js scene, models and camera, for the live demo to take over (QTE-style handoff). */
  parts: Record<string, any>;
  handoff(): Record<string, any>; unhandoff(): void;
  /** Live demo in the same scene (active after handoff). */
  live: LiveApi; onLive(cb: (s: LiveState) => void): void;
  play(): Promise<void>; pause(): void; seek(t: number): void; directorView(): void;
  setMuted(m: boolean): void; setSubtitles(on: boolean): void; readonly state: CutsceneState; destroy(): void;
}
export function createCutscene(host: HTMLElement, opts?: CutsceneOptions): CutsceneHandle;
