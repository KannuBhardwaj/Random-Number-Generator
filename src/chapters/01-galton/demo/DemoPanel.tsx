import { useEffect, useState } from 'react';
import type { GaltonDemo, DemoState } from './GaltonDemo';
import { parseSeed } from './galton';
import './demo.css';

type Props = { demo: GaltonDemo; active: boolean; fade: number; onContinue?: () => void };

export default function DemoPanel({ demo, active, fade, onContinue }: Props) {
  const [st, setSt] = useState<DemoState | null>(null);
  const [seedText, setSeedText] = useState('2026');
  const [bad, setBad] = useState(false);
  useEffect(() => { demo.onChange = s => { setSt(s); }; return () => { demo.onChange = () => {}; }; }, [demo]);
  useEffect(() => { if (st && st.seed !== seedText && !bad) setSeedText(st.seed); /* keep box in sync after replay */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st?.seed]);
  const rows = st?.rows ?? 10, dis = !active;
  const applySeed = (t = seedText) => { const v = parseSeed(t); setBad(v === null); if (v !== null) demo.setSeed(v); };
  const dice = () => { const v = String(Math.floor(Math.random() * 1_000_000)); setSeedText(v); applySeed(v); };

  return (
    <div className="gd-panel" style={{ opacity: fade, pointerEvents: active ? 'auto' : 'none' }} onPointerDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()}>
      <div className="gd-k">YOUR TURN · LIVE</div>
      <div className="gd-h">Catch it out.</div>

      <label className="gd-f" htmlFor="gd-seed">SEED</label>
      <div className="gd-row">
        <input id="gd-seed" className={'gd-in' + (bad ? ' bad' : '')} inputMode="numeric" value={seedText} disabled={dis}
          onChange={e => setSeedText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') applySeed(); e.stopPropagation(); }} onBlur={() => applySeed()} aria-invalid={bad} />
        <button className="gd-b sm" disabled={dis} onClick={dice} title="Pick a new seed">🎲</button>
      </div>
      {bad && <div className="gd-err">Use a whole number from 0 to 18446744073709551615.</div>}

      <label className="gd-f" htmlFor="gd-rows">ROWS · {rows}</label>
      <input id="gd-rows" type="range" min={1} max={12} value={rows} disabled={dis || st?.busy} onChange={e => demo.setRows(+e.target.value)} className="gd-range" />

      <div className="gd-row">
        <button className="gd-b" disabled={dis || st?.busy} onClick={() => demo.showPath()}>Show path</button>
        <button className="gd-b p" disabled={dis || st?.busy} onClick={() => demo.drop()}>Drop</button>
      </div>
      <div className="gd-row">
        <button className="gd-b" disabled={dis || st?.busy} onClick={() => demo.dropMany(500)}>Drop 500</button>
        <button className="gd-b" disabled={dis} onClick={() => demo.replay()}>↺ Replay seed</button>
      </div>

      <div className="gd-f">GUESS FIRST (OPTIONAL) · WHICH BIN?</div>
      <div className="gd-chips">
        {Array.from({ length: rows + 1 }, (_, k) => (
          <button key={k} disabled={dis} className={'gd-chip' + (st?.guess === k ? ' on' : '') + (st?.predictedBin === k ? ' pred' : '')} onClick={() => demo.setGuess(st?.guess === k ? null : k)}>{k}</button>
        ))}
      </div>

      <div className="gd-stats">
        <div><b>{st?.seedPred.hits ?? 0} / {st?.seedPred.total ?? 0}</b><span>seed predictions correct</span></div>
        <div><b>{st?.guesses.hits ?? 0} / {st?.guesses.total ?? 0}</b><span>your guesses correct</span></div>
        <div><b>{st?.total ?? 0}</b><span>balls dropped</span></div>
      </div>
      <div className="gd-msg" aria-live="polite">{st?.message || 'Press Show path to see where the next ball will land, then Drop.'}</div>
      {onContinue && <button className="gd-next" disabled={dis} onClick={onContinue}>Next: a puff of perfume has no seed. Or… does it? →</button>}
    </div>
  );
}
