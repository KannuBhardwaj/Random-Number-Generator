// The voiced 1080p film of a checkpoint, played full screen before the live 3D demo.
// When it ends (or you press Skip), the checkpoint's 3D scene takes over at its live-demo hand-off.
import { useEffect, useRef, useState } from 'react';

const B = import.meta.env.BASE_URL;
const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export default function VideoStage({ n, title, liveLabel, onDone, onWatch3D }: { n: number; title: string; liveLabel: string; onDone: () => void; onWatch3D: () => void }) {
  const v = useRef<HTMLVideoElement>(null);
  const [t, setT] = useState(0), [dur, setDur] = useState(0), [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false), [muted, setMuted] = useState(false), [idle, setIdle] = useState(false);
  const [soundAsk, setSoundAsk] = useState(false); // browser only allowed a muted start
  const done = useRef(false);
  const finish = () => { if (done.current) return; done.current = true; v.current?.pause(); onDone(); };

  useEffect(() => {
    // start straight away; if the browser won't allow sound yet, start muted and offer sound (no start screen)
    const el = v.current!;
    el.play().then(() => setPlaying(true)).catch(() => {
      el.muted = true; setMuted(true);
      el.play().then(() => { setPlaying(true); setSoundAsk(true); }).catch(() => setBlocked(true));
    });
    let timer = 0; const wake = () => { setIdle(false); clearTimeout(timer); timer = window.setTimeout(() => setIdle(true), 2600); };
    addEventListener('pointermove', wake); wake();
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.code === 'Space') { e.preventDefault(); el.paused ? el.play() : el.pause(); }
      else if (e.key === 'ArrowRight') el.currentTime = Math.min(el.duration - 0.1, el.currentTime + 5);
      else if (e.key === 'ArrowLeft') el.currentTime = Math.max(0, el.currentTime - 5);
      else if (e.key === 'm' || e.key === 'M') { el.muted = !el.muted; setMuted(el.muted); }
    };
    addEventListener('keydown', key);
    return () => { removeEventListener('pointermove', wake); removeEventListener('keydown', key); clearTimeout(timer); };
  }, []);

  const unmute = () => { const el = v.current!; el.muted = false; setMuted(false); setSoundAsk(false); if (el.paused) el.play(); };
  const toggle = () => { const el = v.current!; if (soundAsk) return unmute(); if (el.paused) { el.play(); setBlocked(false); } else el.pause(); };
  const show = !playing || !idle;
  return (
    <div className="absolute inset-0 bg-black" style={{ cursor: show ? 'default' : 'none' }}>
      <video ref={v} className="absolute inset-0 h-full w-full object-contain" src={`${B}video/cp${n}.mp4`} poster={`${B}video/cp${n}.jpg`} playsInline preload="auto"
        onClick={toggle} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={finish}
        onTimeUpdate={e => setT(e.currentTarget.currentTime)} onLoadedMetadata={e => setDur(e.currentTarget.duration)} />

      {blocked && (
        <button onClick={toggle} className="absolute inset-0 grid place-items-center bg-black/55" aria-label="Play">
          <span className="text-center">
            <span className="hud-label block">Checkpoint {String(n).padStart(2, '0')}</span>
            <span className="hud-title mt-1 block" style={{ fontSize: 34 }}>{title}</span>
            <span className="hud-btn primary mt-5">▶ Play</span>
          </span>
        </button>
      )}

      {soundAsk && (
        <button onClick={unmute} className="hud-btn absolute left-1/2 top-10 z-10 -translate-x-1/2 !px-4 !py-2 !text-[14px]" style={{ background: 'rgba(14,16,21,.75)' }}>
          🔇 Tap for sound
        </button>
      )}

      {/* slim control bar; Skip lives inside it */}
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 px-5 pb-4 pt-10 transition-opacity duration-300"
        style={{ opacity: show ? 1 : 0, background: 'linear-gradient(transparent, rgba(0,0,0,.65))', pointerEvents: show ? 'auto' : 'none', font: '600 13px var(--hud)', letterSpacing: '.06em' }}>
        <button onClick={toggle} aria-label={playing ? 'Pause' : 'Play'} className="w-6 text-white">{playing ? '❚❚' : '▶'}</button>
        <span className="tabular-nums text-white/80">{fmt(t)} / {fmt(dur || 0)}</span>
        <input type="range" min={0} max={dur || 1} step={0.05} value={t} aria-label="Video timeline" onChange={e => { const x = +e.target.value; v.current!.currentTime = x; setT(x); }}
          className="h-1 flex-1 cursor-pointer accent-white" />
        <button onClick={() => { const el = v.current!; el.muted = !el.muted; setMuted(el.muted); setSoundAsk(false); }} className="uppercase text-white/80 hover:text-white">{muted ? 'Sound off' : 'Sound on'}</button>
        <button onClick={onWatch3D} className="uppercase text-white/60 hover:text-white" title="Play the cutscene in real-time 3D instead (free camera, no voice yet)">3D version</button>
        <button onClick={finish} data-video-skip className="uppercase text-white hover:text-white" style={{ border: '1px solid rgba(255,255,255,.5)', padding: '4px 10px', textShadow: '0 0 6px rgba(255,255,255,.5)' }}>
          {liveLabel} ▸▸
        </button>
      </div>
    </div>
  );
}
