import { useEffect, useState } from 'react';
import type { GaltonDemo, DemoState } from './GaltonDemo';
import { parseSeed } from './galton';
import './demo.css';
import LiveFrame, { LfLog, LfRange, LfRow, LfSection } from '../../../shell/LiveFrame';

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
    <LiveFrame className="gd-panel" side="right" title={<>Checkpoint 01 // Seed control</>} tag="Your turn · live"
      style={{ opacity: fade, pointerEvents: active ? 'auto' : 'none' }} onPointerDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()} label="Galton board controls">
      <LfSection title="Seed & board">
        <LfRow label="Seed" htmlFor="gd-seed">
          <input id="gd-seed" className={'lf-input' + (bad ? ' bad' : '')} inputMode="numeric" value={seedText} disabled={dis}
            onChange={e => setSeedText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') applySeed(); e.stopPropagation(); }} onBlur={() => applySeed()} aria-invalid={bad} />
          <button className="lf-btn sm" disabled={dis} onClick={dice} title="Pick a new seed" aria-label="Pick a random seed">🎲</button>
        </LfRow>
        {bad && <div className="gd-err">Use a whole number from 0 to 18446744073709551615.</div>}
        <LfRow label="Rows" value={rows} htmlFor="gd-rows">
          <LfRange id="gd-rows" min={1} max={12} value={rows} disabled={dis || st?.busy} onChange={e => demo.setRows(+e.target.value)} />
        </LfRow>
      </LfSection>

      <button className="lf-primary" disabled={dis || st?.busy} onClick={() => demo.drop()}>Drop</button>
      <div className="lf-caption">[ the seed already knows where it lands ]</div>
      <div className="lf-grid2">
        <button className={'lf-btn' + (st?.pathOn ? ' on' : '')} disabled={dis} aria-pressed={!!st?.pathOn} onClick={() => demo.showPath()}
          title="Stays on: every next ball's path is drawn before it drops">{st?.pathOn ? 'Show path: ON' : 'Show path: OFF'}</button>
        <button className="lf-btn" disabled={dis || st?.busy} onClick={() => demo.dropMany(500)}>Drop 500</button>
      </div>
      <div className="lf-btns"><button className="lf-btn" disabled={dis} onClick={() => demo.replay()}>↺ Replay seed</button></div>

      <LfSection title="Guess first · which bin?">
        <div className="lf-btns">
          {Array.from({ length: rows + 1 }, (_, k) => (
            <button key={k} disabled={dis} className={'lf-btn sm gd-chip' + (st?.guess === k ? ' on' : '') + (st?.predictedBin === k ? ' pred' : '')} onClick={() => demo.setGuess(st?.guess === k ? null : k)}>{k}</button>
          ))}
        </div>
      </LfSection>

      <LfSection title="Score">
        <div className="lf-stats">
          <div><b>{st?.seedPred.hits ?? 0} / {st?.seedPred.total ?? 0}</b><span>seed predictions correct</span></div>
          <div><b>{st?.guesses.hits ?? 0} / {st?.guesses.total ?? 0}</b><span>your guesses correct</span></div>
          <div><b>{st?.total ?? 0}</b><span>balls dropped</span></div>
        </div>
      </LfSection>

      <LfLog title="Board log">{st?.message || 'Turn on Show path to see where each next ball will land, then Drop.'}</LfLog>
      {onContinue && <button className="lf-next" disabled={dis} onClick={onContinue}>Next: a puff of perfume has no seed. Or… does it? →</button>}
    </LiveFrame>
  );
}
