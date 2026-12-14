import { useCallback, useEffect, useRef, useState } from 'react';
import { useSkipToLive } from '../../../shell/skip';
import { createCutscene, type CutsceneHandle, type CutsceneState } from './engine';
import LivePanel from './LivePanel';

// Shared backing track lives in before-the-bit/shared/audio (referenced, never copied).
const MUSIC_URL = import.meta.env.BASE_URL + 'audio/firefly-in-a-fairytale.mp3';
const SFX_URL = new URL('./assets/cp4-sfx.mp3', import.meta.url).href;
const HDRI_URL = new URL('./assets/lab.exr', import.meta.url).href; // Poly Haven 'lab' via @pmndrs/assets, CC0

export interface CutsceneProps {
  /** Called when the cutscene ends and the scene is handed over to the live demo (QTE-style, no cut). */
  onHandoff?: (parts: CutsceneHandle['parts']) => void;
  /** Called when the viewer presses NEXT in the live demo. */
  onContinue?: () => void;
  /** Optional recorded voice-over blocks (cp4-01.wav ...), played in sync with the timeline. */
  voice?: { block: number; url: string }[];
  autoPlay?: boolean;
}

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const ORANGE = '#f0883e';

export default function Cutscene04({ onHandoff, onContinue, voice, autoPlay = false }: CutsceneProps) {
  const host = useRef<HTMLDivElement>(null);
  const cs = useRef<CutsceneHandle | null>(null);
  const [st, setSt] = useState<CutsceneState>({ playing: false, director: true, t: 0, end: 1 });
  const [t, setT] = useState(0);
  const [started, setStarted] = useState(false);
  const [subs, setSubs] = useState(true);
  const [muted, setMuted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [toast, setToast] = useState(false);

  useEffect(() => {
    if (!host.current) return;
    const h = createCutscene(host.current, {
      musicUrl: MUSIC_URL, sfxUrl: SFX_URL, hdriUrl: HDRI_URL, voice,
      onTime: setT, onState: setSt,
      onEnd: () => { const parts = h.handoff(); setEnded(true); onHandoff?.(parts); /* handoff must run even without an onHandoff prop */ setToast(true); setTimeout(() => setToast(false), 6500); },
    });
    cs.current = h; setSt(h.state);
    if (autoPlay) { h.play(); setStarted(true); }
    return () => { h.destroy(); cs.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = useCallback(() => { const h = cs.current; if (!h) return; setStarted(true); setEnded(false); if (h.state.playing) h.pause(); else h.play(); }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'Space' && (e.target as HTMLElement)?.tagName !== 'INPUT') { e.preventDefault(); toggle(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [toggle]);

  // shell "Skip to live demo": make sure the clock runs, then jump to the end; the engine fires onEnd → handoff
  useSkipToLive(!ended, async () => {
    const h = cs.current; if (!h) return;
    setStarted(true); setEnded(false);
    if (!h.state.playing) await h.play();
    h.directorView(); h.seek(h.end); setT(h.end);
  });

  const end = cs.current?.end ?? st.end;
  const blocks = cs.current?.blocks ?? [];
  const btn: React.CSSProperties = { background: 'rgba(18,21,29,.85)', color: '#e6e9ef', border: '1px solid #2a3140', borderRadius: 8, padding: '7px 12px', font: '600 13px ui-monospace, "DejaVu Sans Mono", monospace', letterSpacing: '.06em', cursor: 'pointer' };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', minHeight: 360, background: '#0b0d12', overflow: 'hidden' }}>
      <div ref={host} style={{ position: 'absolute', inset: 0 }} />

      {!started && (
        <button onClick={toggle} aria-label="Play cutscene" style={{ position: 'absolute', inset: 0, background: 'rgba(11,13,18,.55)', border: 'none', cursor: 'pointer', color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
          <span style={{ width: 84, height: 84, borderRadius: 42, background: ORANGE, display: 'grid', placeItems: 'center', fontSize: 34, paddingLeft: 6 }}>▶</span>
          <span style={{ font: '500 14px ui-monospace, monospace', letterSpacing: '.18em', color: '#cfd5df' }}>PLAY · DRAG TO LOOK AROUND ANYTIME</span>
        </button>
      )}

      {started && !st.director && !ended && (
        <button onClick={() => cs.current?.directorView()} style={{ ...btn, position: 'absolute', top: 16, left: '50%', transform: 'translateX(-50%)', borderColor: ORANGE, color: ORANGE }}>
          ⟲ BACK TO DIRECTOR VIEW
        </button>
      )}

      {started && (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '10px 16px 12px', background: 'linear-gradient(transparent, rgba(11,13,18,.92))', display: 'flex', alignItems: 'center', gap: 12, opacity: st.playing && !scrubbing ? 0.35 : 1, transition: 'opacity .3s' }}
          onMouseEnter={e => (e.currentTarget.style.opacity = '1')} onMouseLeave={e => (e.currentTarget.style.opacity = '')}>
          <button onClick={toggle} style={btn} aria-label={st.playing ? 'Pause' : 'Play'}>{st.playing ? '❚❚' : ended ? '↺' : '▶'}</button>
          <span style={{ font: '500 12px ui-monospace, monospace', color: '#9aa4b2', minWidth: 78 }}>{fmt(t)} / {fmt(end)}</span>
          <div style={{ position: 'relative', flex: 1, height: 24, display: 'flex', alignItems: 'center' }}>
            {blocks.map(b => <span key={b.n} title={`Part ${b.n}`} style={{ position: 'absolute', left: `${(b.t0 / end) * 100}%`, width: 2, height: 10, background: '#3a4356', pointerEvents: 'none' }} />)}
            <input type="range" min={0} max={end} step={0.05} value={t} aria-label="Scrub timeline"
              onPointerDown={() => setScrubbing(true)} onPointerUp={() => setScrubbing(false)}
              onChange={e => { const v = +e.target.value; setT(v); if (ended) { setEnded(false); cs.current?.unhandoff(); } cs.current?.seek(v); }}
              style={{ width: '100%', accentColor: ORANGE, cursor: 'pointer' }} />
          </div>
          <button onClick={() => { setSubs(!subs); cs.current?.setSubtitles(!subs); }} style={{ ...btn, opacity: subs ? 1 : 0.5 }} aria-pressed={subs}>CC</button>
          <button onClick={() => { setMuted(!muted); cs.current?.setMuted(!muted); }} style={btn} aria-pressed={muted}>{muted ? 'SOUND OFF' : 'SOUND ON'}</button>
        </div>
      )}

      {ended && cs.current && <LivePanel cs={cs.current} onContinue={onContinue} />}

      <div role="status" aria-live="polite" style={{ position: 'absolute', right: 16, bottom: 64, maxWidth: 320, padding: '12px 14px', borderRadius: 12, background: 'rgba(18,21,29,.94)', border: `1px solid ${ORANGE}`, boxShadow: '0 8px 30px rgba(0,0,0,.45)', color: '#e6e9ef', font: '500 14px Inter, system-ui, sans-serif', opacity: toast ? 1 : 0, transform: toast ? 'none' : 'translateY(10px)', transition: 'opacity .6s, transform .6s', pointerEvents: 'none' }}>
        <div style={{ font: '600 11px ui-monospace, monospace', letterSpacing: '.16em', color: ORANGE, marginBottom: 4 }}>● YOU'RE IN THE LIVE DEMO</div>
        The video has ended and the experiment is yours now. Flip PEEK, fire photons and look around.
      </div>

      {started && !ended && (
        <div style={{ position: 'absolute', right: 16, bottom: 56, font: '500 11px ui-monospace, monospace', letterSpacing: '.08em', color: '#6b7385', pointerEvents: 'none', textAlign: 'right' }}>
          DRAG: ROTATE · SCROLL / PINCH: ZOOM · RIGHT-DRAG / TWO FINGERS: PAN
        </div>
      )}
    </div>
  );
}
