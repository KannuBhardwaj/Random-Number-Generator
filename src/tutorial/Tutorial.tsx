// Gentle tips.
// A step waits (invisibly) until its target exists on screen, then a small pop-up appears bottom-left
// and a soft outline + small arrow mark the target. Nothing is blocked: the player can ignore the tip,
// press Next to skip it, ✕ / Esc to hide this checkpoint's tips, or "No tips, thanks" to turn them off everywhere.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { store } from '../shell/store';

export type StepKind = 'click' | 'drag' | 'zoom' | 'pan' | 'info';
export type Step = {
  kind: StepKind;
  /** returns the element to press (click), the area to drag in (drag/zoom/pan), or something to point at (info) */
  target: () => Element | null;
  title: string;
  text?: string;
  /** skip this step entirely if true when it becomes current */
  skipIf?: () => boolean;
  /** once the target exists, wait this long before blocking (lets fade-ins finish) */
  delay?: number;
  /** id of a flag that, once set, skips this step in every tutorial (e.g. camera lessons once learned) */
  once?: string;
  /** give up on this step if its target hasn't appeared after this many ms */
  timeout?: number;
};

// ---------- helpers for finding chapter buttons without touching chapter code ----------
const visible = (el: Element) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el as HTMLElement);
  return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && +cs.opacity > 0.05 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
export const $ = (css: string, scope: ParentNode = document) => [...scope.querySelectorAll(css)].find(visible) ?? null;
export const byText = (re: RegExp, css = 'button, [role=button], label', scope: ParentNode = document) =>
  [...scope.querySelectorAll(css)].find(el => re.test((el.textContent || '').trim()) && visible(el) && !(el as HTMLButtonElement).disabled) ?? null;
export const biggestCanvas = (scope: ParentNode = document) =>
  [...scope.querySelectorAll('canvas')].filter(visible).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] ?? null;

type Rect = { x: number; y: number; w: number; h: number };

