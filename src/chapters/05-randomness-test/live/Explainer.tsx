import { useState } from 'react';
import LiveFrame, { LfSection } from '../../../shell/LiveFrame';
import type { SourceKey } from './sources';

/**
 * Plain-language side guide for the checkpoint 5 live demo.
 * Sits on the right (the controls are on the left, the tutorial pop-up is bottom-left),
 * below the LIVE badge. It folds down to a small "What is this?" tab so it never blocks the scene.
 */
const NOW: Record<SourceKey, { name: string; text: string }> = {
  mystery: {
    name: 'The mystery stream',
    text: 'Secretly it is just 0, 1, 0, 1… over and over. Count its 0s and 1s and it looks perfectly fair, yet you can always guess the next bit. Try the guessing game at the bottom.',
  },
  prng: {
    name: 'A computer recipe (PRNG)',
    text: 'A fixed recipe stirs a starting number, the seed, into bits that look random. Anyone with the same seed gets the exact same bits. Tap “use the seed” under the game and you will never miss.',
  },
  quantum: {
    name: 'A quantum source (simulated)',
    text: 'A measured qubit has no recipe and no seed, so nobody can work out the next bit in advance. On this page your browser’s own random numbers stand in for the qubit.',
  },
};

const CONTROLS: [string, string][] = [
  ['Source', 'Which machine’s bits you are watching.'],
  ['Seed', 'PRNG only. The starting number. Type one and press replay: same number, same bits, every time.'],
  ['Sample size', 'How many recent bits the checks look at. A few bits jump around a lot; thousands settle down.'],
  ['Stream bits', 'Keep new bits flowing in, or pause them.'],
  ['Hide bit values', 'Covers the 0s and 1s on the tiles, so the guessing game is honest.'],
  ['Entropy', 'How evenly 0s and 1s are mixed. 1.000 is perfectly even. It ignores order, so 0101… scores a perfect 1.'],
  ['Histogram', 'The two bars. Asks: about as many 0s as 1s?'],
  ['Pair grid', 'The 2×2 squares. Counts what comes after what (0→0, 0→1, 1→0, 1→1). Fair bits light all four about equally.'],
  ['Interactive charts', 'Opens the same checks for two sources side by side.'],
  ['Call the next bit', 'Guess 0 or 1 (your keyboard works too). If you stay near 50% right, you cannot predict it.'],
];

export default function Explainer({ active, hidden }: { active: SourceKey; hidden?: boolean }) {
  const [open, setOpen] = useState(true);
  const [more, setMore] = useState(false);
  if (hidden) return null;
  const top = 'calc(11% + 48px)'; // just under the LIVE badge
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="lf-btn sm on pointer-events-auto absolute z-[4]" style={{ right: 12, top, flex: 'none' }} aria-label="Open the plain-English guide">
        ? What is this
      </button>
    );
  const now = NOW[active];
  return (
    <LiveFrame side="right" title={<>What am I looking at?</>} tag="Plain-English guide" label="Plain-English guide to this demo"
      style={{ right: 12, top, width: 272, maxHeight: 'calc(89% - 210px)' }}>
      <button onClick={() => setOpen(false)} className="absolute right-[26px] top-[18px] font-mono text-xs text-[#9aa4b2] hover:text-[#f0883e]" aria-label="Fold the guide away" title="Fold away">✕</button>
      <p className="mt-3 text-[13px] leading-snug text-[#cfd6e2]">
        A random-number machine spits out a long line of 0s and 1s. This lab asks one question: can quick checks tell a truly unpredictable line from one that only <i>looks</i> unpredictable?
      </p>
      <LfSection title="Right now">
        <div className="text-[13px] font-semibold text-white">{now.name}</div>
        <p className="mt-1 text-[12.5px] leading-snug text-[#b8c0cc]">{now.text}</p>
      </LfSection>
      <div className="lf-btns" style={{ marginTop: 12 }}>
        <button onClick={() => setMore(m => !m)} className={`lf-btn sm${more ? ' on' : ''}`} style={{ flex: 1 }} aria-expanded={more}>
          {more ? '▴ Hide the controls guide' : '▾ What does each control do?'}
        </button>
      </div>
      {more && <LfSection title="What each thing does">
        <dl className="space-y-1.5 text-[12.5px] leading-snug">
          {CONTROLS.map(([k, v]) => (
            <div key={k}><dt className="inline font-semibold text-[#ffb27a]">{k}: </dt><dd className="inline text-[#b8c0cc]">{v}</dd></div>
          ))}
        </dl>
      </LfSection>}
      <LfSection title="The point">
        <p className="text-[12.5px] leading-snug text-[#cfd6e2]">
          Passing the checks only means the bits look balanced. It can’t tell you whether someone could predict them. For that, you need to know where the bits came from.
        </p>
      </LfSection>
    </LiveFrame>
  );
}
