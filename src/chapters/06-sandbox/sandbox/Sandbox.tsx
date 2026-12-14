import { useEffect, useMemo, useRef, useState } from 'react';
import LiveFrame, { LfLog, LfRange, LfRow, LfSection } from '../../../shell/LiveFrame';
import type { Handoff } from '../cutscene/Cutscene';
// @ts-ignore plain JS module shared with the cutscene
import { PCG32 } from '../cutscene/pcg32.js';
import { SOURCE_LABEL, deviceCheck, generate, probeServer, type QResult, type SourceId } from './source';
import type { DeviceCheck } from './simulator';
import { sfx } from './sfx';
import qrngPy from './code/qrng.py?raw';
import simulatorTs from './simulator.ts?raw';
import './sandbox.css';

const sm = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const ramp = (t: number, a: number, b: number) => sm((t - a) / (b - a));
const MAXQ = 12;

interface Attempt { bits: string; value: number; kept: boolean }
interface Anim { t0: number; n: number; attempts: Attempt[]; starts: number[]; snapDt: number[]; prep: number; end: number }

/** PRNG with the same seed always gives the same answer: n bits from PCG32, or a range by rejection. */
function prngNumber(seed: number, n: number, low?: number, high?: number) {
  const g = new PCG32(BigInt(seed));
  if (low != null && high != null) {
    const size = high - low + 1, k = size > 1 ? Math.ceil(Math.log2(size)) : 0;
    for (let i = 0; i < 64; i++) { const v = k ? g.next() >>> (32 - k) : 0; if (v < size) return low + v; }
    return low;
  }
  return n ? g.next() >>> (32 - n) : 0;
}