export default function Tutorial({ id, steps, onDone }: { id: string; steps: Step[]; onDone?: () => void }) {
  const [i, setI] = useState(() => (store.tutDone(id) || store.tutDone('off') ? steps.length : 0));
  const [el, setEl] = useState<Element | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [progress, setProgress] = useState(0);
  const [nonce, setNonce] = useState(0);
  const uiRef = useRef<HTMLDivElement>(null);
  const step = steps[i];
  (window as any).__tut = { id, i, title: step?.title, kind: step?.kind, active: !!el, n: steps.length };

  const next = () => advance(i);
  // advance from step `from` (ignored if we already moved on); safe to call after unmount of the target
  const advance = (from: number) => { const s = steps[from]; if (s?.once) store.setTut(s.once); setEl(null); setRect(null); setProgress(0); setI(k => (k === from ? k + 1 : k)); };
  const finish = () => { store.setTut(id); setI(steps.length); setEl(null); onDone?.(); };
  useEffect(() => { if (i >= steps.length && !store.tutDone(id)) { store.setTut(id); onDone?.(); } }, [i]); // eslint-disable-line

  // 1) wait for the target
  useEffect(() => {
    if (!step) return; let alive = true; let seenAt = 0;
    if ((step.once && store.tutDone(step.once)) || step.skipIf?.()) { next(); return; }
    const began = performance.now();
    const poll = setInterval(() => {
      if (!alive) return; const t = step.target();
      if (!t) { seenAt = 0; if (step.timeout && performance.now() - began > step.timeout) { clearInterval(poll); next(); } return; }
      if (!seenAt) seenAt = performance.now();
      if (performance.now() - seenAt >= (step.delay ?? 250)) { setEl(t); clearInterval(poll); }
    }, 150);
    return () => { alive = false; clearInterval(poll); };
  }, [i, nonce]); // eslint-disable-line

  // 2) track the target's rect every frame; if it disappears, go back to waiting
  useLayoutEffect(() => {
    if (!el) return; let raf = 0;
    const tick = () => {
      if (!el.isConnected || !visible(el)) {
        const again = step?.target(); if (again && again !== el) { setEl(again); return; }
        if (!again) { setEl(null); setRect(null); setNonce(n => n + 1); return; }
      }
      const r = el.getBoundingClientRect(); setRect(p => (p && p.x === r.x && p.y === r.y && p.w === r.width && p.h === r.height ? p : { x: r.x, y: r.y, w: r.width, h: r.height }));
      raf = requestAnimationFrame(tick);
    };
    tick(); return () => cancelAnimationFrame(raf);
  }, [el]); // eslint-disable-line


  // 3) detect completion (nothing is blocked)
  useEffect(() => {
    if (!el || !step) return;
    const areaStep = step.kind === 'drag' || step.kind === 'zoom' || step.kind === 'pan';
    const INTERACTIVE = 'button, input, select, textarea, a, label, [role=button], [role=tab], [role=slider]';
    const hits = (t: EventTarget | null) => t instanceof Element && el.contains(t) && (!areaStep || !t.closest(INTERACTIVE));
    let acc = 0, last: { x: number; y: number } | null = null; let doneTimer = 0;
    const cur = i; const complete = () => { if (doneTimer) return; doneTimer = window.setTimeout(() => advance(cur), step.kind === 'click' ? 60 : 500); };
    const onClick = (e: Event) => { if (step.kind === 'click' && hits(e.target)) complete(); };
    const onDown = (e: PointerEvent) => { if (hits(e.target)) last = { x: e.clientX, y: e.clientY }; };
    const onUp = () => { last = null; };
    const touches = new Map<number, { x: number; y: number }>();
    const onMove = (e: PointerEvent) => {
      if (!last) return;
      const d = Math.hypot(e.clientX - last.x, e.clientY - last.y); last = { x: e.clientX, y: e.clientY };
      const isPan = (e.buttons & 2) || (e.buttons & 4) || e.shiftKey || e.ctrlKey || e.metaKey || touches.size >= 2;
      if (step.kind === 'drag' && (e.buttons & 1) && !isPan) acc += d;
      if (step.kind === 'pan' && isPan) acc += d;
      if (step.kind === 'zoom' && touches.size >= 2) acc += d;
      const need = step.kind === 'zoom' ? 160 : 220; setProgress(Math.min(1, acc / need)); if (acc >= need) complete();
    };
    const onWheel = (e: WheelEvent) => { if (step.kind === 'zoom' && hits(e.target)) { acc += Math.min(60, Math.abs(e.deltaY)); setProgress(Math.min(1, acc / 240)); if (acc >= 240) complete(); } };
    const tDown = (e: PointerEvent) => { if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
    const tUp = (e: PointerEvent) => touches.delete(e.pointerId);
    addEventListener('click', onClick, true); addEventListener('pointerdown', onDown, true); addEventListener('pointerdown', tDown, true);
    addEventListener('pointerup', onUp, true); addEventListener('pointerup', tUp, true); addEventListener('pointercancel', tUp, true);
    addEventListener('pointermove', onMove, true); addEventListener('wheel', onWheel, true);
    return () => {
      removeEventListener('click', onClick, true); removeEventListener('pointerdown', onDown, true); removeEventListener('pointerdown', tDown, true);
      removeEventListener('pointerup', onUp, true); removeEventListener('pointerup', tUp, true); removeEventListener('pointercancel', tUp, true);
      removeEventListener('pointermove', onMove, true); removeEventListener('wheel', onWheel, true); /* let a pending advance fire */
    };
  }, [el, i]); // eslint-disable-line

  if (!step || !el || !rect) return null;
  const area = step.kind === 'drag' || step.kind === 'zoom' || step.kind === 'pan';
  return <Overlay uiRef={uiRef} step={step} rect={rect} area={area} idx={i} total={steps.length} progress={progress}
    onNext={step.kind === 'info' ? next : undefined} onSkipStep={step.kind !== 'info' ? next : undefined} onSkipAll={finish} />;
}

function Overlay({ uiRef, step, rect, area, idx, total, progress, onNext, onSkipStep, onSkipAll }: {
  uiRef: React.RefObject<HTMLDivElement>; step: Step; rect: Rect; area: boolean; idx: number; total: number; progress: number;
  onNext?: () => void; onSkipStep?: () => void; onSkipAll: () => void;
}) {
  const W = innerWidth, H = innerHeight, pad = 8;
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  const room = { left: rect.x, right: W - (rect.x + rect.w), top: rect.y, bottom: H - (rect.y + rect.h) };
  const side = (Object.entries(room).sort((a, b) => b[1] - a[1])[0][0]) as keyof typeof room;
  const ang = { left: 0, right: 180, top: 90, bottom: -90 }[side];
  const tip = { left: { x: rect.x - pad - 4, y: cy }, right: { x: rect.x + rect.w + pad + 4, y: cy }, top: { x: cx, y: rect.y - pad - 4 }, bottom: { x: cx, y: rect.y + rect.h + pad + 4 } }[side];
  const small = W < 640;
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onSkipAll(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onSkipAll]);
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 10000, pointerEvents: 'none' }}>
      {/* soft outline + small arrow on the thing to press (nothing is blocked) */}
      {!area && <>
        <div style={{ position: 'absolute', left: rect.x - pad, top: rect.y - pad, width: rect.w + pad * 2, height: rect.h + pad * 2, borderRadius: 10,
          border: '1.5px solid rgba(255,255,255,.7)', boxShadow: '0 0 8px rgba(255,255,255,.45), 0 0 18px rgba(160,200,255,.3)', opacity: .85, animation: 'tut-pulse 1.6s ease-in-out infinite' }} />
        <div style={{ position: 'absolute', left: tip.x, top: tip.y, transform: `rotate(${ang}deg) scale(.8)`, transformOrigin: '0 0', opacity: .85 }}>
          <div style={{ animation: 'tut-arrow .9s cubic-bezier(.45,0,.55,1) infinite alternate' }}>
            <svg width="56" height="28" viewBox="0 0 56 28" style={{ position: 'absolute', left: -56, top: -14, overflow: 'visible', filter: 'drop-shadow(0 0 3px #fff) drop-shadow(0 0 9px rgba(170,205,255,.9))' }}>
              <path d="M3 14 H40" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M32 4 L52 14 L32 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </>}

      {/* the pop-up: small, bottom-left, see-through, always dismissible */}
      <div ref={uiRef} role="status" aria-live="polite" style={{ position: 'absolute', left: small ? 12 : 20, right: small ? 12 : 'auto', bottom: small ? 150 : 140, width: small ? 'auto' : 280,
        padding: '12px 14px 10px', pointerEvents: 'auto', background: 'rgba(8,10,14,.28)', border: '1px solid rgba(255,255,255,.28)', backdropFilter: 'blur(3px)',
        clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)', animation: 'tut-in .35s ease-out' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span className="neon-dim" style={{ fontSize: 11, opacity: .8 }}>Tip {idx + 1}/{total}</span>
          <button className="neon-dim" onClick={onSkipAll} aria-label="Hide tips" title="Hide tips for this checkpoint (Esc)" style={{ background: 'transparent', border: 0, fontSize: 15, cursor: 'pointer', padding: '0 2px', lineHeight: 1 }}>✕</button>
        </div>
        <div className="neon" style={{ fontSize: 20, lineHeight: 1.1, textTransform: 'uppercase', marginTop: 4 }}>{step.title}</div>
        {step.text && <div className="neon-dim" style={{ fontSize: 14, marginTop: 5, textTransform: 'none', letterSpacing: '.02em', lineHeight: 1.3 }}>{step.text}</div>}
        {area && <Gesture kind={step.kind} progress={progress} />}
        <div style={{ marginTop: 8, display: 'flex', gap: 14, alignItems: 'center' }}>
          {(onNext || onSkipStep) && <button className="neon" onClick={onNext ?? onSkipStep} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,.8)', padding: '4px 10px', fontSize: 13, cursor: 'pointer' }}>{onNext ? 'GOT IT ▸' : 'NEXT ▸'}</button>}
          <button className="neon-dim" onClick={() => { store.setTut('off'); onSkipAll(); }} title="Turn tips off everywhere (Menu → Replay tutorials turns them back on)" style={{ background: 'transparent', border: 0, fontSize: 11, cursor: 'pointer', opacity: .6 }}>No tips, thanks</button>
        </div>
      </div>
      <style>{`@keyframes tut-arrow { from { transform: translateX(-16px) } to { transform: translateX(0) } }
        @keyframes tut-in { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
        @keyframes tut-hand { 0% { transform: translate(-6px,0) } 50% { transform: translate(6px,0) } 100% { transform: translate(-6px,0) } }
        @keyframes tut-zoom { 0%,100% { transform: scale(.85) } 50% { transform: scale(1.15) } }
        @keyframes tut-pan { 0% { transform: translate(-5px,-3px) } 50% { transform: translate(5px,3px) } 100% { transform: translate(-5px,-3px) } }`}</style>
    </div>
  );
}

