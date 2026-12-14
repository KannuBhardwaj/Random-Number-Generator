import { useEffect, useRef, useState } from 'react';
import type { createEngine } from './engine';
import LiveFrame, { LfLog, LfRow, LfSection } from '../../../shell/LiveFrame';

type Engine = ReturnType<typeof createEngine>;

// Outro narration after the first live run (subtitle text = future voice-over lines).
const OUTRO = [
  'With real photons, that wobble is pure quantum chance.',
  'Honesty check: here a computer simulates the clicks.',
  'A real quantum generator uses real photons and real detectors.',
  'But did the photon secretly flip a coin at the mirror?',
  "There's a way to check. It involves peeking.",
];
const LINE_S = 3.6;
const PRESETS = [1, 100, 1000, 10000];

/**
 * Live demo layer: the same 3D scene keeps running after the cutscene. The only interaction
 * with the experiment is the photon count + Fire (camera stays free to orbit/zoom/pan).
 * Each photon is drawn fresh with crypto.getRandomValues inside engine.fire().
 */
export default function LiveDemo({ eng, now, muted, onComplete }: { eng: Engine; now: () => number; muted: boolean; onComplete?: () => void }) {
  const [count, setCount] = useState('1000');
  const [busy, setBusy] = useState(false);
  const [runs, setRuns] = useState(0);
  const [outroT, setOutroT] = useState<number | null>(null); // seconds into the outro
  const [show, setShow] = useState(false);
  const ac = useRef<AudioContext | null>(null);
  const lastN = useRef(0);
  const lastTick = useRef(0);
  const mutedRef = useRef(muted); mutedRef.current = muted;

  useEffect(() => { const id = setTimeout(() => setShow(true), 400); return () => clearTimeout(id); }, []);

  // detector clicks (Web Audio) + busy/outro clock
  useEffect(() => {
    let raf = 0; let outroStart = -1;
    const loop = () => {
      const t = now(); const { n, singles } = eng.liveDetections(t);
      if (n > lastN.current) {
        const fresh = n - lastN.current; lastN.current = n;
        const nowMs = performance.now();
        if (!mutedRef.current && nowMs - lastTick.current > 28) { lastTick.current = nowMs; tick(singles === n || fresh === 1 ? 0.35 : 0.09); }
      }
      const b = t < eng.liveBusyUntil(); setBusy(b);
      if (!b && lastN.current > 0 && outroStart < 0 && runsRef.current === 1) outroStart = t + 1.2;
      if (outroStart > 0) {
        const o = t - outroStart; setOutroT(o);
        eng.showHonest(o >= LINE_S && o < LINE_S * 3);
        eng.showNext(o >= LINE_S * 5 && o < LINE_S * 5 + 3.5);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); eng.showHonest(false); eng.showNext(false); };
  }, [eng, now]);
  const runsRef = useRef(0); runsRef.current = runs;

  function tick(gain: number) {
    try {
      const ctx = ac.current ?? (ac.current = new AudioContext());
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 1900 + Math.random() * 500;
      g.gain.setValueAtTime(gain * 0.25, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.03);
      o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.04);
    } catch { /* audio unavailable */ }
  }

  const n = Math.max(1, Math.min(10000, Math.floor(+count.replace(/[^0-9]/g, '') || 0)));
  function fire() { if (busy) return; ac.current?.resume(); eng.fire(n, now()); setRuns(r => r + 1); }
  function reset() { if (busy) return; eng.liveReset(); lastN.current = 0; }

  const line = outroT !== null && outroT >= 0 && outroT < LINE_S * OUTRO.length ? OUTRO[Math.floor(outroT / LINE_S)] : null;
  const outroDone = outroT !== null && outroT >= LINE_S * 5 + 3.5;

  return (
    <>
      <LiveFrame side="left" title={<>Checkpoint 03 // Photon source</>} tag="Live · simulation" label="Photon controls"
        style={{ left: 24, top: 100, width: 310, maxHeight: 'calc(100% - 210px)', opacity: show ? 1 : 0, transition: 'opacity .7s' }}>
        <LfSection title="Fire photons">
          <LfRow label="Photons" htmlFor="cp3-count">
            <input id="cp3-count" className="lf-input" inputMode="numeric" value={count} onChange={e => setCount(e.target.value)} onKeyDown={e => e.key === 'Enter' && fire()} />
          </LfRow>
          <div className="lf-hint" style={{ marginTop: 0 }}>How many photons? 1 to 10,000.</div>
          <div className="lf-btns">
            {PRESETS.map(p => <button key={p} onClick={() => setCount(String(p))} className={`lf-btn sm${n === p ? ' on' : ''}`}>{p.toLocaleString('en-US')}</button>)}
          </div>
        </LfSection>
        <button onClick={fire} disabled={busy} className="lf-primary">FIRE</button>
        <div className="lf-btns" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="lf-caption" style={{ marginTop: 0 }}>[ each photon: one fresh random draw ]</span>
          <button onClick={reset} disabled={busy} className="lf-btn sm ghost">Reset</button>
        </div>
        <LfLog title="Detector log">{busy ? 'Firing… one photon at a time.' : 'Guess first: will the two counters match exactly?'}</LfLog>
      </LiveFrame>

      {line && (
        <div className="pointer-events-none absolute inset-x-0 bottom-20 flex justify-center px-4">
          <div className="max-w-[640px] rounded-lg bg-black/65 px-4 py-2 text-center text-[clamp(15px,2vw,24px)] font-medium text-white">{line}</div>
        </div>
      )}

      {outroDone && onComplete && (
        <button onClick={onComplete} className="absolute bottom-32 right-4 rounded-lg bg-[#f0883e] px-4 py-2 text-[14px] font-semibold text-[#0b0d12] shadow-lg hover:bg-[#ffa261]">
          Continue to checkpoint 4 →
        </button>
      )}
    </>
  );
}
