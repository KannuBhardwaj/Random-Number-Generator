import { useEffect, useState } from 'react';
import type { CutsceneHandle, LiveState } from './engine';

const ORANGE = '#f0883e', BLUE = '#58a6ff';
const mono = 'ui-monospace, "DejaVu Sans Mono", monospace';
const btn = (active = false): React.CSSProperties => ({ background: active ? ORANGE : 'rgba(18,21,29,.9)', color: active ? '#0b0d12' : '#e6e9ef', border: `1px solid ${active ? ORANGE : '#2a3140'}`, borderRadius: 8, padding: '8px 11px', font: `600 12px ${mono}`, letterSpacing: '.06em', cursor: 'pointer' });

type Pred = string | null;

/** Live demo controls. They fade in at the handoff and drive the same 3D scene the cutscene used. */
export default function LivePanel({ cs, onContinue }: { cs: CutsceneHandle; onContinue?: () => void }) {
  const [s, setS] = useState<LiveState>(cs.live.state());
  const [shown, setShown] = useState(false);
  const [pSlit, setPSlit] = useState<Record<string, Pred>>({ off: null, on: null });
  const [pQ, setPQ] = useState<Record<string, Pred>>({ A: null, B: null });
  useEffect(() => { cs.onLive(setS); const id = setTimeout(() => setShown(true), 300); return () => clearTimeout(id); }, [cs]);
  const L = cs.live;
  const key = s.peek ? 'on' : 'off', qk = s.halfway ? 'B' : 'A';
  const [z, o] = s.tally[qk as 'A' | 'B']; const runs = z + o;
  const slitTruth = s.peek ? 'Smear' : 'Stripes', qTruth = s.halfway ? 'Half the time' : 'Never';
  const chip = (label: string, sel: boolean, on: () => void) => <button key={label} onClick={on} style={{ ...btn(sel), padding: '5px 9px', fontWeight: 500 }}>{label}</button>;
  const verdict = (pred: Pred, truth: string, enough: boolean) => pred && enough ? <div style={{ font: `500 12px ${mono}`, color: pred === truth ? '#7ee2a8' : ORANGE, marginTop: 6 }}>{pred === truth ? `✓ You called it: ${truth.toLowerCase()}.` : `Not quite: it's ${truth.toLowerCase()}.`}</div> : null;

  return (
    <div style={{ position: 'absolute', left: 16, top: 16, width: 300, padding: 14, borderRadius: 12, background: 'rgba(11,13,18,.88)', border: '1px solid #2a3140', color: '#e6e9ef', font: '500 14px Inter, system-ui, sans-serif', opacity: shown ? 1 : 0, transform: shown ? 'none' : 'translateY(-6px)', transition: 'opacity .8s, transform .8s', backdropFilter: 'blur(6px)' }}>
      <div style={{ font: `600 11px ${mono}`, letterSpacing: '.18em', color: ORANGE, display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 8, height: 8, borderRadius: 4, background: '#ff4d4d', boxShadow: '0 0 8px #ff4d4d' }} />LIVE DEMO · SIMULATION</div>
      <div style={{ display: 'flex', gap: 6, margin: '10px 0 12px' }}>
        <button style={{ ...btn(s.mode === 'slit'), flex: 1 }} onClick={() => L.setMode('slit')}>DOUBLE SLIT</button>
        <button style={{ ...btn(s.mode === 'qubit'), flex: 1 }} onClick={() => L.setMode('qubit')}>QUBIT</button>
      </div>

      {s.mode === 'slit' ? (<>
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 9, border: `1px solid ${s.peek ? ORANGE : '#2a3140'}`, cursor: 'pointer' }}>
          <span style={{ font: `600 13px ${mono}`, letterSpacing: '.12em' }}>PEEK AT THE SLITS</span>
          <input type="checkbox" checked={s.peek} onChange={e => L.setPeek(e.target.checked)} style={{ accentColor: ORANGE, width: 18, height: 18 }} />
        </label>
        <div style={{ font: '400 12px Inter, sans-serif', color: '#9aa4b2', margin: '6px 2px 10px' }}>{s.peek ? 'The detector records which slit each photon used.' : 'Nothing records the path.'}</div>
        <div style={{ font: `500 11px ${mono}`, color: '#8b95a5', letterSpacing: '.1em' }}>PREDICT FIRST · WHAT WILL BUILD UP?</div>
        <div style={{ display: 'flex', gap: 6, margin: '6px 0 2px' }}>{['Stripes', 'Smear'].map(x => chip(x, pSlit[key] === x, () => setPSlit({ ...pSlit, [key]: x })))}</div>
        {verdict(pSlit[key], slitTruth, s.count >= 400)}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 10 }}>
          <button style={btn()} onClick={() => L.fire(1)}>FIRE 1</button>
          <button style={btn()} onClick={() => L.fire(100)}>FIRE 100</button>
          <button style={btn(s.streaming)} onClick={() => L.setStreaming(!s.streaming)}>{s.streaming ? 'STOP STREAM' : 'STREAM'}</button>
          <button style={btn()} onClick={() => L.clear()}>CLEAR</button>
        </div>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, font: '400 12px Inter, sans-serif', color: '#cfd5df', cursor: 'pointer' }}>
          <input type="checkbox" checked={s.showCurve} onChange={e => L.setCurve(e.target.checked)} style={{ accentColor: ORANGE }} /> Show the predicted pattern (white line)
        </label>
        <div style={{ marginTop: 10, font: `600 20px Inter, sans-serif` }}>{s.count.toLocaleString('en-US')} <span style={{ font: `400 11px ${mono}`, color: '#8b95a5', letterSpacing: '.08em' }}>PHOTONS ON SCREEN</span></div>
        <div style={{ font: '400 12px Inter, sans-serif', color: '#9aa4b2', marginTop: 4 }}>Each dot lands at random. The pattern only shows up after hundreds.</div>
      </>) : (<>
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 9, border: `1px solid ${s.halfway ? ORANGE : '#2a3140'}`, cursor: 'pointer' }}>
          <span style={{ font: `600 13px ${mono}`, letterSpacing: '.12em' }}>MEASURE HALFWAY</span>
          <input type="checkbox" checked={s.halfway} onChange={e => L.setHalfway(e.target.checked)} style={{ accentColor: ORANGE, width: 18, height: 18 }} />
        </label>
        <div style={{ font: `400 12px ${mono}`, color: '#9aa4b2', margin: '6px 2px 10px' }}>{s.halfway ? 'H → measure → H → measure' : 'H → H → measure'}</div>
        <div style={{ font: `500 11px ${mono}`, color: '#8b95a5', letterSpacing: '.1em' }}>PREDICT FIRST · HOW OFTEN DO WE GET 1?</div>
        <div style={{ display: 'flex', gap: 6, margin: '6px 0 2px', flexWrap: 'wrap' }}>{['Never', 'Half the time', 'Always'].map(x => chip(x, pQ[qk] === x, () => setPQ({ ...pQ, [qk]: x })))}</div>
        {verdict(pQ[qk], qTruth, runs >= 20)}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 10 }}>
          <button style={btn()} onClick={() => L.runQubit(1)}>RUN 1</button>
          <button style={btn()} onClick={() => L.runQubit(100)}>RUN 100</button>
        </div>
        <table style={{ width: '100%', marginTop: 12, borderCollapse: 'collapse', font: '500 13px Inter, sans-serif' }}>
          <thead><tr style={{ font: `500 10px ${mono}`, color: '#8b95a5', letterSpacing: '.1em', textAlign: 'left' }}><th /><th>0s</th><th>1s</th><th>COIN SAYS</th></tr></thead>
          <tbody>{(['A', 'B'] as const).map(m => (<tr key={m} style={{ opacity: qk === m ? 1 : 0.55 }}><td style={{ padding: '4px 0' }}>{m === 'A' ? 'Don’t peek' : 'Peek halfway'}</td><td style={{ color: BLUE, fontWeight: 700 }}>{s.tally[m][0]}</td><td style={{ color: ORANGE, fontWeight: 700 }}>{s.tally[m][1]}</td><td style={{ color: '#9aa4b2' }}>50/50</td></tr>))}</tbody>
        </table>
        <button style={{ ...btn(), marginTop: 8, width: '100%' }} onClick={() => L.resetQubit()}>RESET RESULTS</button>
      </>)}

      <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
        <button style={{ ...btn(), flex: 1 }} onClick={() => L.resetView()}>⟲ RESET VIEW</button>
        {onContinue && <button style={{ ...btn(true), flex: 1 }} onClick={onContinue}>NEXT →</button>}
      </div>
      {onContinue && <div style={{ font: '400 11px Inter, sans-serif', color: '#8b95a5', marginTop: 6 }}>Next: can you tell a truly random stream from a fake one?</div>}
    </div>
  );
}