function Gesture({ kind, progress }: { kind: StepKind; progress: number }) {
  const anim = kind === 'drag' ? 'tut-hand 2.2s ease-in-out infinite' : kind === 'zoom' ? 'tut-zoom 1.6s ease-in-out infinite' : 'tut-pan 2.4s ease-in-out infinite';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
      <div style={{ width: 28, height: 28, flex: 'none', display: 'grid', placeItems: 'center', filter: 'drop-shadow(0 0 3px #fff)' }}>
        <div style={{ animation: anim }}>
          {kind === 'zoom' ? (
            <svg width="22" height="22" viewBox="0 0 90 90"><circle cx="38" cy="38" r="24" fill="none" stroke="#fff" strokeWidth="7" /><path d="M56 56 L80 80" stroke="#fff" strokeWidth="9" strokeLinecap="round" /><path d="M28 38 H48 M38 28 V48" stroke="#fff" strokeWidth="7" strokeLinecap="round" /></svg>
          ) : (
            <svg width="20" height="24" viewBox="0 0 80 96"><path d="M30 46 V14 a7 7 0 0 1 14 0 V40 l18 4 a8 8 0 0 1 6 9 l-4 26 a10 10 0 0 1 -10 8 H34 a10 10 0 0 1 -8 -4 L10 62 a7 7 0 0 1 10 -9 Z" fill="none" stroke="#fff" strokeWidth="7" strokeLinejoin="round" /></svg>
          )}
        </div>
      </div>
      <div style={{ flex: 1, height: 2, background: 'rgba(255,255,255,.18)' }}>
        <div style={{ width: `${progress * 100}%`, height: '100%', background: '#fff', boxShadow: '0 0 8px #fff', transition: 'width .15s' }} />
      </div>
    </div>
  );
}