export default function Sandbox({ handoff, onReplay }: { handoff: Handoff; onReplay?: () => void }) {
  const { stage } = handoff;
  const [mode, setMode] = useState<'qubits' | 'range'>('qubits');
  const [n, setN] = useState(7);
  const [low, setLow] = useState(1), [high, setHigh] = useState(100);
  const [sources, setSources] = useState<SourceId[]>(['browser']);
  const [src, setSrc] = useState<SourceId>('browser');
  const [check, setCheck] = useState<DeviceCheck | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<QResult | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [err, setErr] = useState('');
  const [seed, setSeed] = useState(2026);
  const [prngRuns, setPrngRuns] = useState<number[]>([]);
  const [code, setCode] = useState<null | 'py' | 'ts'>(null);
  const [toast, setToast] = useState(true);
  const [muted, setMuted] = useState(false);

  const rangeSize = high - low + 1;
  const rangeOk = Number.isInteger(low) && Number.isInteger(high) && rangeSize >= 1 && rangeSize <= 2 ** MAXQ;
  const qn = mode === 'qubits' ? n : rangeOk ? (rangeSize > 1 ? Math.ceil(Math.log2(rangeSize)) : 0) : 0;

  // ---- the live state the 3D stage reads every frame
  const L = useRef({
    n: 7, nPrev: 7, nT: -10,
    bits: (stage.meta.runs.Q3 as string),   // the cutscene's last result stays on the chip until you act
    anim: null as Anim | null, fired: new Set<string>(), hot: false,
    prng: { value: null as number | null, flash: 0, t0: -10, seed: 2026 },
  });

  useEffect(() => {
    const st = L.current;
    stage.setLive((clock: number) => {
      const a = st.anim;
      const count = a ? a.n : st.n;
      const nf = a ? count : st.nPrev + (st.n - st.nPrev) * ramp(clock, st.nT, st.nT + 0.35);
      const spacing = Math.min(1.15, 9.0 / Math.max(1, Math.max(nf, count)));
      const q: { cloud: number; bit: number; ring: number }[] = [];
      let pulses: number[] | undefined, places: any = undefined, placeHot: boolean[] | undefined, placeOpacity = 0;
      if (a) {
        pulses = Array(12).fill(-1);
        // which attempt is playing?
        let k = a.starts.findIndex((s, i) => clock >= s && (i === a.starts.length - 1 || clock < a.starts[i + 1]));
        if (k < 0) k = 0;
        const at = a.attempts[k], local = clock - a.starts[k];
        for (let i = 0; i < count; i++) {
          const prepA = 0.25 + i * 0.04;
          const cloud = ramp(local, prepA, prepA + 0.3);
          const ts = a.prep + i * a.snapDt[k];
          const snapped = local >= ts;
          q.push({ cloud: snapped ? 0 : cloud, bit: snapped ? +at.bits[i] : 0, ring: snapped ? (local - ts) / 0.55 : -1 });
          const c = count > 1 ? Math.round(i * 11 / (count - 1)) : 6;
          pulses[c] = Math.max(pulses[c], (local - i * 0.04) / 0.7);
          const key = `${k}:${i}`;
          if (snapped && !st.fired.has(key)) { st.fired.add(key); sfx.ping(+at.bits[i]); }
          if (local >= prepA && !st.fired.has(`s${k}`)) { st.fired.add(`s${k}`); sfx.shimmer(); }
        }
        const done = local >= a.prep + count * a.snapDt[k];
        if (done && !at.kept && !st.fired.has(`r${k}`)) { st.fired.add(`r${k}`); sfx.reject(); }
        if (k === a.attempts.length - 1 && done) {
          places = 'live'; placeHot = [...at.bits].map(b => b === '1'); placeOpacity = ramp(clock, a.end - 0.4, a.end);
          if (!st.fired.has('end')) { st.fired.add('end'); st.bits = at.bits; sfx.chime(); setTimeout(() => setRevealed(true), 0); }
        }
      } else {
        for (let i = 0; i < count; i++) { const b = st.bits[i]; q.push({ cloud: 0, bit: b === '1' ? 1 : 0, ring: -1 }); }
        if (st.hot && st.bits.length === count) { places = 'live'; placeHot = [...st.bits].map(b => b === '1'); placeOpacity = 1; }
      }
      const p = st.prng;
      return {
        qubits: { show: true, n: Math.max(count, Math.ceil(nf)), nf, spacing, xoff: 0, z: 0.6, scale: Math.min(1, spacing / 1.15), q, places, placeHot, placeOpacity,
          appear: (i: number) => (i < count ? 1 : 1 - ramp(clock, st.nT, st.nT + 0.3)) },
        pulses,
        prng: p.value === null && p.t0 < 0 ? null : { value: clock < p.t0 ? null : p.value, flash: Math.max(0, 1 - (clock - p.t0) / 0.5), running: clock - p.t0 < 0 && clock - p.t0 > -0.8, seed: p.seed, spin: Math.max(0, Math.min(0.8, clock - (p.t0 - 0.8))) * 9 },
      };
    });
    const id = setTimeout(() => setToast(false), 6500);
    probeServer().then(s => { const list: SourceId[] = ['browser']; if (s.server) list.push('server'); if (s.ibm) list.push('ibm'); setSources(list); if (s.server) setSrc('server'); });
    return () => { clearTimeout(id); stage.setLive(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // qubit count changes: spheres appear/disappear, back to a definite 0
  useEffect(() => {
    const st = L.current; if (st.anim) return;
    if (qn !== st.n) { st.nPrev = st.n; st.n = qn; st.nT = performance.now() / 1000; st.bits = '0'.repeat(qn); st.hot = false; setResult(null); setRevealed(false); }
  }, [qn]);

  // device check whenever the qubit count or source changes
  useEffect(() => { let live = true; deviceCheck(qn, src).then(c => live && setCheck(c)).catch(() => live && setCheck(null)); return () => { live = false; }; }, [qn, src]);

  async function measure() {
    if (busy) return; setErr(''); setRevealed(false); setResult(null); sfx.click();
    if (check && !check.ok) return;
    if (mode === 'range' && !rangeOk) { setErr(`Pick a range of 1 to ${2 ** MAXQ} numbers.`); return; }
    setBusy(true);
    try {
      const r = await generate(mode === 'qubits' ? { qubits: n } : { low, high }, src);
      const now = performance.now() / 1000, st = L.current;
      const count = r.qubits, attempts = r.attempts;
      const prep = 1.1, snapDt = attempts.map((_x, i) => (i < attempts.length - 1 ? 0.1 : count > 8 ? 0.22 : 0.32));
      const starts: number[] = []; let t = now;
      attempts.forEach((_, i) => { starts.push(t); t += prep + count * snapDt[i] + (i < attempts.length - 1 ? 0.45 : 0.4); });
      st.fired = new Set(); st.hot = true; st.n = st.nPrev = count;
      st.anim = { t0: now, n: count, attempts, starts, snapDt, prep, end: t };
      setResult(r);
      setTimeout(() => { st.anim = null; st.bits = r.bits; setBusy(false); }, (t - now) * 1000 + 50);
      if (count === 0) { setRevealed(true); setBusy(false); st.anim = null; }
    } catch (e: any) { setErr(e.message || String(e)); setBusy(false); }
  }

  function runPrng() {
    sfx.click(); const st = L.current, v = prngNumber(seed, n, mode === 'range' ? low : undefined, mode === 'range' ? high : undefined);
    st.prng = { value: v, flash: 1, t0: performance.now() / 1000 + 0.8, seed };
    setTimeout(() => sfx.thud(), 800);
    setPrngRuns(r => [...r.slice(-4), v]);
  }

  const sumParts = useMemo(() => {
    if (!result || !result.bits) return [] as number[];
    const b = result.bits, k = b.length; return [...b].map((c, i) => (c === '1' ? 2 ** (k - 1 - i) : 0)).filter(Boolean);
  }, [result]);
  const raw = result ? (result.bits ? parseInt(result.bits, 2) : 0) : 0;

  function downloadCard() {
    if (!result) return;
    const c = document.createElement('canvas'); c.width = 1200; c.height = 630; const g = c.getContext('2d')!;
    const gr = g.createLinearGradient(0, 0, 1200, 630); gr.addColorStop(0, '#151a24'); gr.addColorStop(1, '#0b0d12'); g.fillStyle = gr; g.fillRect(0, 0, 1200, 630);
    g.strokeStyle = '#f0883e88'; g.lineWidth = 4; g.strokeRect(24, 24, 1152, 582);
    g.textAlign = 'center'; g.fillStyle = '#f0883e'; g.font = '600 28px ui-monospace, Menlo, monospace'; g.fillText('BEFORE THE BIT · YOUR QUANTUM RANDOM NUMBER', 600, 110);
    g.fillStyle = '#fff'; g.font = '800 240px Inter, system-ui, sans-serif'; g.fillText(String(result.value), 600, 360);
    g.fillStyle = '#9aa4b2'; g.font = '500 34px ui-monospace, Menlo, monospace'; g.fillText(result.bits || '(0 qubits)', 600, 430);
    g.font = '400 24px ui-monospace, Menlo, monospace'; g.fillStyle = '#7d8798';
    g.fillText(`${result.qubits} qubits · ${(2 ** result.qubits).toLocaleString()} possible answers · ${SOURCE_LABEL[result.source]}`, 600, 500);
    g.fillText(`${result.device}${result.jobIds.length ? ' · job ' + result.jobIds.join(', ') : ''} · ${new Date(result.timestamp).toLocaleString()}`, 600, 540);
    const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `quantum-number-${result.value}.png`; a.click();
  }

  return (
    <div className="sbx">
      {toast && <div className="sbx-toast" role="status"><b>● LIVE</b> You're in the live demo now. Your turn: the controls are yours.</div>}

      <LiveFrame className="sbx-panel" side="right" title={<>Checkpoint 06 // Quantum number</>} tag="Live · make your own" label="Quantum number sandbox">
        <div className="lf-grid2" role="tablist" style={{ marginTop: 12 }}>
          <button role="tab" aria-selected={mode === 'qubits'} className={`lf-btn${mode === 'qubits' ? ' on' : ''}`} onClick={() => setMode('qubits')}>Pick qubits</button>
          <button role="tab" aria-selected={mode === 'range'} className={`lf-btn${mode === 'range' ? ' on' : ''}`} onClick={() => setMode('range')}>Pick a range</button>
        </div>

        <LfSection title="Qubits & range">
          {mode === 'qubits' ? (
            <LfRow label="Qubits" value={n} htmlFor="sbx-n">
              <LfRange id="sbx-n" min={0} max={MAXQ} value={n} onChange={e => setN(+e.target.value)} disabled={busy} />
            </LfRow>
          ) : (
            <>
              <LfRow label="From"><input className="lf-input" type="number" value={low} onChange={e => setLow(Math.trunc(+e.target.value))} disabled={busy} aria-label="From" /></LfRow>
              <LfRow label="To"><input className="lf-input" type="number" value={high} onChange={e => setHigh(Math.trunc(+e.target.value))} disabled={busy} aria-label="To" /></LfRow>
              <div className="lf-hint">{rangeOk ? `${rangeSize} numbers → ${qn} qubits give 0 to ${2 ** qn - 1}. Results past ${rangeSize - 1} are thrown away and measured again, so every number stays equally likely.` : `Choose a range of 1 to ${2 ** MAXQ} numbers.`}</div>
            </>
          )}
          <div className="lf-stats" style={{ ['--cols' as string]: 2, marginTop: 8 }}>
            <div><b>{(2 ** qn).toLocaleString()}</b><span>possible answers</span></div>
            <div><b>{qn}</b><span>bit{qn === 1 ? '' : 's'} of randomness</span></div>
          </div>
        </LfSection>

        <LfSection title="Bit source">
          <select className="lf-input" value={src} onChange={e => setSrc(e.target.value as SourceId)} disabled={busy} aria-label="Where the bits come from">
            {sources.map(s => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}
          </select>
          {check && <div className={`sbx-check ${check.ok ? 'ok' : 'bad'}`}>{check.ok ? '✓ ' : '⚠ '}{check.message}
            {!check.ok && mode === 'qubits' && <button onClick={() => setN(check.recommended)}>Use {check.recommended}</button>}</div>}
        </LfSection>

        <button className="lf-primary sbx-measure" onClick={measure} disabled={busy || (!!check && !check.ok)}>{busy ? 'Measuring…' : 'MEASURE'}</button>
        <div className="lf-caption">[ {src !== 'ibm' ? 'quantum odds · classical dice roll' : 'real quantum hardware'} ]</div>
        {err && <div className="sbx-check bad">{err}</div>}

        <LfSection title="Compare · PRNG">
          <LfRow label="Seed">
            <input className="lf-input" type="number" value={seed} onChange={e => setSeed(Math.trunc(+e.target.value) || 0)} aria-label="Seed" />
            <button className="lf-btn sm" onClick={runPrng}>Run PRNG</button>
          </LfRow>
        </LfSection>

        <LfLog title="Generator log">
          {prngRuns.length > 0 ? <>Same seed, same answer: <b>{prngRuns.join(' · ')}</b><br /></> : null}
          {SOURCE_LABEL[src]}{src !== 'ibm' ? ': the odds are quantum, the dice roll is classical.' : '.'}
        </LfLog>

        <div className="lf-btns" style={{ marginTop: 12 }}>
          <button className="lf-btn" onClick={() => setCode('py')}>View the code</button>
          <button className="lf-btn" onClick={() => { setMuted(m => { sfx.muted = !m; return !m; }); }}>{muted ? 'Sound off' : 'Sound on'}</button>
          {onReplay && <button className="lf-btn" onClick={onReplay}>Replay cutscene</button>}
        </div>
      </LiveFrame>

      {result && revealed && (
        <div className="sbx-sum" aria-live="polite">
          {result.attempts.length > 1 && <div className="sbx-rej">{result.attempts.filter(a => !a.kept).map((a, i) => <span key={i}>{a.bits} = {a.value} ✗ outside, measured again</span>)}</div>}
          <div className="sbx-eq">{result.bits ? <>{result.bits} → {sumParts.length ? sumParts.join(' + ') : '0'} = <b>{raw}</b>{result.low != null && result.low !== 0 && <> → {raw} + {result.low} = <b>{result.value}</b></>}</> : <>0 qubits → always <b>0</b></>}</div>
        </div>
      )}

      {result && revealed && (
        <div className="sbx-card">
          <div className="sbx-eyebrow">YOUR QUANTUM RANDOM NUMBER</div>
          <div className="sbx-num">{result.value}</div>
          <div className="sbx-bits">{result.bits || '—'}</div>
          <div className="sbx-meta">{SOURCE_LABEL[result.source]} · {result.device}{result.jobIds.length ? ` · job ${result.jobIds.join(', ')}` : ''}<br />{new Date(result.timestamp).toLocaleString()}</div>
          <div className="sbx-row">{window.top === window && <button onClick={downloadCard}>Download card</button>}<button onClick={() => navigator.clipboard?.writeText(`My quantum random number: ${result.value} (${result.bits}) · Before the Bit`)}>Copy</button></div>
        </div>
      )}

      {code && (
        <div className="sbx-code" role="dialog" aria-label="Generator code">
          <div className="sbx-code-head">
            <button aria-pressed={code === 'py'} onClick={() => setCode('py')}>qrng.py · Qiskit (server)</button>
            <button aria-pressed={code === 'ts'} onClick={() => setCode('ts')}>simulator.ts · in your browser</button>
            <button onClick={() => setCode(null)} aria-label="Close">✕</button>
          </div>
          <pre><code>{code === 'py' ? qrngPy : simulatorTs}</code></pre>
        </div>
      )}
    </div>
  );
}
