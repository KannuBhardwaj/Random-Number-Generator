import { useEffect, useRef, useState } from 'react';
import { useSkipToLive, wantsAutoplay } from '../../../shell/skip';
import overlayHtml from './overlay.html?raw';
import sfxUrl from './audio/cp3-sfx.mp3';
import { createEngine } from './engine';
import LiveDemo from './live';
import './cutscene.css';

/**
 * Checkpoint 3 playable cutscene: "One photon, two doors".
 * Plays on its own timeline. The viewer can orbit / zoom (wheel, pinch) / pan (right-drag,
 * two fingers) at any time, but cannot touch the objects. "Back to director view" returns
 * to the scripted camera.
 *
 * musicSrc: the shared backing track. In the app, serve shared/audio/firefly-in-a-fairytale.mp3
 * at /audio/firefly-in-a-fairytale.mp3 (public/), or pass another URL.
 * voiceSrcs: optional recorded voice-over per block id (1..9), e.g. { 1: '/audio/cp3-01.wav' }.
 */
export type CutsceneProps = {
  onComplete?: () => void;
  musicSrc?: string;
  voiceSrcs?: Record<number, string>;
  /** Called once when the cutscene hands over to the live demo (same scene, no cut). */
  onHandoff?: (engine: ReturnType<typeof createEngine>, now: () => number) => void;
  /** Offline frame capture (MP4 trailer): no UI, no clock; window.__csRender(t) draws frame t. */
  captureMode?: boolean;
};

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export default function BeamSplitterCutscene({ onComplete, musicSrc = import.meta.env.BASE_URL + 'audio/firefly-in-a-fairytale.mp3', voiceSrcs = {}, onHandoff, captureMode = false }: CutsceneProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const ovlRef = useRef<HTMLDivElement>(null);
  const engRef = useRef<ReturnType<typeof createEngine> | null>(null);
  const st = useRef({ t: 0, playing: false, last: 0, scrubbing: false, handed: false });
  const audio = useRef<{ music: HTMLAudioElement; sfx: HTMLAudioElement; voice: Record<number, HTMLAudioElement> } | null>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [free, setFree] = useState(false);
  const [subs, setSubs] = useState(true);
  const [muted, setMuted] = useState(false);
  const [scale, setScale] = useState(1);
  const [hint, setHint] = useState(true);
  const [toast, setToast] = useState(false);
  const dur = engRef.current?.duration ?? 124;

  // fit the 1280x720 stage into the container (letterboxed, crisp)
  useEffect(() => {
    const el = wrapRef.current!; const ro = new ResizeObserver(() => {
      const s = Math.min(el.clientWidth / 1280, el.clientHeight / 720); setScale(s);
      engRef.current?.setPixelRatio(Math.min(2, s * (window.devicePixelRatio || 1)));
    }); ro.observe(el); return () => ro.disconnect();
  }, []);

  useEffect(() => {
    ovlRef.current!.innerHTML = overlayHtml;
    const eng = createEngine(ovlRef.current!, stageRef.current!); engRef.current = eng;
    eng.onFree = (f: boolean) => { setFree(f); setHint(false); };
    const el = wrapRef.current!; const s = Math.min(el.clientWidth / 1280, el.clientHeight / 720);
    eng.setPixelRatio(Math.min(2, s * (window.devicePixelRatio || 1)));
    const music = new Audio(musicSrc); const sfx = new Audio(sfxUrl); music.preload = sfx.preload = 'auto';
    const voice: Record<number, HTMLAudioElement> = {}; for (const [k, v] of Object.entries(voiceSrcs)) voice[+k] = new Audio(v);
    audio.current = { music, sfx, voice };
    if (captureMode) { (window as any).__csRender = (t: number) => eng.render(t, 1 / 30); (window as any).__csDuration = eng.duration; (window as any).__csMeta = eng.meta(); return () => { eng.dispose(); }; }
    let raf = 0; st.current.last = performance.now();
    const loop = (now: number) => {
      const S = st.current; const dt = Math.min(0.1, (now - S.last) / 1000); S.last = now;
      if (S.playing && !S.scrubbing) {
        S.t += dt;
        // No stop at the end: time keeps running so the same scene continues as the live demo.
        if (S.t >= eng.duration && !S.handed) { S.handed = true; setEnded(true); setToast(true); setTimeout(() => setToast(false), 7000); onHandoff?.(eng, () => st.current.t); }
        if (S.t < eng.duration) syncAudio(false); else { const a = audio.current; if (a) { a.music.volume = eng.musicGain(S.t) * 0.9; if (!a.sfx.paused) a.sfx.pause(); } }
      }
      eng.render(S.t, dt); setT(Math.min(S.t, eng.duration));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); pauseAudio(); eng.dispose(); engRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { engRef.current?.setSubtitles(subs); }, [subs]);
  useEffect(() => { const a = audio.current; if (!a) return; a.music.muted = a.sfx.muted = muted; Object.values(a.voice).forEach(v => (v.muted = muted)); }, [muted]);

  function syncAudio(force: boolean) {
    const a = audio.current, eng = engRef.current; if (!a || !eng) return; const t = st.current.t;
    const fix = (el: HTMLAudioElement, at: number) => { if (force || Math.abs(el.currentTime - at) > 0.25) { try { el.currentTime = at; } catch { /* not loaded yet */ } } if (el.paused && st.current.playing) el.play().catch(() => {}); };
    fix(a.sfx, t);
    a.music.volume = Math.max(0, Math.min(1, eng.musicGain(t) * 0.9)); fix(a.music, t);
    for (const blk of eng.blocks) { const v = a.voice[blk.id]; if (!v) continue;
      if (t >= blk.start && t < blk.end) fix(v, t - blk.start); else if (!v.paused) v.pause(); }
  }
  function pauseAudio() { const a = audio.current; if (!a) return; a.music.pause(); a.sfx.pause(); Object.values(a.voice).forEach(v => v.pause()); }
  function leaveLive() { const e = engRef.current; if (e) { e.liveReset(); e.showHonest(false); e.showNext(false); } setToast(false); }
  function play() { if (st.current.t >= dur - 0.05) { st.current.t = 0; st.current.handed = false; leaveLive(); } setEnded(false); setStarted(true); st.current.playing = true; setPlaying(true); syncAudio(true); }
  function pause() { st.current.playing = false; setPlaying(false); pauseAudio(); }
  function seek(v: number) { st.current.t = v; if (v < dur) { st.current.handed = false; leaveLive(); } setEnded(false); syncAudio(true); if (!st.current.playing) pauseAudio(); }

  // no start screen: the cutscene begins as soon as the checkpoint opens
  useEffect(() => { if (!captureMode && wantsAutoplay()) play(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // shell "Skip to live demo": run the clock from the last frame; the loop then does the normal handoff
  useSkipToLive(!ended && !captureMode, () => {
    const S = st.current; engRef.current?.toDirector();
    S.t = dur; S.handed = false; S.scrubbing = false; S.playing = true;
    setStarted(true); setPlaying(true); setHint(false); syncAudio(true);
  });

  // keyboard: space = play/pause, arrows = ±5 s, D = director view
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === 'Space') { e.preventDefault(); st.current.playing ? pause() : play(); }
      else if (e.code === 'ArrowRight') seek(Math.min(dur, st.current.t + 5));
      else if (e.code === 'ArrowLeft') seek(Math.max(0, st.current.t - 5));
      else if (e.key === 'd' || e.key === 'D') engRef.current?.toDirector();
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });

  const btn = 'rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors';
  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-[#06070a] select-none" style={{ minHeight: 320 }}>
      <div ref={stageRef} className="cs-stage absolute left-1/2 top-1/2 overflow-hidden" style={{ width: 1280, height: 720, transform: `translate(-50%,-50%) scale(${scale})` }}>
        <div ref={ovlRef} className="cs-ovl" />
      </div>

      {/* start screen (also unlocks audio) */}
      {!started && !captureMode && (
        <button onClick={play} className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0b0d12]/70 text-[#e6e9ef]">
          <span className="font-mono text-[13px] tracking-[0.2em] text-[#f0883e]">CHECKPOINT 03 · THE BEAM SPLITTER</span>
          <span className="text-4xl font-bold">One photon, two doors</span>
          <span className="mt-2 rounded-full bg-[#f0883e] px-6 py-2.5 text-[15px] font-semibold text-[#0b0d12]">▶ Play cutscene · {fmt(dur)}</span>
          <span className="text-[13px] text-[#8b95a5]">Drag to look around · scroll or pinch to zoom · right-drag or two fingers to pan</span>
        </button>
      )}

      {started && hint && !ended && (
        <div className="pointer-events-none absolute left-1/2 bottom-14 -translate-x-1/2 rounded-full bg-black/55 px-4 py-1.5 text-[12px] text-[#c9d1dc]">
          Drag to look around · scroll or pinch to zoom · right-drag to pan
        </div>
      )}

      {free && (
        <button onClick={() => engRef.current?.toDirector()} className={`${btn} absolute bottom-16 left-4 bg-[#f0883e] text-[#0b0d12] shadow-lg hover:bg-[#ffa261]`}>
          ⟲ Back to director view
        </button>
      )}

      {ended && engRef.current && (
        <LiveDemo eng={engRef.current} now={() => st.current.t} muted={muted} onComplete={onComplete} />
      )}

      {/* QTE-style handoff notice */}
      <div role="status" aria-live="polite" className="pointer-events-none absolute bottom-16 right-4 flex items-center gap-2.5 rounded-lg border border-[#f0883e]/50 bg-[#0e1118]/90 px-3.5 py-2.5 text-[#e6e9ef] shadow-xl transition-all duration-500"
        style={{ opacity: toast ? 1 : 0, transform: toast ? 'none' : 'translateY(10px)' }}>
        <span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#f0883e] opacity-70" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#f0883e]" /></span>
        <div><div className="font-mono text-[11px] tracking-[0.16em] text-[#f0883e]">YOU'RE IN THE LIVE DEMO</div>
          <div className="text-[12.5px] text-[#c9d1dc]">The video has ended. Fire photons and look around freely.</div></div>
      </div>

      {/* control bar */}
      <div style={{ display: captureMode ? 'none' : undefined }} className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-black/80 to-transparent px-4 pb-3 pt-6 text-[#e6e9ef]">
        <button aria-label={playing ? 'Pause' : 'Play'} onClick={() => (playing ? pause() : play())} className={`${btn} w-10 bg-[#1b2029] hover:bg-[#262d3a]`}>{playing ? '❚❚' : '▶'}</button>
        <input aria-label="Scrub timeline" type="range" min={0} max={dur} step={0.05} value={t}
          onPointerDown={() => (st.current.scrubbing = true)} onPointerUp={() => { st.current.scrubbing = false; syncAudio(true); }}
          onChange={e => seek(+e.target.value)} className="h-1 flex-1 cursor-pointer accent-[#f0883e]" />
        <span className="w-24 text-right font-mono text-[12px] text-[#8b95a5]">{fmt(t)} / {fmt(dur)}</span>
        {ended && <button onClick={() => { st.current.t = 0; play(); }} className={`${btn} bg-[#1b2029] text-[#c9d1dc] hover:bg-[#262d3a]`}>↺ Replay cutscene</button>}
        <button onClick={() => setSubs(s => !s)} aria-pressed={subs} className={`${btn} ${subs ? 'bg-[#f0883e] text-[#0b0d12]' : 'bg-[#1b2029] text-[#8b95a5]'}`}>CC</button>
        <button onClick={() => setMuted(m => !m)} aria-pressed={muted} className={`${btn} bg-[#1b2029] hover:bg-[#262d3a]`}>{muted ? '🔇' : '🔊'}</button>
      </div>
    </div>
  );
}
