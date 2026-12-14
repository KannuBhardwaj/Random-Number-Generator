import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { CutsceneApi } from '../cutscene';
import { BitSource, SOURCE_INFO, fmt, seedPredicts, windowStats, type SourceKey } from './sources';
import { BitStrip, Histogram, PairHeatmap } from './Charts';

/**
 * Live demo for checkpoint 5. It drives the SAME three.js scene the cutscene used (via api.setDemo),
 * so the hand-off has no cut. The 3D stream, histogram and pair grid follow the selected source.
 * The HTML panels add the interactive charts: hover for counts, click a pair to find it in the bit strip,
 * and compare a PRNG with the quantum (simulated) source side by side.
 */
const SIZES = [16, 64, 256, 1024, 4096];
const KEYS: SourceKey[] = ['mystery', 'prng', 'quantum'];
const glass = 'rounded-xl border border-[#2a3140] bg-[#0e1119]/85 backdrop-blur-md shadow-[0_10px_40px_rgba(0,0,0,.45)]';
const chip = (on: boolean) => `rounded-md border px-2 py-1 font-mono text-[11px] transition ${on ? 'border-[#f0883e] bg-[#3a2413] text-white' : 'border-[#2a3140] text-[#9aa4b2] hover:border-[#4a5468] hover:text-[#e6e9ef]'}`;

type Score = { hits: number; tries: number };

