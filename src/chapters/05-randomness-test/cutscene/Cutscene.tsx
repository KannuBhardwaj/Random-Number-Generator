import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useSkipToLive, wantsAutoplay } from '../../../shell/skip';
import { AnimatePresence, motion } from 'framer-motion';
import { createCutscene, type CutsceneApi } from './engine/engine.js';
import audioUrl from './assets/cp5-audio.m4a';

/**
 * Checkpoint 5 playable cutscene.
 * Plays on its own timeline (the audio element is the clock). The viewer can orbit, zoom (wheel / pinch)
 * and pan at any time but can't touch objects. Grabbing the camera switches to a free camera and shows
 * "Back to director view". At the end the same scene is handed to the live demo with no cut:
 * `enterDemo()` keeps the last frame identical, the player controls fade out and `children(api)` fades in.
 */
export interface CutsceneProps {
  /** called once when the cutscene reaches its end (after the hand-off) */
  onComplete?: () => void;
  /** the live demo layer; rendered over the same scene after the hand-off */
  children?: (api: CutsceneApi, ctl: { replay: () => void }) => ReactNode;
}

/** Small bottom-right notice so the viewer knows the seamless switch happened. Collapses to a pill. */
function LiveToast() {
  const [big, setBig] = useState(true);
  useEffect(() => { const t = window.setTimeout(() => setBig(false), 5200); return () => clearTimeout(t); }, []);
  return (
    <motion.div layout="position" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, layout: { duration: 0.4 } }}
      role="status" aria-live="polite" onClick={() => setBig(b => !b)}
      className={`pointer-events-auto absolute right-3 z-20 cursor-pointer ${big ? 'bottom-3' : 'bottom-auto top-[11%]'} rounded-xl border border-[#f0883e]/60 bg-[#0e1119]/90 px-3 py-2 shadow-[0_0_24px_rgba(240,136,62,.25)] backdrop-blur-md`}>
      <motion.div layout="position" className="flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-[#f0883e]">
        <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#f0883e] opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-[#f0883e]" /></span>
        {big ? 'YOU’RE IN THE LIVE DEMO' : 'LIVE DEMO'}
      </motion.div>
      {big && <motion.div layout="position" className="mt-1 max-w-[240px] text-[11px] leading-snug text-[#cfd6e2]">The video has ended and the scene is yours now. Drag to look around, and try the charts and the next-bit game.</motion.div>}
    </motion.div>
  );
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function Cutscene({ onComplete, children }: CutsceneProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const scrubRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const apiRef = useRef<CutsceneApi | null>(null);
  const clock = useRef({ t: 0, playing: false, last: 0, audioOk: true });
  const [api, setApi] = useState<CutsceneApi | null>(null);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [free, setFree] = useState(false);
  const [subs, setSubs] = useState(true);
  const [muted, setMuted] = useState(false);
  const [handedOff, setHandedOff] = useState(false);
  const [idle, setIdle] = useState(false);

  // build the scene once
  useEffect(() => {
    const root = stageRef.current!; let disposed = false; let ro: ResizeObserver | null = null;
    createCutscene({
      root, width: root.clientWidth, height: root.clientHeight,
      pixelRatio: Math.min(window.devicePixelRatio || 1, 2), interactive: true, endCard: false,
      onFreeChange: f => setFree(f),
    }).then(a => {
      if (disposed) { a.dispose(); return; }
      apiRef.current = a; setApi(a); a.renderAt(24); // poster frame (histogram shot, no spoiler)
      ro = new ResizeObserver(() => a.setSize(root.clientWidth, root.clientHeight)); ro.observe(root);
    });
    return () => { disposed = true; ro?.disconnect(); apiRef.current?.dispose(); apiRef.current = null; };
  }, []);

  // render loop
  useEffect(() => {
    if (!api) return; let raf = 0; let lastUi = 0;
    const tick = (now: number) => {
      const c = clock.current, au = audioRef.current;
      if (!api.isDemo()) {
        if (c.playing) {
          if (c.audioOk && au && !au.paused) c.t = au.currentTime;
          else c.t += (now - (c.last || now)) / 1000;
        }
        c.last = now;
        if (c.t >= api.end) { c.t = api.end; handOff(); }
        api.renderAt(c.t);
        if (now - lastUi > 100) { lastUi = now; if (scrubRef.current) scrubRef.current.value = String(c.t); if (timeRef.current) timeRef.current.textContent = `${fmt(c.t)} / ${fmt(api.end)}`; }
      } else api.renderAt(api.end);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  const handOff = useCallback(() => {
    const a = apiRef.current; if (!a || a.isDemo()) return;
    a.enterDemo(); clock.current.playing = false; setPlaying(false); setHandedOff(true); onComplete?.();
  }, [onComplete]);

  const play = useCallback(() => {
    const c = clock.current, au = audioRef.current; setStarted(true);
    if (c.t >= (apiRef.current?.end ?? 0)) c.t = 0;
    c.playing = true; c.last = 0; setPlaying(true);
    if (au) { au.currentTime = c.t; au.play().catch(() => { c.audioOk = false; }); }
  }, []);
  const pause = useCallback(() => { clock.current.playing = false; setPlaying(false); audioRef.current?.pause(); }, []);
  const seek = useCallback((t: number) => { const c = clock.current; c.t = t; if (audioRef.current) audioRef.current.currentTime = t; }, []);
  const replay = useCallback(() => { apiRef.current?.exitDemo(); apiRef.current?.director(); setHandedOff(false); seek(0); play(); }, [play, seek]);

  // no start screen: the cutscene begins as soon as the scene is built
  useEffect(() => { if (api && wantsAutoplay()) play(); }, [api]); // eslint-disable-line react-hooks/exhaustive-deps

  // shell "Skip to live demo": stop the narration, jump to the last frame and hand off
  useSkipToLive(!!api && !handedOff, () => {
    audioRef.current?.pause(); setStarted(true);
    apiRef.current?.director(); seek(apiRef.current?.end ?? 0); handOff();
  });

  useEffect(() => { api?.setSubtitles(subs); }, [api, subs]);
  useEffect(() => { if (audioRef.current) audioRef.current.muted = muted; }, [muted]);

  // keyboard: space play/pause, arrows seek, C captions, M mute
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (handedOff || (e.target as HTMLElement)?.tagName === 'INPUT' && e.key !== ' ') return;
      if (e.key === ' ') { e.preventDefault(); playing ? pause() : play(); }
      else if (e.key === 'ArrowRight') seek(Math.min((api?.end ?? 0) - 0.05, clock.current.t + 5));
      else if (e.key === 'ArrowLeft') seek(Math.max(0, clock.current.t - 5));
      else if (e.key.toLowerCase() === 'c') setSubs(s => !s);
      else if (e.key.toLowerCase() === 'm') setMuted(m => !m);
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [api, playing, play, pause, seek, handedOff]);

  // hide the control bar while playing and the pointer is still
  useEffect(() => {
    let to = 0; const wake = () => { setIdle(false); clearTimeout(to); to = window.setTimeout(() => setIdle(true), 2500); };
    const el = stageRef.current?.parentElement; el?.addEventListener('pointermove', wake); wake();
    return () => { el?.removeEventListener('pointermove', wake); clearTimeout(to); };
  }, []);

  const showBar = !handedOff && started && (!playing || !idle);
  useEffect(() => { api?.setSubtitleLift(showBar ? 44 : 0); }, [api, showBar]);

  return (
    <div className="relative w-full aspect-video overflow-hidden rounded-xl bg-[#0b0d12] select-none" data-testid="cp5-cutscene">
      <div ref={stageRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
      <audio ref={audioRef} src={audioUrl} preload="auto" onEnded={handOff} onError={() => { clock.current.audioOk = false; }} />

      {/* start */}
      <AnimatePresence>
        {!started && (
          <motion.button key="start" onClick={play} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0b0d12]/60 text-[#e6e9ef]">
            <span className="grid h-20 w-20 place-items-center rounded-full border border-[#f0883e] bg-[#3a2413]/70 text-3xl text-[#f0883e] shadow-[0_0_30px_rgba(240,136,62,.45)]">▶</span>
            <span className="font-mono text-xs tracking-[0.22em] text-[#f0883e]">CHECKPOINT 05 · THE PERFECT FAKE</span>
            <span className="text-sm text-[#9aa4b2]">Drag to look around · scroll or pinch to zoom · right-drag to pan</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* back to director view */}
      <AnimatePresence>
        {free && started && (
          <motion.button key="dir" onClick={() => api?.director()} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full border border-[#f0883e] bg-[#0e1119]/90 px-4 py-2 font-mono text-xs tracking-[0.14em] text-[#f0883e] hover:bg-[#3a2413]">
            ⟲ BACK TO DIRECTOR VIEW
          </motion.button>
        )}
      </AnimatePresence>

      {/* controls */}
      <motion.div animate={{ opacity: showBar ? 1 : 0 }} transition={{ duration: 0.35 }} style={{ pointerEvents: handedOff || !started ? 'none' : 'auto' }}
        className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-black/80 to-transparent px-4 pb-3 pt-10 text-[#e6e9ef]">
        <button onClick={playing ? pause : play} aria-label={playing ? 'Pause' : 'Play'} className="w-8 text-lg text-[#f0883e]">{playing ? '❚❚' : '▶'}</button>
        <input ref={scrubRef} type="range" min={0} max={api?.end ?? 1} step={0.01} defaultValue={0} aria-label="Timeline"
          onInput={e => seek(Number((e.target as HTMLInputElement).value))} className="h-1 flex-1 cursor-pointer accent-[#f0883e]" />
        <span ref={timeRef} className="w-24 text-right font-mono text-xs text-[#9aa4b2]">0:00</span>
        <button onClick={() => setSubs(s => !s)} aria-pressed={subs} className={`rounded border px-2 py-0.5 font-mono text-xs ${subs ? 'border-[#f0883e] text-[#f0883e]' : 'border-[#3a4356] text-[#7c8698]'}`}>CC</button>
        <button onClick={() => setMuted(m => !m)} aria-pressed={muted} className="font-mono text-xs text-[#9aa4b2]">{muted ? 'UNMUTE' : 'MUTE'}</button>
      </motion.div>

      {/* live demo layer: same scene, controls fade in (QTE-style hand-off) */}
      <AnimatePresence>
        {handedOff && api && (
          <motion.div key="demo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2, delay: 0.3 }} className="pointer-events-none absolute inset-0">
            {children?.(api, { replay })}
            <LiveToast />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
