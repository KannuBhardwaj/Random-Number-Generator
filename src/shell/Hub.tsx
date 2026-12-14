import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { createHub, type Hub as HubApi } from './hubScene';
import { CHAPTERS, store } from './store';
import { navigate } from './router';
import { chime, whoosh } from './sfx';
import Tutorial from '../tutorial/Tutorial';
import { HUB_STEPS } from '../tutorial/scripts';
import Menu from './Menu';

export default function Hub({ startView }: { startView: 'doors' | 'custom' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hubRef = useRef<HubApi | null>(null);
  const hsRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [view, setView] = useState<'doors' | 'custom'>(startView);
  const [flying, setFlying] = useState(false);
  const [flash, setFlash] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const visited = store.get().visited;

  useEffect(() => {
    const hub = createHub(canvasRef.current!, { visited }); hubRef.current = hub;
    if (startView === 'custom') { (hub as any).__jump = true; hub.goCustom(() => setView('custom')); }
    hub.onFrame = () => {
      for (const a of hub.anchors) {
        const el = hsRefs.current[a.id]; if (!el) continue;
        const p = hub.view === a.view ? hub.project(a) : null;
        if (!p) { el.style.transform = 'translate(-9999px,-9999px)'; continue; }
        const r = Math.max(28, p.r), ry = Math.max(28, p.ry); el.style.width = `${r * 2}px`; el.style.height = `${ry * 2}px`;
        el.style.transform = `translate(${p.x - r}px, ${p.y - ry}px)`;
      }
    };
    return () => hub.dispose();
  }, []); // eslint-disable-line

  const enter = (id: string) => {
    const hub = hubRef.current; if (!hub || flying) return;
    setFlying(true); whoosh();
    if (id === 'custom') { hub.goCustom(() => { setView('custom'); setFlying(false); history.replaceState(null, '', '#/custom'); }); return; }
    if (id === 'doors') { hub.goDoors(() => { setView('doors'); setFlying(false); history.replaceState(null, '', '#/'); }); return; }
    hub.enter(id, () => {
      setFlash(true);
      const n = id === 'story' ? (CHAPTERS.find(c => !visited.includes(c.n))?.n ?? 1) : +id.slice(2);
      sessionStorage.setItem('btb.mode', id === 'story' ? 'story' : 'custom');
      setTimeout(() => navigate(`/cp/${n}`), 220);
    });
  };
  const hov = (id: string | null) => { setHover(id); hubRef.current?.setHover(id); if (id) chime(id === 'story' ? 1.5 : 1); };

  // neon text: white-hot core, coloured halo (matches the portal it sits under)
  const neon = (c: string, strong = 1) => ({ color: '#fff', textShadow: `0 0 2px #fff, 0 0 6px ${c}, 0 0 ${14 * strong}px ${c}, 0 0 ${28 * strong}px ${c}cc, 0 0 ${48 * strong}px ${c}88`, WebkitTextStroke: `0.5px ${c}` });
  const hs = (id: string, label: React.ReactNode, sub: string | undefined, color: string, opts: { below?: string; big?: 'label' | 'sub' } = {}) => {
    const on = hover === id, below = opts.below ?? '14px';
    return (
      <button key={id} data-hs={id} ref={el => { hsRefs.current[id] = el; }} className="hotspot" aria-label={typeof label === 'string' ? `${label}${sub ? ` — ${sub}` : ''}` : id}
        onClick={() => enter(id)} onPointerEnter={() => hov(id)} onPointerLeave={() => hov(null)} onFocus={() => hov(id)} onBlur={() => hov(null)}>
        <span className="hs-label" style={{ top: `calc(100% + ${below})`, width: opts.big === 'sub' ? 'max(108%, 120px)' : 'max(130%, 120px)', whiteSpace: 'normal', transition: 'transform .25s, opacity .3s', transform: `translateX(-50%) scale(${on ? 1.08 : 1})` }}>
          {opts.big === 'sub' ? (<>
            <span style={{ display: 'block', font: '700 18px/1 var(--hud)', letterSpacing: '.3em', color, textShadow: `0 0 10px ${color}aa`, marginBottom: 6 }}>{label}</span>
            <span style={{ display: 'block', font: '700 clamp(17px, 1.75vw, 26px)/1.05 var(--hud)', letterSpacing: '.06em', textTransform: 'uppercase', ...neon(color, on ? 1.4 : 1) }}>{sub}</span>
          </>) : (<>
            <span style={{ display: 'block', font: '700 clamp(24px, 2.4vw, 34px)/1 var(--hud)', letterSpacing: '.14em', ...neon(color, on ? 1.4 : 1) }}>{label}</span>
            {sub && <span style={{ display: 'block', marginTop: 8, font: '600 14px/1.25 var(--hud)', letterSpacing: '.1em', textTransform: 'uppercase', color, textShadow: `0 0 8px ${color}99`, opacity: on ? 1 : .85 }}>{sub}</span>}
          </>)}
        </span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-0 overflow-hidden" style={{ pointerEvents: flying ? 'none' : 'auto' }}>
        {hs('story', 'STORY', 'All six, in order', '#4f9bff', { below: '16% + 10px' })}
        {hs('custom', 'CUSTOM', 'Pick any checkpoint', '#ff8a3d', { below: '16% + 10px' })}
        {CHAPTERS.map(c => hs(`cp${c.n}`, String(c.n).padStart(2, '0'), c.title, visited.includes(c.n) ? '#3ff0a0' : '#ff8a3d', { big: 'sub', below: '18px' }))}
      </div>

      {/* HUD */}
      <div className="pointer-events-none absolute left-6 top-5">
        <div className="hud-title" style={{ fontSize: 22 }}>Before the Bit</div>
        <div className="hud-label mt-1">{view === 'doors' ? 'Hub // choose a door' : 'Custom // choose a checkpoint'}</div>
      </div>
      <div className="absolute right-5 top-5 flex gap-2">
        {view === 'custom' && <button className="hud-btn" onClick={() => enter('doors')} disabled={flying}>◂ Doors</button>}
        <Menu />
      </div>

      <AnimatePresence>
        {view === 'custom' && hover?.startsWith('cp') && (() => {
          const c = CHAPTERS[+hover.slice(2) - 1];
          return (
            <motion.div key={hover} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="hud-panel pointer-events-none absolute bottom-6 left-1/2 w-[min(520px,90vw)] -translate-x-1/2 px-6 py-4">
              <div className="hud-label">Checkpoint {String(c.n).padStart(2, '0')} // {c.sub}</div>
              <div className="hud-title mt-1" style={{ fontSize: 24 }}>{c.title}</div>
              <div style={{ font: '500 16px/1.35 var(--hud)', color: 'var(--ink-dim)', marginTop: 6 }}>{c.blurb}</div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* fly-through flash */}
      <div className="pointer-events-none fixed inset-0" style={{ background: 'radial-gradient(circle, #fff 0%, #ffd9b8 40%, #0b0d12 100%)', opacity: flash ? 1 : 0, transition: 'opacity .2s' }} />

      {startView === 'doors' && <Tutorial id="hub" steps={HUB_STEPS} />}
    </div>
  );
}