export default function LiveDemo({ api, onReplay, onContinue }: { api: CutsceneApi; onReplay?: () => void; onContinue?: () => void }) {
  const init = useRef(api.demoDefaults());
  const src = useRef<Record<SourceKey, BitSource>>({
    mystery: new BitSource('mystery', api.data.mystery),
    prng: new BitSource('prng', api.data.prng, 2026),
    quantum: new BitSource('quantum', api.data.quantum),
  });
  const head = useRef<Record<SourceKey, number>>({ mystery: init.current.head, prng: 4096, quantum: 4096 });
  const target = useRef<Record<SourceKey, number>>({ ...head.current });

  const [active, setActive] = useState<SourceKey>('mystery');
  const [size, setSize] = useState(4096);
  const [streaming, setStreaming] = useState(false);
  const [revealed, setRevealed] = useState(true);
  const [compare, setCompare] = useState(false);
  const [left, setLeft] = useState<SourceKey>('prng');
  const [sel, setSel] = useState<Record<string, number | null>>({});
  const [, setTick] = useState(0);
  const [ghost, setGhost] = useState<number | null>(null);
  const [result, setResult] = useState<{ call: number; actual: number; at: number } | null>(null);
  const [scores, setScores] = useState<Record<SourceKey, Score>>({ mystery: { hits: 0, tries: 0 }, prng: { hits: 0, tries: 0 }, quantum: { hits: 0, tries: 0 } });
  const [seedText, setSeedText] = useState('2026');
  const [seedHint, setSeedHint] = useState(false);
  const busy = useRef(false);
  const state = useRef({ active, size, revealed, ghost, streaming });
  state.current = { active, size, revealed, ghost, streaming };

  // animation loop: stream bits, ease heads toward targets, push state into the 3D scene
  useEffect(() => {
    let raf = 0, last = performance.now(), lastUi = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now; const st = state.current;
      for (const k of KEYS) {
        if (st.streaming) target.current[k] += dt * (st.size >= 1024 ? 60 : st.size >= 256 ? 24 : 6);
        src.current[k].ensure(Math.ceil(target.current[k]) + 2);
        head.current[k] += (target.current[k] - head.current[k]) * Math.min(1, dt * 7);
      }
      const k = st.active, info = SOURCE_INFO[k];
      api.setDemo({ bits: src.current[k].bits, n: st.size, head: head.current[k], revealed: st.revealed, ghost: st.ghost,
        tag: `LIVE DEMO · ${info.short}${k === 'quantum' ? ' (SIMULATION)' : k === 'prng' ? ` · SEED ${src.current.prng.seedValue}` : ''}` });
      if (now - lastUi > 120) { lastUi = now; setTick(t => t + 1); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  const statsOf = (k: SourceKey) => windowStats(src.current[k].bits, head.current[k], size);
  const s = statsOf(active);
  const nextIdx = () => Math.floor(target.current[active] + 1e-6);

  const call = useCallback((b: number) => {
    if (busy.current) return; busy.current = true; setStreaming(false); setGhost(b); setResult(null);
    const k = state.current.active;
    window.setTimeout(() => {
      const idx = Math.floor(target.current[k] + 1e-6); src.current[k].ensure(idx + 2); target.current[k] = idx + 1;
      const actual = src.current[k].bits[idx];
      window.setTimeout(() => {
        setGhost(null); setResult({ call: b, actual, at: Date.now() });
        setScores(sc => ({ ...sc, [k]: { hits: sc[k].hits + (b === actual ? 1 : 0), tries: sc[k].tries + 1 } }));
        busy.current = false;
      }, 450);
    }, 650);
  }, []);

  // keyboard: 0 / 1 to call
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.tagName === 'INPUT') return; if (e.key === '0' || e.key === '1') call(Number(e.key)); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [call]);

  const applySeed = () => {
    const v = Math.max(0, Math.floor(Number(seedText) || 0)); src.current.prng.reseed(v); setSeedText(String(v));
    // the stored bits are regenerated from the new seed; the last 24 tiles re-stream so you can watch them come in
    target.current.prng = Math.max(64, Math.floor(target.current.prng)); head.current.prng = Math.max(0, target.current.prng - 24);
  };

  const sc = scores[active], pct = sc.tries ? Math.round(100 * sc.hits / sc.tries) : null;
  // verdicts use the same ±3σ "normal wobble" the histogram draws, so a fair source is flagged well under 1% of the time
  type V = 'fair' | 'off' | 'few';
  const histV = (w: ReturnType<typeof statsOf>): V => w.n < 16 ? 'few' : Math.abs(w.ones / w.n - 0.5) <= 3 * 0.5 / Math.sqrt(w.n) ? 'fair' : 'off';
  const pairV = (w: ReturnType<typeof statsOf>): V => w.n < 64 ? 'few' : w.pairShare.every(p => Math.abs(p - 0.25) <= 3 * Math.sqrt(0.1875 / (w.n - 1))) ? 'fair' : 'off';
  const vCls = (v: V) => v === 'fair' ? 'text-[#7ee2a8]' : v === 'off' ? 'text-[#ff6b6b]' : 'text-[#7c8698]';

  return (
    <div className="absolute inset-0 text-[#e6e9ef]">
      {/* controls */}
      <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 }} className={`pointer-events-auto absolute left-3 top-[12%] w-60 max-h-[calc(88%-12px)] overflow-y-auto p-3 ${glass}`}>
        <div className="font-mono text-[10px] tracking-[0.2em] text-[#f0883e]">SOURCE</div>
        <div className="mt-1.5 flex flex-col gap-1">
          {KEYS.map(k => (
            <button key={k} onClick={() => setActive(k)} className={`${chip(active === k)} flex items-center justify-between text-left`}>
              <span>{SOURCE_INFO[k].label}</span>
            </button>
          ))}
        </div>
        {active === 'prng' && (
          <form onSubmit={e => { e.preventDefault(); applySeed(); }} className="mt-1.5 flex items-center gap-1">
            <label className="font-mono text-[10px] text-[#7c8698]">seed</label>
            <input value={seedText} onChange={e => setSeedText(e.target.value.replace(/[^0-9]/g, '').slice(0, 9))} inputMode="numeric" className="w-16 rounded border border-[#3a4356] bg-[#0b0d12] px-1.5 py-1 font-mono text-[11px] outline-none focus:border-[#f0883e]" />
            <button className={chip(false)}>replay</button>
          </form>
        )}
        <div className="mt-3 font-mono text-[10px] tracking-[0.2em] text-[#f0883e]">SAMPLE SIZE</div>
        <div className="mt-1.5 flex flex-wrap gap-1">{SIZES.map(n => <button key={n} onClick={() => setSize(n)} className={chip(size === n)}>{fmt(n)}</button>)}</div>
        <div className="mt-3 flex gap-1.5">
          <button onClick={() => setStreaming(v => !v)} className={`${chip(streaming)} flex-1`}>{streaming ? '❚❚ Pause stream' : '▶ Stream bits'}</button>
          <button onClick={() => setRevealed(v => !v)} className={chip(!revealed)} title="Hide or show the bit values on the tiles">{revealed ? 'Hide' : 'Show'}</button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[10px] text-[#9aa4b2]">
          <span>window</span><span className="text-right text-[#e6e9ef]">{fmt(s.n)} bits</span>
          <span title="How surprising each bit is on its own: 1 bit is the most a coin can be. It ignores order.">entropy</span><span className="text-right text-[#e6e9ef]">{s.H.toFixed(3)} bit</span>
          <span title="Are 0s and 1s about half and half?">histogram</span><span className={`text-right ${vCls(histV(s))}`}>{{ fair: 'looks fair', off: 'looks off', few: 'too few bits' }[histV(s)]}</span>
          <span title="Does any bit predict the next one?">pair grid</span><span className={`text-right ${vCls(pairV(s))}`}>{{ fair: 'looks fair', off: 'pattern!', few: 'too few bits' }[pairV(s)]}</span>
        </div>
        <button onClick={() => setCompare(v => !v)} className={`mt-3 w-full ${chip(compare)}`}>📊 Interactive charts: PRNG vs quantum</button>
        {onContinue && <button onClick={onContinue} className="mt-2 w-full rounded-md bg-[#f0883e] px-2 py-1.5 text-[12px] font-semibold text-[#1a0f06] hover:brightness-110">Continue →</button>}
        {onReplay && <button onClick={onReplay} className="mt-1.5 w-full font-mono text-[10px] text-[#7c8698] hover:text-[#f0883e]">↺ replay the cutscene</button>}
      </motion.div>

      {/* call the next bit */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}
        className={`pointer-events-auto absolute bottom-3 flex items-center gap-3 px-4 py-2.5 ${glass} ${compare ? 'left-[21%] max-[1000px]:hidden' : 'left-1/2 -translate-x-1/2 max-[1000px]:left-[260px] max-[1000px]:translate-x-0'}`}>
        <div className="font-mono text-[10px] leading-tight tracking-[0.16em] text-[#f0883e]">CALL THE<br />NEXT BIT</div>
        {[0, 1].map(b => (
          <button key={b} onClick={() => call(b)} disabled={busy.current}
            className={`h-10 w-10 rounded-lg border font-mono text-lg font-bold transition ${b ? 'border-[#f0883e]/60 text-[#f0883e] hover:bg-[#3a2413]' : 'border-[#5f7aa3]/70 text-[#9fb3d1] hover:bg-[#16202e]'}`}>{b}</button>
        ))}
        <div className="min-w-[150px] font-mono text-[11px]">
          <div>{sc.tries ? <>{sc.hits}/{sc.tries} right <span className="text-[#7c8698]">({pct}%)</span></> : <span className="text-[#7c8698]">press 0 or 1</span>}</div>
          <div className="text-[10px] text-[#7c8698]">
            {active === 'mystery' && 'Hint: look at the last tile.'}
            {active === 'prng' && (seedHint ? <>seed {src.current.prng.seedValue} says: <b className="text-[#9fb3d1]">{seedPredicts(src.current.prng.seedValue, nextIdx())}</b></> : <button onClick={() => setSeedHint(true)} className="underline decoration-dotted hover:text-[#f0883e]">use the seed</button>)}
            {active === 'quantum' && 'A real qubit has no seed (simulated here).'}
          </div>
        </div>
        <AnimatePresence>
          {result && (
            <motion.div key={result.at} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className={`font-mono text-sm font-bold ${result.call === result.actual ? 'text-[#7ee2a8]' : 'text-[#ff6b6b]'}`}>
              {result.call === result.actual ? '✓' : '✗'} it was {result.actual}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* compare drawer: PRNG vs quantum (or mystery), same window, same colour scale */}
      <AnimatePresence>
        {compare && (
          <motion.div key="cmp" initial={{ x: '105%' }} animate={{ x: 0 }} exit={{ x: '105%' }} transition={{ type: 'spring', damping: 26, stiffness: 220 }}
            className={`pointer-events-auto absolute bottom-[52px] right-3 top-[12%] w-[46%] overflow-y-auto p-3 ${glass}`}>
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-[10px] tracking-[0.2em] text-[#f0883e]">SIDE BY SIDE · LAST {fmt(size)} BITS</div>
                <div className="mt-0.5 text-[12px] text-[#9aa4b2]">Same charts, same colour scale. Hover for counts. Click a pair square to find it in the strip.</div>
              </div>
              <button onClick={() => setCompare(false)} className="font-mono text-xs text-[#7c8698] hover:text-[#f0883e]" aria-label="Close compare">✕</button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {([left, 'quantum'] as SourceKey[]).map((k, col) => {
                const w = statsOf(k), info = SOURCE_INFO[k];
                return (
                  <div key={col} className="rounded-lg border border-[#20283a] bg-[#0b0d12]/60 p-2">
                    <div className="flex items-baseline justify-between">
                      <span className="font-mono text-[12px] font-bold" style={{ color: info.color }}>{info.short}</span>
                      {col === 0
                        ? <span className="flex gap-1">{(['prng', 'mystery'] as SourceKey[]).map(o => <button key={o} onClick={() => setLeft(o)} className={`${chip(left === o)} px-1.5 py-0.5 text-[9px]`}>{SOURCE_INFO[o].short}</button>)}</span>
                        : <span className="font-mono text-[9px] text-[#7c8698]">simulation</span>}
                    </div>
                    <div className="font-mono text-[9px] text-[#7c8698]">{info.note}{k === 'prng' ? ` ${src.current.prng.seedValue}` : ''}</div>
                    <Histogram s={w} compact />
                    <div className="mt-1 flex justify-center"><PairHeatmap s={w} compact selected={sel[k] ?? null} onSelect={i => setSel(x => ({ ...x, [k]: i }))} /></div>
                    <div className="mt-2"><BitStrip slice={w.slice} selected={sel[k] ?? null} rows={6} /></div>
                    <div className="mt-2 space-y-0.5 font-mono text-[10px]">
                      <div className="flex justify-between"><span className="text-[#7c8698]">entropy</span><span>{w.H.toFixed(3)} bit</span></div>
                      <div className="flex justify-between"><span className="text-[#7c8698]">histogram</span><span className={vCls(histV(w))}>{{ fair: '✓ fair', off: '✗ off', few: 'too few bits' }[histV(w)]}</span></div>
                      <div className="flex justify-between"><span className="text-[#7c8698]">pair grid</span><span className={vCls(pairV(w))}>{{ fair: '✓ fair', off: '✗ pattern', few: 'too few bits' }[pairV(w)]}</span></div>
                      <div className="flex justify-between"><span className="text-[#7c8698]">replayable?</span><span className={k === 'quantum' ? 'text-[#7ee2a8]' : 'text-[#ff6b6b]'}>{k === 'quantum' ? 'no: a qubit has no seed' : k === 'prng' ? 'yes, from the seed' : 'yes, it’s a rule'}</span></div>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] leading-snug text-[#9aa4b2]">
              Both can pass both charts. The charts measure the <i>output</i>. Only the <i>source</i> tells you whether someone could replay it.
              <span className="text-[#7c8698]"> The quantum column uses your computer’s random numbers as a stand-in for qubit measurements.</span>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
