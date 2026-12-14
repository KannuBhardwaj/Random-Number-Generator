import { useEffect, useState } from 'react';
import type { CutsceneHandle, LiveState } from './engine';
import LiveFrame, { LfLog, LfRow, LfSection, LfToggle } from '../../../shell/LiveFrame';

const ORANGE = '#f0883e', BLUE = '#58a6ff';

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
  const chip = (label: string, sel: boolean, on: () => void) => <button key={label} onClick={on} className={`lf-btn sm${sel ? ' on' : ''}`}>{label}</button>;
  const verdict = (pred: Pred, truth: string, enough: boolean) => pred && enough ? <div style={{ font: '700 13px var(--hud)', letterSpacing: '.05em', color: pred === truth ? '#7ee2a8' : ORANGE, marginTop: 6 }}>{pred === truth ? `✓ You called it: ${truth.toLowerCase()}.` : `Not quite: it's ${truth.toLowerCase()}.`}</div> : null;

  return (
    <LiveFrame side="left" title={<>Checkpoint 04 // Which-path lab</>} tag={<><span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: 4, background: '#c0281f', marginRight: 6, verticalAlign: 1 }} />Live demo · simulation</>}
      label="Double slit controls" style={{ left: 22, top: 30, width: 330, maxHeight: 'calc(100% - 120px)', opacity: shown ? 1 : 0, transition: 'opacity .8s' }}>
      <div className="lf-grid2" style={{ marginTop: 12 }}>
        <button className={`lf-btn${s.mode === 'slit' ? ' on' : ''}`} onClick={() => L.setMode('slit')}>DOUBLE SLIT</button>
        <button className={`lf-btn${s.mode === 'qubit' ? ' on' : ''}`} onClick={() => L.setMode('qubit')}>QUBIT</button>
      </div>

      {s.mode === 'slit' ? (<>
        <LfSection title="Detector">
          <LfToggle label="PEEK AT THE SLITS" checked={s.peek} onChange={v => L.setPeek(v)} hint={s.peek ? 'The detector records which slit each photon used.' : 'Nothing records the path.'} />
        </LfSection>
        <LfSection title="Predict first · what builds up?">
          <div className="lf-btns">{['Stripes', 'Smear'].map(x => chip(x, pSlit[key] === x, () => setPSlit({ ...pSlit, [key]: x })))}</div>
          {verdict(pSlit[key], slitTruth, s.count >= 400)}
        </LfSection>
        <button className="lf-primary" onClick={() => L.fire(100)}>FIRE 100</button>
        <div className="lf-grid2">
          <button className="lf-btn" onClick={() => L.fire(1)}>FIRE 1</button>
          <button className={`lf-btn${s.streaming ? ' on' : ''}`} onClick={() => L.setStreaming(!s.streaming)}>{s.streaming ? 'STOP STREAM' : 'STREAM'}</button>
        </div>
        <div className="lf-btns"><button className="lf-btn" onClick={() => L.clear()}>CLEAR</button></div>
        <LfToggle label="Predicted pattern" checked={s.showCurve} onChange={v => L.setCurve(v)} hint="Shows the expected pattern as a white line." />
        <LfRow label="Photons on screen" value={s.count.toLocaleString('en-US')} />
        <LfLog title="Lab log">Each dot lands at random. The pattern only shows up after hundreds.</LfLog>
      </>) : (<>
        <LfSection title="Circuit">
          <LfToggle label="MEASURE HALFWAY" checked={s.halfway} onChange={v => L.setHalfway(v)} hint={<span style={{ font: '600 13px var(--hud)', letterSpacing: '.08em' }}>{s.halfway ? 'H → measure → H → measure' : 'H → H → measure'}</span>} />
        </LfSection>
        <LfSection title="Predict first · how often 1?">
          <div className="lf-btns">{['Never', 'Half the time', 'Always'].map(x => chip(x, pQ[qk] === x, () => setPQ({ ...pQ, [qk]: x })))}</div>
          {verdict(pQ[qk], qTruth, runs >= 20)}
        </LfSection>
        <button className="lf-primary" onClick={() => L.runQubit(100)}>RUN 100</button>
        <div className="lf-grid2">
          <button className="lf-btn" onClick={() => L.runQubit(1)}>RUN 1</button>
          <button className="lf-btn" onClick={() => L.resetQubit()}>RESET RESULTS</button>
        </div>
        <LfSection title="Results">
          <table style={{ width: '100%', borderCollapse: 'collapse', font: '600 14px var(--hud)', letterSpacing: '.04em' }}>
            <thead><tr style={{ font: '700 11px var(--hud)', color: '#8b95a5', letterSpacing: '.1em', textAlign: 'left' }}><th /><th>0s</th><th>1s</th><th>COIN SAYS</th></tr></thead>
            <tbody>{(['A', 'B'] as const).map(m => (<tr key={m} style={{ opacity: qk === m ? 1 : 0.55 }}><td style={{ padding: '4px 0', textTransform: 'uppercase' }}>{m === 'A' ? 'Don’t peek' : 'Peek halfway'}</td><td style={{ color: BLUE, fontWeight: 700, fontSize: 17 }}>{s.tally[m][0]}</td><td style={{ color: ORANGE, fontWeight: 700, fontSize: 17 }}>{s.tally[m][1]}</td><td style={{ color: '#9aa4b2' }}>50/50</td></tr>))}</tbody>
          </table>
        </LfSection>
        <LfLog title="Lab log">A coin flipped at each step would give 50/50 either way. Compare the two rows.</LfLog>
      </>)}

      <div className="lf-btns" style={{ marginTop: 12 }}>
        <button className="lf-btn" onClick={() => L.resetView()}>⟲ RESET VIEW</button>
        {onContinue && <button className="lf-btn on" onClick={onContinue}>NEXT →</button>}
      </div>
      {onContinue && <div className="lf-hint">Next: can you tell a truly random stream from a fake one?</div>}
    </LiveFrame>
  );
}
