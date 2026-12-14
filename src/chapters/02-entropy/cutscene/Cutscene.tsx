// Checkpoint 2 playable cutscene: plays on its own like a video-game cutscene; the viewer can
// rotate / zoom (wheel, pinch) / pan the camera at any time but can't touch the objects.
// At the end the scene keeps running (no cut, no load): the player bar fades out, the camera
// stays free, and `onHandoff` receives the live engine so a later interactive part can take over
// in the same scene. `onComplete` moves on to the next checkpoint.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSkipToLive } from '../../../shell/skip';
import { EntropyEngine } from './engine.ts';
import { CutsceneAudio } from './audio.ts';
import { storyboard, type SimData, type Story } from './story.ts';
const musicUrl = import.meta.env.BASE_URL + 'audio/firefly-in-a-fairytale.mp3';
import sfxUrl from './assets/cp2-sfx.mp3?url';
import './cutscene.css';

// Optional voice recordings: drop cp2-01.mp3 … cp2-08.mp3 (or .wav/.m4a) into assets/voice/.
const voiceFiles = import.meta.glob('./assets/voice/cp2-0*.{mp3,wav,m4a}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const voiceUrls: Record<number, string> = {};
for (const [p, u] of Object.entries(voiceFiles)) { const m = p.match(/cp2-0(\d)/); if (m) voiceUrls[+m[1]] = u; }

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export type CutsceneProps = { onComplete?: () => void; onHandoff?: (engine: EntropyEngine) => void; autoStart?: boolean };

export default function Cutscene({ onComplete, onHandoff, autoStart = false }: CutsceneProps) {
  const host = useRef<HTMLDivElement>(null);
  const eng = useRef<EntropyEngine>(); const aud = useRef<CutsceneAudio>(); const story = useRef<Story>();
  const clock = useRef({ t: 0, playing: false, last: 0 });
  const [ready, setReady] = useState(false); const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false); const [t, setT] = useState(0); const [free, setFree] = useState(false);
  const [cc, setCc] = useState(true); const [muted, setMuted] = useState(false); const [ended, setEnded] = useState(false);
  const [dur, setDur] = useState(90);
  const handoffRef = useRef(onHandoff); handoffRef.current = onHandoff;

  // build: simulate in a worker, then create the engine and start the render loop
  useEffect(() => {
    let raf = 0, alive = true;
    const w = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (ev: MessageEvent<SimData>) => {
      if (!alive || !host.current) return; w.terminate();
      const S = story.current = storyboard(ev.data); setDur(S.L.end);
      const e = eng.current = new EntropyEngine(host.current, ev.data, S);
      e.onFreeChange = setFree;
      aud.current = new CutsceneAudio(S, musicUrl, sfxUrl, voiceUrls);
      let uiTick = 0, handed = false;
      const loop = (ms: number) => {
        const now = ms / 1000, c = clock.current;
        if (c.playing) c.t += Math.min(0.1, now - (c.last || now));
        c.last = now;
        e.renderAt(c.t, now); aud.current?.update(c.t);
        if (c.t >= S.L.end && !handed) { handed = true; setEnded(true); handoffRef.current?.(e); }   // seamless: the scene keeps running
        if (++uiTick % 4 === 0) setT(Math.min(c.t, S.L.end));
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop); setReady(true);
    };
    w.postMessage('go');
    return () => { alive = false; cancelAnimationFrame(raf); w.terminate(); aud.current?.dispose(); eng.current?.dispose(); };
  }, []);

  const play = useCallback(async () => {
    const c = clock.current; if (!aud.current) return;
    await aud.current.init(); if (c.t >= (story.current?.L.end ?? 1e9)) { c.t = 0; setEnded(false); }
    c.playing = true; setPlaying(true); setStarted(true); aud.current.play(c.t);
  }, []);
  const pause = useCallback(() => { clock.current.playing = false; setPlaying(false); aud.current?.pause(); }, []);
  const seek = useCallback((v: number) => { clock.current.t = v; setT(v); if (v < dur) setEnded(false); aud.current?.seek(v); }, [dur]);
  useEffect(() => { if (ready && autoStart) play(); }, [ready, autoStart, play]);
  // shell "Skip to live demo": start the clock (unlocks audio) and jump to the end; the loop runs the normal handoff
  useSkipToLive(ready && !ended, async () => {
    const end = story.current?.L.end ?? dur;
    if (!clock.current.playing) await play();
    eng.current?.backToDirector(performance.now() / 1000);
    seek(end);
  });
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'Space' && started) { e.preventDefault(); (clock.current.playing ? pause : play)(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [started, play, pause]);

  const cue = story.current?.L.cues.find(c => t >= c.start && t < c.end);
  const blocks = story.current?.B ?? [];

  return (
    <div className="cp2-root" ref={host}>
      {!ready && <div className="cp2-loading">Preparing 2,500 molecules…</div>}
      {ready && !started && (
        <button className="cp2-start" onClick={play}>
          <span className="cp2-start-play">▶</span><b>Play</b>
          <small>Drag to look around · scroll or pinch to zoom · right-drag or two fingers to pan</small>
        </button>
      )}
      {cc && cue && <div className={'cp2-subs' + (cue.friend ? ' friend' : '') + (ended ? ' low' : '')}>{cue.lines.map((l, i) => <div key={i}>{l}</div>)}</div>}
      {free && !ended && <button className="cp2-director" onClick={() => eng.current?.backToDirector(performance.now() / 1000)}>⟲ Back to director view</button>}
      {started && (
        <div className={'cp2-bar' + (ended ? ' gone' : '')}>
          <button onClick={playing ? pause : play} aria-label={playing ? 'Pause' : 'Play'}>{playing ? '❚❚' : '▶'}</button>
          <span className="cp2-time">{fmt(t)} / {fmt(dur)}</span>
          <div className="cp2-scrub">
            {blocks.map(b => <i key={b.id} style={{ left: `${(b.start / dur) * 100}%` }} title={b.name} />)}
            <input type="range" min={0} max={dur} step={0.01} value={t} onChange={e => seek(+e.target.value)} aria-label="Scrub" />
          </div>
          <button className={cc ? 'on' : ''} onClick={() => setCc(!cc)} aria-label="Subtitles">CC</button>
          <button onClick={() => { setMuted(!muted); aud.current?.setMuted(!muted); }} aria-label="Mute">{muted ? '🔇' : '🔊'}</button>
        </div>
      )}
      {ended && <div className="cp2-toast" role="status"><b>● LIVE</b> You’re now in the live 3D scene. Drag, zoom and look around.</div>}
      {ended && (
        <div className="cp2-handoff">
          <button onClick={() => onComplete?.()}>Continue →</button>
          <button className="ghost" onClick={() => { seek(0); play(); }}>Replay</button>
        </div>
      )}
    </div>
  );
}
