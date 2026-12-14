import { useEffect, useRef, useState } from 'react';
import type { createEngine } from './engine';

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
      <div className="absolute left-4 top-16 w-[260px] rounded-xl border border-[#262d3a] bg-[#0e1118]/90 p-4 text-[#e6e9ef] shadow-xl backdrop-blur transition-all duration-700"
        style={{ opacity: show ? 1 : 0, transform: show ? 'none' : 'translateY(8px)' }}>
        <div className="font-mono text-[11px] tracking-[0.16em] text-[#f0883e]">FIRE PHOTONS</div>
        <label className="mt-2 block text-[13px] text-[#c9d1dc]" htmlFor="cp3-count">How many photons? <span className="text-[#8b95a5]">(1 to 10,000)</span></label>
        <div className="mt-1.5 flex gap-2">
          <input id="cp3-count" inputMode="numeric" value={count} onChange={e => setCount(e.target.value)} onKeyDown={e => e.key === 'Enter' && fire()}
            className="w-full rounded-lg border border-[#3a4352] bg-[#0b0d12] px-3 py-2 font-mono text-lg text-[#e6e9ef] outline-none focus:border-[#f0883e]" />
          <button onClick={fire} disabled={busy} className="rounded-lg bg-[#f0883e] px-4 font-bold text-[#0b0d12] transition hover:bg-[#ffa261] disabled:opacity-40">FIRE</button>
        </div>
        <div className="mt-2 flex gap-1.5">
          {PRESETS.map(p => <button key={p} onClick={() => setCount(String(p))} className="rounded-md bg-[#1b2029] px-2 py-1 font-mono text-[11px] text-[#c9d1dc] hover:bg-[#262d3a]">{p.toLocaleString('en-US')}</button>)}
          <button onClick={reset} disabled={busy} className="ml-auto rounded-md px-2 py-1 text-[11px] text-[#8b95a5] hover:text-[#e6e9ef] disabled:opacity-40">Reset</button>
        </div>
        <p className="mt-2 text-[12px] leading-snug text-[#8b95a5]">{busy ? 'Firing… one photon at a time.' : 'Guess first: will the two counters match exactly?'}</p>
      </div>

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
