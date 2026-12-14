import { lazy, Suspense, useEffect, useState } from 'react';
import { CHAPTERS, store } from './store';
import { navigate } from './router';
import Tutorial from '../tutorial/Tutorial';
import { CHAPTER_STEPS } from '../tutorial/scripts';
import Menu from './Menu';
import SkipToLive from './SkipToLive';

const C = {
  1: lazy(() => import('../chapters/01-galton/Chapter01')),
  2: lazy(() => import('../chapters/02-entropy/index')),
  3: lazy(() => import('../chapters/03-beam-splitter/Chapter03')),
  4: lazy(() => import('../chapters/04-double-slit/index')),
  5: lazy(() => import('../chapters/05-randomness-test/index')),
  6: lazy(() => import('../chapters/06-sandbox/index')),
} as Record<number, React.LazyExoticComponent<React.ComponentType<{ onComplete?: () => void }>>>;

export default function ChapterPage({ n }: { n: number }) {
  const Chapter = C[n];
  const ch = CHAPTERS[n - 1];
  const story = sessionStorage.getItem('btb.mode') === 'story';
  const [chrome, setChrome] = useState(false);
  useEffect(() => { store.visit(n); }, [n]);
  const next = () => (n < 6 ? navigate(`/cp/${n + 1}`) : navigate('/custom'));
  // checkpoint 6 calls onComplete at its handoff (not a "next" button), so it doesn't navigate
  const onComplete = n === 6 ? undefined : next;
  if (!Chapter) return null;
  return (
    <div className="fixed inset-0 bg-[#0b0d12]">
      <div id="chapter-host" className="absolute inset-0 grid place-items-center overflow-hidden">
        <Suspense fallback={<Loading n={n} title={ch.title} />}>
          <div style={{ position: 'absolute', inset: 0 }}><Chapter onComplete={onComplete} /></div>
        </Suspense>
      </div>

      {/* shell chrome: a thin pull-down tab at the very top edge (outside every chapter's panels) */}
      <div className="fixed left-1/2 top-0 z-[55] flex -translate-x-1/2 flex-col items-center" data-shell-rail>
        {chrome && (
          <div className="hud-panel flex items-center gap-1.5 px-4 py-2" style={{ clipPath: 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 14px 100%)' }}>
            <button className="hud-btn !px-2.5 !py-1.5 !text-[13px]" onClick={() => navigate(story ? '/' : '/custom')} title="Back to the portals">⌂ Portals</button>
            {CHAPTERS.map(c => (
              <button key={c.n} onClick={() => navigate(`/cp/${c.n}`)} title={`${c.n}. ${c.title}`}
                className="hud-btn !px-2.5 !py-1.5 !text-[13px]" style={c.n === n ? { background: '#fff', color: '#0b0d12' } : undefined}>{String(c.n).padStart(2, '0')}</button>
            ))}
            {n < 6 && <button className="hud-btn !px-2.5 !py-1.5 !text-[13px]" onClick={next} title="Next checkpoint">Next ▸</button>}
            <Menu />
          </div>
        )}
        <button onClick={() => setChrome(c => !c)} aria-label="Checkpoints menu" aria-expanded={chrome}
          style={{ height: 16, padding: '0 18px', font: '700 10px/16px var(--hud)', letterSpacing: '.2em', color: '#fff', background: 'rgba(14,16,21,.75)', border: '1px solid rgba(255,255,255,.35)', borderTop: 0,
            clipPath: 'polygon(0 0, 100% 0, calc(100% - 8px) 100%, 8px 100%)', cursor: 'pointer', textShadow: '0 0 6px rgba(255,255,255,.6)' }}>
          {chrome ? '▴ HIDE' : `▾ CHECKPOINT ${String(n).padStart(2, '0')} / 06`}
        </button>
      </div>
      <SkipToLive key={'s' + n} n={n} />
      <Tutorial key={n} id={`cp${n}`} steps={CHAPTER_STEPS[n]} />
    </div>
  );
}

function Loading({ n, title }: { n: number; title: string }) {
  return (
    <div className="grid h-full w-full place-items-center" style={{ background: 'radial-gradient(800px 500px at 50% 50%, #141a24, #07090d)' }}>
      <div className="text-center">
        <div className="hud-label">Checkpoint {String(n).padStart(2, '0')} // loading the scene</div>
        <div className="hud-title mt-2">{title}</div>
        <div className="mx-auto mt-5 h-[2px] w-56 overflow-hidden bg-white/15"><div className="h-full w-1/3 bg-white" style={{ animation: 'load 1.1s ease-in-out infinite' }} /></div>
        <style>{'@keyframes load { from { transform: translateX(-100%) } to { transform: translateX(300%) } }'}</style>
      </div>
    </div>
  );
}
